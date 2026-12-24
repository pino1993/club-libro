-- Promemoria giornalieri: pg_cron → Edge Function `promemoria` → Web Push.
-- Setup una tantum per ambiente (senza, il job non fa nulla):
--   select vault.create_secret('https://<ref>.supabase.co', 'promemoria_url');

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Segreto condiviso tra job e funzione: nasce e resta nel database.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'promemoria_segreto');

-- Dispositivi da avvisare in un dato giorno (calendario italiano):
--   presenza:   7, 3 e 1 giorno prima dell'incontro, a chi non ha risposto;
--   segnalibro: ogni 7 giorni senza aggiornamenti, finché non si arriva al 100% o all'incontro.
-- Non c'è un registro degli invii: va chiamata una sola volta al giorno.
create function public.promemoria_da_inviare(p_oggi date default (now() at time zone 'Europe/Rome')::date)
returns table (tipo text, endpoint text, p256dh text, auth text, titolo text, data_ora timestamptz, giorni int, percentuale int)
language sql stable security definer set search_path = '' as $$
  with corrente as (
    select b.id as book_id, b.titolo, m.id as meeting_id, m.data_ora, m.fase,
           (m.data_ora at time zone 'Europe/Rome')::date - p_oggi as mancano,
           coalesce((select max(d.created_at) from public.draws d where d.book_id = b.id), b.created_at) as inizio
    from public.books b
    left join public.meetings m on m.book_id = b.id
    where b.stato = 'in_lettura'
  ),
  dispositivi as (
    select s.user_id, s.endpoint, s.p256dh, s.auth
    from public.push_subscriptions s
    join public.profiles p on p.id = s.user_id
    where p.stato = 'attivo'
  )
  select 'presenza', d.endpoint, d.p256dh, d.auth, c.titolo, c.data_ora, c.mancano, null::int
  from corrente c
  cross join dispositivi d
  where c.fase = 'programmato'
    and c.mancano in (7, 3, 1)
    and not exists (
      select 1 from public.meeting_attendance a where a.meeting_id = c.meeting_id and a.user_id = d.user_id
    )
  union all
  select 'segnalibro', d.endpoint, d.p256dh, d.auth, c.titolo, c.data_ora, f.fermo, coalesce(r.percentuale, 0)
  from corrente c
  cross join dispositivi d
  left join public.reading_progress r on r.book_id = c.book_id and r.user_id = d.user_id
  cross join lateral (
    select p_oggi - (coalesce(r.updated_at, c.inizio) at time zone 'Europe/Rome')::date as fermo
  ) f
  where (c.meeting_id is null or (c.fase = 'programmato' and c.mancano >= 0))
    and coalesce(r.percentuale, 0) < 100
    and f.fermo > 0
    and f.fermo % 7 = 0
$$;

create function public.verifica_segreto_promemoria(p_segreto text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from vault.decrypted_secrets where name = 'promemoria_segreto' and decrypted_secret = p_segreto
  )
$$;

create function public.avvia_promemoria() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_segreto text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'promemoria_url';
  select decrypted_secret into v_segreto from vault.decrypted_secrets where name = 'promemoria_segreto';
  if v_url is null then
    return;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/promemoria',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-promemoria-segreto', v_segreto),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end $$;

revoke execute on function
  public.promemoria_da_inviare(date), public.verifica_segreto_promemoria(text), public.avvia_promemoria()
from anon, authenticated, public;
grant execute on function public.promemoria_da_inviare(date), public.verifica_segreto_promemoria(text) to service_role;

-- 17:00 UTC: le 18 in inverno, le 19 in estate.
select cron.schedule('promemoria-giornalieri', '0 17 * * *', 'select public.avvia_promemoria()');
