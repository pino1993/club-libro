-- Club del Libro: tabelle, vincoli e trigger di dominio

create table public.profiles (
  id uuid primary key references auth.users (id),
  nome text not null check (length(trim(nome)) between 1 and 80),
  avatar_url text,
  ruolo text not null default 'membro' check (ruolo in ('membro', 'admin')),
  stato text not null default 'in_attesa' check (stato in ('in_attesa', 'attivo', 'disattivo')),
  created_at timestamptz not null default now()
);

create table public.club_settings (
  id int primary key default 1 check (id = 1),
  nome_club text not null default 'Club del Libro',
  modalita_estrazione text not null default 'libera' check (modalita_estrazione in ('libera', 'alternata')),
  categoria_iniziale text not null default 'breve' check (categoria_iniziale in ('breve', 'libero')),
  turni_attesa int not null default 1 check (turni_attesa between 0 and 24),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);
insert into public.club_settings (id) values (1);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  titolo text not null check (length(trim(titolo)) > 0),
  autore text not null check (length(trim(autore)) > 0),
  pagine int not null check (pagine > 0),
  copertina_url text,
  google_books_id text,
  open_library_id text,
  categoria text not null check (categoria in ('breve', 'libero')),
  proposto_da uuid not null references public.profiles (id),
  stato text not null default 'proposto' check (stato in ('proposto', 'in_lettura', 'letto', 'ritirato')),
  created_at timestamptz not null default now(),
  constraint books_breve_max_250 check (categoria <> 'breve' or pagine <= 250)
);
-- Max 1 proposta attiva per categoria per membro (1 breve + 1 libero)
create unique index books_una_proposta_per_categoria on public.books (proposto_da, categoria) where stato = 'proposto';
-- Un solo libro in lettura alla volta
create unique index books_un_solo_in_lettura on public.books ((true)) where stato = 'in_lettura';
create index books_stato_idx on public.books (stato);

create table public.draws (
  id uuid primary key default gen_random_uuid(),
  turno int generated always as identity unique,
  book_id uuid not null references public.books (id),
  vincitore_id uuid not null references public.profiles (id),
  categoria text not null check (categoria in ('breve', 'libero')),
  modalita text not null check (modalita in ('libera', 'alternata')),
  esclusi uuid[] not null default '{}',
  candidati uuid[] not null default '{}',
  eseguita_da uuid references public.profiles (id),
  forzata boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null unique references public.books (id),
  data_ora timestamptz not null,
  luogo text not null default '',
  note_extra text not null default '',
  fase text not null default 'programmato' check (fase in ('programmato', 'voto_freddo', 'voto_finale', 'concluso')),
  created_at timestamptz not null default now()
);

create table public.meeting_attendance (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id uuid not null references public.profiles (id),
  presente boolean not null,
  updated_at timestamptz not null default now(),
  primary key (meeting_id, user_id)
);

create table public.reading_progress (
  user_id uuid not null references public.profiles (id),
  book_id uuid not null references public.books (id) on delete cascade,
  percentuale int not null check (percentuale between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table public.reviews (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id uuid not null references public.profiles (id),
  voto_freddo smallint check (voto_freddo between 1 and 5),
  voto_finale smallint check (voto_finale between 1 and 5),
  commento text check (length(commento) <= 1000),
  citazione text check (length(citazione) <= 500),
  updated_at timestamptz not null default now(),
  primary key (meeting_id, user_id)
);

-- updated_at automatico
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger club_settings_updated_at before update on public.club_settings for each row execute function public.set_updated_at();
create trigger meeting_attendance_updated_at before update on public.meeting_attendance for each row execute function public.set_updated_at();
create trigger reading_progress_updated_at before update on public.reading_progress for each row execute function public.set_updated_at();
create trigger reviews_updated_at before update on public.reviews for each row execute function public.set_updated_at();

-- Profilo creato al primo accesso (Google o OTP), sempre "in_attesa"
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nome, avatar_url)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, 'Lettore'), '@', 1)
    ), 80),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Le fasi dell'incontro avanzano solo in avanti
create function public.check_fase_avanti() returns trigger
language plpgsql set search_path = '' as $$
declare
  ordine constant text[] := array['programmato', 'voto_freddo', 'voto_finale', 'concluso'];
begin
  if array_position(ordine, new.fase) < array_position(ordine, old.fase) then
    raise exception 'La fase non può tornare indietro (% → %)', old.fase, new.fase using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger meetings_fase_avanti before update of fase on public.meetings for each row execute function public.check_fase_avanti();

-- I voti si possono dare/modificare solo nella fase giusta
create function public.check_fase_voto() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_fase text;
begin
  select fase into v_fase from public.meetings where id = new.meeting_id;

  if (tg_op = 'INSERT' and new.voto_freddo is not null)
     or (tg_op = 'UPDATE' and new.voto_freddo is distinct from old.voto_freddo) then
    if v_fase <> 'voto_freddo' then
      raise exception 'Il voto a freddo non è aperto (fase: %)', v_fase using errcode = 'P0001';
    end if;
  end if;

  if (tg_op = 'INSERT' and (new.voto_finale is not null or new.commento is not null or new.citazione is not null))
     or (tg_op = 'UPDATE' and (new.voto_finale is distinct from old.voto_finale
                               or new.commento is distinct from old.commento
                               or new.citazione is distinct from old.citazione)) then
    if v_fase <> 'voto_finale' then
      raise exception 'Il voto finale non è aperto (fase: %)', v_fase using errcode = 'P0001';
    end if;
  end if;

  return new;
end $$;

create trigger reviews_fase_voto before insert or update on public.reviews for each row execute function public.check_fase_voto();
