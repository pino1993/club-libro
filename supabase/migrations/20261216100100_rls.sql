-- Club del Libro: permessi e Row Level Security

create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and stato = 'attivo')
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and stato = 'attivo' and ruolo = 'admin')
$$;

-- Membri "in pausa": vincitori delle ultime `turni_attesa` estrazioni (le letture forzate non contano)
create function public.membri_in_attesa() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select d.vincitore_id
  from public.draws d
  where not d.forzata
  order by d.turno desc
  limit (select turni_attesa from public.club_settings where id = 1)
$$;

-- Nessun accesso anonimo
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_member(), public.is_admin(), public.membri_in_attesa() to authenticated;

-- I membri possono modificare solo nome e avatar; ruolo e stato solo via RPC admin
revoke insert, update, delete on public.profiles from authenticated;
grant update (nome, avatar_url) on public.profiles to authenticated;
-- Lo storico estrazioni si scrive solo via RPC
revoke insert, update, delete on public.draws from authenticated;

alter table public.profiles enable row level security;
alter table public.club_settings enable row level security;
alter table public.books enable row level security;
alter table public.draws enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_attendance enable row level security;
alter table public.reading_progress enable row level security;
alter table public.reviews enable row level security;

-- profiles
create policy "profiles: lettura membri o se stessi" on public.profiles
  for select to authenticated using (public.is_member() or id = auth.uid());
create policy "profiles: modifica del proprio profilo" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- club_settings
create policy "settings: lettura membri" on public.club_settings
  for select to authenticated using (public.is_member());
create policy "settings: modifica admin" on public.club_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- books
create policy "books: lettura membri" on public.books
  for select to authenticated using (public.is_member());
create policy "books: proposta di un membro non in pausa o admin" on public.books
  for insert to authenticated with check (
    public.is_admin()
    or (
      public.is_member()
      and proposto_da = auth.uid()
      and stato = 'proposto'
      and auth.uid() not in (select public.membri_in_attesa())
    )
  );
create policy "books: modifica/ritiro delle proprie proposte o admin" on public.books
  for update to authenticated
  using (public.is_admin() or (proposto_da = auth.uid() and stato = 'proposto' and public.is_member()))
  with check (public.is_admin() or (proposto_da = auth.uid() and stato in ('proposto', 'ritirato')));
create policy "books: eliminazione delle proprie proposte o admin" on public.books
  for delete to authenticated
  using (public.is_admin() or (proposto_da = auth.uid() and stato = 'proposto' and public.is_member()));

-- draws (scrittura solo via RPC security definer)
create policy "draws: lettura membri" on public.draws
  for select to authenticated using (public.is_member());

-- meetings
create policy "meetings: lettura membri" on public.meetings
  for select to authenticated using (public.is_member());
create policy "meetings: gestione admin" on public.meetings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- meeting_attendance
create policy "attendance: lettura membri" on public.meeting_attendance
  for select to authenticated using (public.is_member());
create policy "attendance: inserimento propria riga" on public.meeting_attendance
  for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "attendance: modifica propria riga" on public.meeting_attendance
  for update to authenticated using (user_id = auth.uid() and public.is_member()) with check (user_id = auth.uid());

-- reading_progress
create policy "progress: lettura membri" on public.reading_progress
  for select to authenticated using (public.is_member());
create policy "progress: inserimento propria riga" on public.reading_progress
  for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "progress: modifica propria riga" on public.reading_progress
  for update to authenticated using (user_id = auth.uid() and public.is_member()) with check (user_id = auth.uid());

-- reviews: ognuno vede solo i propri voti; gli aggregati passano da meeting_stats/meeting_votes
create policy "reviews: lettura propria riga" on public.reviews
  for select to authenticated using (user_id = auth.uid() and public.is_member());
create policy "reviews: inserimento propria riga" on public.reviews
  for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "reviews: modifica propria riga" on public.reviews
  for update to authenticated using (user_id = auth.uid() and public.is_member()) with check (user_id = auth.uid());
