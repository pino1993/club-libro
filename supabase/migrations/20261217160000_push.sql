-- Notifiche push: un'iscrizione per dispositivo (endpoint), letta solo dall'Edge Function `notifica` con la service role.

create table public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke insert, update, delete on public.push_subscriptions from authenticated;
grant select on public.push_subscriptions to authenticated;
create policy "push: lettura proprie iscrizioni" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());

-- Lo stesso dispositivo può cambiare utente: l'endpoint passa a chi si iscrive per ultimo.
create function public.salva_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then
    raise exception 'Notifiche riservate ai membri del club' using errcode = '42501';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

create function public.rimuovi_push(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

revoke execute on function public.salva_push(text, text, text), public.rimuovi_push(text) from anon, public;
grant execute on function public.salva_push(text, text, text), public.rimuovi_push(text) to authenticated;
