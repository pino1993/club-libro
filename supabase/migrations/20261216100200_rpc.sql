-- Club del Libro: funzioni RPC (estrazione, fasi, gestione membri, statistiche)

-- Sorteggio ufficiale, atomico e lato server
create function public.conferma_estrazione() returns public.draws
language plpgsql security definer set search_path = '' as $$
declare
  s public.club_settings;
  v_categoria text;
  v_ultima text;
  v_esclusi uuid[];
  v_candidati uuid[];
  v_book public.books;
  v_draw public.draws;
begin
  if not public.is_admin() then
    raise exception 'Solo un admin può eseguire l''estrazione' using errcode = '42501';
  end if;

  -- Serializza estrazioni concorrenti
  select * into s from public.club_settings where id = 1 for update;

  if exists (select 1 from public.books where stato = 'in_lettura') then
    raise exception 'C''è già un libro in lettura: chiudilo prima di una nuova estrazione' using errcode = 'P0001';
  end if;

  v_esclusi := array(select public.membri_in_attesa());

  if s.modalita_estrazione = 'alternata' then
    select d.categoria into v_ultima from public.draws d where not d.forzata order by d.turno desc limit 1;
    v_categoria := case
      when v_ultima is null then s.categoria_iniziale
      when v_ultima = 'breve' then 'libero'
      else 'breve'
    end;
  end if;

  select array_agg(b.id order by b.created_at) into v_candidati
  from public.books b
  join public.profiles p on p.id = b.proposto_da
  where b.stato = 'proposto'
    and p.stato = 'attivo'
    and not (b.proposto_da = any (v_esclusi))
    and (v_categoria is null or b.categoria = v_categoria);

  if v_candidati is null then
    raise exception 'Nessun libro in gara%', coalesce(' per la categoria "' || v_categoria || '"', '')
      using errcode = 'P0001', hint = 'Forza un libro del mese o cambia la modalità di estrazione';
  end if;

  select * into v_book from public.books
  where id = v_candidati[1 + floor(random() * array_length(v_candidati, 1))::int]
  for update;

  update public.books set stato = 'in_lettura' where id = v_book.id;

  insert into public.draws (book_id, vincitore_id, categoria, modalita, esclusi, candidati, eseguita_da)
  values (v_book.id, v_book.proposto_da, v_book.categoria, s.modalita_estrazione, v_esclusi, v_candidati, auth.uid())
  returning * into v_draw;

  return v_draw;
end $$;

-- Lettura speciale fuori sorteggio (non conta per i turni di attesa né per l'alternanza)
create function public.forza_libro_del_mese(p_book_id uuid) returns public.draws
language plpgsql security definer set search_path = '' as $$
declare
  s public.club_settings;
  v_book public.books;
  v_draw public.draws;
begin
  if not public.is_admin() then
    raise exception 'Solo un admin può forzare il libro del mese' using errcode = '42501';
  end if;

  select * into s from public.club_settings where id = 1 for update;

  if exists (select 1 from public.books where stato = 'in_lettura') then
    raise exception 'C''è già un libro in lettura: chiudilo prima' using errcode = 'P0001';
  end if;

  select * into v_book from public.books where id = p_book_id and stato = 'proposto' for update;
  if not found then
    raise exception 'Libro non trovato o non disponibile' using errcode = 'P0002';
  end if;

  update public.books set stato = 'in_lettura' where id = v_book.id;

  insert into public.draws (book_id, vincitore_id, categoria, modalita, candidati, eseguita_da, forzata)
  values (v_book.id, v_book.proposto_da, v_book.categoria, s.modalita_estrazione, array[v_book.id], auth.uid(), true)
  returning * into v_draw;

  return v_draw;
end $$;

create function public.chiudi_libro_corrente() returns public.books
language plpgsql security definer set search_path = '' as $$
declare
  v_book public.books;
begin
  if not public.is_admin() then
    raise exception 'Solo un admin può chiudere il libro corrente' using errcode = '42501';
  end if;

  update public.books set stato = 'letto' where stato = 'in_lettura' returning * into v_book;
  if not found then
    raise exception 'Nessun libro in lettura' using errcode = 'P0002';
  end if;

  return v_book;
end $$;

create function public.avanza_fase(p_meeting_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_fase text;
  v_nuova text;
begin
  if not public.is_admin() then
    raise exception 'Solo un admin può cambiare la fase' using errcode = '42501';
  end if;

  select fase into v_fase from public.meetings where id = p_meeting_id for update;
  if not found then
    raise exception 'Incontro non trovato' using errcode = 'P0002';
  end if;

  v_nuova := case v_fase
    when 'programmato' then 'voto_freddo'
    when 'voto_freddo' then 'voto_finale'
    when 'voto_finale' then 'concluso'
  end;
  if v_nuova is null then
    raise exception 'L''incontro è già concluso' using errcode = 'P0001';
  end if;

  update public.meetings set fase = v_nuova where id = p_meeting_id;
  return v_nuova;
end $$;

-- Approvazione / disattivazione / promozione membri
create function public.imposta_membro(p_user_id uuid, p_stato text default null, p_ruolo text default null)
returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare
  v_profilo public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Solo un admin può gestire i membri' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() and (p_stato is distinct from null and p_stato <> 'attivo' or p_ruolo = 'membro') then
    raise exception 'Non puoi disattivare o declassare te stesso' using errcode = 'P0001';
  end if;

  update public.profiles
  set stato = coalesce(p_stato, stato),
      ruolo = coalesce(p_ruolo, ruolo)
  where id = p_user_id
  returning * into v_profilo;
  if not found then
    raise exception 'Membro non trovato' using errcode = 'P0002';
  end if;

  return v_profilo;
end $$;

-- Medie dell'incontro: quella a freddo è visibile da quando inizia il voto finale, quella finale a incontro concluso
create function public.meeting_stats(p_meeting_id uuid)
returns table (fase text, votanti_freddo int, media_freddo numeric, votanti_finale int, media_finale numeric, scarto numeric)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_fase text;
begin
  if not public.is_member() then
    raise exception 'Accesso riservato ai membri' using errcode = '42501';
  end if;
  select m.fase into v_fase from public.meetings m where m.id = p_meeting_id;

  return query
  select
    v_fase,
    count(r.voto_freddo)::int,
    case when v_fase in ('voto_finale', 'concluso') then round(avg(r.voto_freddo), 1) end,
    count(r.voto_finale)::int,
    case when v_fase = 'concluso' then round(avg(r.voto_finale), 1) end,
    case when v_fase = 'concluso' then round(avg(r.voto_finale) - avg(r.voto_freddo), 1) end
  from public.reviews r
  where r.meeting_id = p_meeting_id;
end $$;

-- Voti individuali, visibili a tutti solo a incontro concluso
create function public.meeting_votes(p_meeting_id uuid)
returns table (user_id uuid, nome text, voto_freddo smallint, voto_finale smallint, cambio int, commento text, citazione text)
language sql stable security definer set search_path = '' as $$
  select r.user_id, p.nome, r.voto_freddo, r.voto_finale,
         (r.voto_finale - r.voto_freddo)::int, r.commento, r.citazione
  from public.reviews r
  join public.profiles p on p.id = r.user_id
  join public.meetings m on m.id = r.meeting_id
  where r.meeting_id = p_meeting_id
    and m.fase = 'concluso'
    and public.is_member()
  order by p.nome
$$;

-- Classifica dei libri letti per media finale
create function public.classifica()
returns table (book_id uuid, titolo text, autore text, copertina_url text, proposto_da text, votanti int, media_finale numeric, data_incontro timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.id, b.titolo, b.autore, b.copertina_url, p.nome,
         count(r.voto_finale)::int, round(avg(r.voto_finale), 2), m.data_ora
  from public.books b
  join public.profiles p on p.id = b.proposto_da
  join public.meetings m on m.book_id = b.id and m.fase = 'concluso'
  left join public.reviews r on r.meeting_id = m.id
  where b.stato = 'letto' and public.is_member()
  group by b.id, p.nome, m.data_ora
  order by avg(r.voto_finale) desc nulls last, m.data_ora desc
$$;

revoke execute on function
  public.conferma_estrazione(), public.forza_libro_del_mese(uuid), public.chiudi_libro_corrente(),
  public.avanza_fase(uuid), public.imposta_membro(uuid, text, text),
  public.meeting_stats(uuid), public.meeting_votes(uuid), public.classifica()
from anon, public;
grant execute on function
  public.conferma_estrazione(), public.forza_libro_del_mese(uuid), public.chiudi_libro_corrente(),
  public.avanza_fase(uuid), public.imposta_membro(uuid, text, text),
  public.meeting_stats(uuid), public.meeting_votes(uuid), public.classifica()
to authenticated;
