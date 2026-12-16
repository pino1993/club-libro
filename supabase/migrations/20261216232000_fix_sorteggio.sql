-- Fix: random() dentro la WHERE veniva rivalutato per ogni riga, quindi a volte non trovava nessun libro
-- (book_id nullo) e la scelta non era uniforme. Ora l'indice estratto si calcola una sola volta.
create or replace function public.conferma_estrazione() returns public.draws
language plpgsql security definer set search_path = '' as $$
declare
  s public.club_settings;
  v_categoria text;
  v_ultima text;
  v_esclusi uuid[];
  v_candidati uuid[];
  v_estratto uuid;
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

  v_estratto := v_candidati[1 + floor(random() * array_length(v_candidati, 1))::int];
  select * into strict v_book from public.books where id = v_estratto for update;

  update public.books set stato = 'in_lettura' where id = v_book.id;

  insert into public.draws (book_id, vincitore_id, categoria, modalita, esclusi, candidati, eseguita_da)
  values (v_book.id, v_book.proposto_da, v_book.categoria, s.modalita_estrazione, v_esclusi, v_candidati, auth.uid())
  returning * into v_draw;

  return v_draw;
end $$;
