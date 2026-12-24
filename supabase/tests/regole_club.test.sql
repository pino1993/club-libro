-- Test delle regole del club: proposte, estrazione, voti, permessi.
-- Esecuzione: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Isola i test dai dati di seed
truncate public.reviews, public.meeting_attendance, public.reading_progress, public.meetings, public.draws, public.books;

-- Utenti di test: A admin, M1..M3 membri attivi, P in attesa di approvazione
insert into auth.users (id, email, raw_user_meta_data) values
  ('0a000000-0000-0000-0000-00000000000a', 'a@t.test', '{"full_name":"Admin"}'),
  ('0a000000-0000-0000-0000-000000000001', 'm1@t.test', '{"full_name":"Membro1"}'),
  ('0a000000-0000-0000-0000-000000000002', 'm2@t.test', '{"full_name":"Membro2"}'),
  ('0a000000-0000-0000-0000-000000000003', 'm3@t.test', '{"full_name":"Membro3"}'),
  ('0a000000-0000-0000-0000-0000000000ff', 'p@t.test', '{"name":"InAttesa"}');

select is((select stato from public.profiles where id = '0a000000-0000-0000-0000-0000000000ff'), 'in_attesa',
  'un nuovo utente nasce in attesa di approvazione');
select is((select nome from public.profiles where id = '0a000000-0000-0000-0000-0000000000ff'), 'InAttesa',
  'il nome viene preso dai metadati (Google)');

update public.profiles set stato = 'attivo' where id::text like '0a000000-%' and id <> '0a000000-0000-0000-0000-0000000000ff';
update public.profiles set ruolo = 'admin' where id = '0a000000-0000-0000-0000-00000000000a';

-- ===================== PROPOSTE =====================
select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$ insert into public.books (titolo, autore, pagine, categoria, proposto_da)
  values ('Breve M1', 'X', 200, 'breve', auth.uid()) $$, 'un membro propone un libro breve');
select throws_ok($$ insert into public.books (titolo, autore, pagine, categoria, proposto_da)
  values ('Breve bis', 'X', 100, 'breve', auth.uid()) $$, '23505', null, 'massimo un libro breve attivo per membro');
select lives_ok($$ insert into public.books (titolo, autore, pagine, categoria, proposto_da)
  values ('Libero M1', 'X', 400, 'libero', auth.uid()) $$, 'un membro propone un libro libero');
select throws_ok($$ insert into public.books (titolo, autore, pagine, categoria, proposto_da)
  values ('Altrui', 'X', 100, 'breve', '0a000000-0000-0000-0000-000000000002') $$, '42501', null,
  'un membro non può proporre a nome di un altro');
select throws_ok($$ update public.profiles set ruolo = 'admin' where id = auth.uid() $$, '42501', null,
  'un membro non può promuoversi admin');
select throws_ok($$ update public.profiles set stato = 'attivo' where id = auth.uid() $$, '42501', null,
  'un membro non può cambiare il proprio stato');
select lives_ok($$ update public.profiles set nome = 'Uno' where id = auth.uid() $$, 'un membro può cambiare il proprio nome');
select throws_ok($$ insert into public.draws (book_id, vincitore_id, categoria, modalita)
  select id, auth.uid(), 'breve', 'libera' from public.books limit 1 $$, '42501', null, 'lo storico estrazioni non si scrive a mano');
select throws_ok($$ select public.conferma_estrazione() $$, '42501', null, 'un membro non può estrarre');
select throws_ok($$ select public.imposta_membro('0a000000-0000-0000-0000-0000000000ff', 'attivo') $$, '42501', null,
  'un membro non può approvare altri membri');
update public.club_settings set turni_attesa = 9;

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$ insert into public.books (titolo, autore, pagine, categoria, proposto_da)
  values ('Troppo lungo', 'X', 300, 'breve', auth.uid()) $$, '23514', null, 'un breve oltre 250 pagine è rifiutato');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-0000000000ff","role":"authenticated"}', true);
select is((select count(*) from public.books), 0::bigint, 'un utente in attesa non vede nessun libro');
select throws_ok($$ insert into public.books (titolo, autore, pagine, categoria, proposto_da)
  values ('Abusivo', 'X', 100, 'breve', auth.uid()) $$, '42501', null, 'un utente in attesa non può proporre');

reset role;
select is((select turni_attesa from public.club_settings), 1, 'un membro non può modificare le impostazioni del club');

-- ===================== ESTRAZIONE (libera, turni_attesa = 2) =====================
select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
update public.club_settings set turni_attesa = 2;
select is((select turni_attesa from public.club_settings), 2, 'l''admin modifica i turni di attesa');

select is((select vincitore_id from public.conferma_estrazione()), '0a000000-0000-0000-0000-000000000001'::uuid,
  'turno 1: vince M1 (unico in gara)');
select throws_ok($$ select public.conferma_estrazione() $$, 'P0001', null, 'non si estrae con un libro già in lettura');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$ insert into public.books (titolo, autore, pagine, categoria, proposto_da)
  values ('Nuova M1', 'X', 150, (select case when categoria = 'breve' then 'breve' else 'libero' end
    from public.books where stato = 'in_lettura'), auth.uid()) $$, '42501', null,
  'il vincitore in pausa non può inserire nuove proposte');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select lives_ok($$ select public.chiudi_libro_corrente() $$, 'l''admin chiude il libro corrente');
reset role;
insert into public.books (titolo, autore, pagine, categoria, proposto_da)
  values ('Breve M2', 'X', 120, 'breve', '0a000000-0000-0000-0000-000000000002');
select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select vincitore_id from public.conferma_estrazione()), '0a000000-0000-0000-0000-000000000002'::uuid,
  'turno 2: M1 è escluso, vince M2');
select ok((select '0a000000-0000-0000-0000-000000000001'::uuid = any (esclusi) from public.draws order by turno desc limit 1),
  'turno 2: M1 risulta tra gli esclusi');

select lives_ok($$ select public.chiudi_libro_corrente() $$, 'chiusura turno 2');
reset role;
insert into public.books (titolo, autore, pagine, categoria, proposto_da)
  values ('Libero M3', 'X', 500, 'libero', '0a000000-0000-0000-0000-000000000003');
select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select vincitore_id from public.conferma_estrazione()), '0a000000-0000-0000-0000-000000000003'::uuid,
  'turno 3: M1 ancora escluso (2 turni), vince M3');
select lives_ok($$ select public.chiudi_libro_corrente() $$, 'chiusura turno 3');
select is((select vincitore_id from public.conferma_estrazione()), '0a000000-0000-0000-0000-000000000001'::uuid,
  'turno 4: M1 rientra in gara dopo 2 turni');

-- ===================== ESTRAZIONE (alternata) =====================
update public.club_settings set modalita_estrazione = 'alternata';
select lives_ok($$ select public.chiudi_libro_corrente() $$, 'chiusura turno 4');
reset role;
insert into public.books (titolo, autore, pagine, categoria, proposto_da) values
  ('Breve M2 bis', 'X', 90, 'breve', '0a000000-0000-0000-0000-000000000002'),
  ('Libero M2', 'X', 600, 'libero', '0a000000-0000-0000-0000-000000000002');
create temp table atteso as
  select case when categoria = 'breve' then 'libero' else 'breve' end as categoria
  from public.draws order by turno desc limit 1;
grant select on atteso to authenticated;
select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select categoria from public.conferma_estrazione()), (select categoria from atteso),
  'modalità alternata: la categoria è l''opposta del turno precedente');
select lives_ok($$ select public.chiudi_libro_corrente() $$, 'chiusura turno 5');
select throws_ok($$ select public.conferma_estrazione() $$, 'P0001', null,
  'senza candidati validi l''estrazione dà errore');

select lives_ok($$ select public.forza_libro_del_mese((select id from public.books where stato = 'proposto'
  and proposto_da = '0a000000-0000-0000-0000-000000000002')) $$, 'l''admin forza un libro del mese');
select set_eq($$ select public.membri_in_attesa() $$,
  array['0a000000-0000-0000-0000-000000000002', '0a000000-0000-0000-0000-000000000001']::uuid[],
  'una lettura forzata non cambia i membri in pausa');

-- ===================== INCONTRO E VOTI =====================
insert into public.meetings (book_id, data_ora, luogo)
  select id, now() + interval '7 days', 'Casa di Sara' from public.books where stato = 'in_lettura';
reset role;
create temp table incontro as select id from public.meetings limit 1;
grant select on incontro to authenticated;

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ insert into public.reviews (meeting_id, user_id, voto_freddo)
  select id, auth.uid(), 3 from incontro $$, 'P0001', null, 'non si vota prima dell''apertura');
select throws_ok($$ select public.avanza_fase((select id from incontro)) $$, '42501', null, 'un membro non cambia la fase');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(public.avanza_fase((select id from incontro)), 'voto_freddo', 'l''admin apre il voto a freddo');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok($$ insert into public.reviews (meeting_id, user_id, voto_freddo)
  select id, auth.uid(), 3 from incontro $$, 'M1 dà il voto a freddo');
select throws_ok($$ update public.reviews set voto_finale = 4 where user_id = auth.uid() $$, 'P0001', null,
  'il voto finale non è ancora aperto');
select throws_ok($$ insert into public.reviews (meeting_id, user_id, voto_freddo)
  select id, '0a000000-0000-0000-0000-000000000002', 3 from incontro $$, '42501', null, 'non si vota per un altro');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$ insert into public.reviews (meeting_id, user_id, voto_freddo)
  select id, auth.uid(), 6 from incontro $$, '23514', null, 'voto fuori scala rifiutato');
select lives_ok($$ insert into public.reviews (meeting_id, user_id, voto_freddo)
  select id, auth.uid(), 5 from incontro $$, 'M2 dà il voto a freddo');
select is((select count(*) from public.reviews), 1::bigint, 'ognuno vede solo il proprio voto');
select is((select media_freddo from public.meeting_stats((select id from incontro))), null::numeric,
  'la media a freddo è nascosta durante il voto a freddo');
select is((select votanti_freddo from public.meeting_stats((select id from incontro))), 2, 'il numero di votanti è visibile');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(public.avanza_fase((select id from incontro)), 'voto_finale', 'l''admin apre il voto finale');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$ update public.reviews set voto_freddo = 5 where user_id = auth.uid() $$, 'P0001', null,
  'il voto a freddo è bloccato durante il voto finale');
select lives_ok($$ update public.reviews set voto_finale = 4, citazione = 'Io sono il fu Mattia Pascal.'
  where user_id = auth.uid() $$, 'M1 dà il voto finale con citazione');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select lives_ok($$ update public.reviews set voto_finale = 4 where user_id = auth.uid() $$, 'M2 dà il voto finale');
select is((select media_freddo from public.meeting_stats((select id from incontro))), 4.0, 'media a freddo visibile nel voto finale');
select is((select media_finale from public.meeting_stats((select id from incontro))), null::numeric,
  'la media finale è nascosta fino alla chiusura');
select is((select count(*) from public.meeting_votes((select id from incontro))), 0::bigint,
  'i voti individuali sono nascosti fino alla chiusura');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(public.avanza_fase((select id from incontro)), 'concluso', 'l''admin conclude l''incontro');
select throws_ok($$ update public.meetings set fase = 'voto_freddo' $$, 'P0001', null, 'la fase non torna indietro');
select throws_ok($$ select public.avanza_fase((select id from incontro)) $$, 'P0001', null, 'oltre "concluso" non si va');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is((select media_finale from public.meeting_stats((select id from incontro))), 4.0, 'media finale a incontro concluso');
select is((select scarto from public.meeting_stats((select id from incontro))), 0.0, 'scarto tra media finale e a freddo');
select is((select count(*) from public.meeting_votes((select id from incontro))), 2::bigint,
  'i voti individuali sono visibili a incontro concluso');
select is((select cambio from public.meeting_votes((select id from incontro)) where user_id = '0a000000-0000-0000-0000-000000000002'),
  -1, 'si vede chi ha cambiato idea');

-- ===================== NOTIFICHE PUSH =====================
select lives_ok($$ select public.salva_push('https://push.test/1', 'k', 'a') $$, 'un membro registra il suo dispositivo');
select is((select count(*) from public.push_subscriptions), 1::bigint, 'il membro vede la propria iscrizione');
select throws_ok($$ insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values ('https://push.test/x', auth.uid(), 'k', 'a') $$, '42501', null, 'le iscrizioni si scrivono solo via RPC');
select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.push_subscriptions), 0::bigint, 'non si vedono le iscrizioni degli altri');
select lives_ok($$ select public.salva_push('https://push.test/1', 'k2', 'a2') $$, 'lo stesso dispositivo passa a un altro utente');
select is((select count(*) from public.push_subscriptions), 1::bigint, 'l''iscrizione ora è del nuovo utente');
select lives_ok($$ select public.rimuovi_push('https://push.test/1') $$, 'un membro disattiva le notifiche');
select is((select count(*) from public.push_subscriptions), 0::bigint, 'iscrizione rimossa');
select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-0000000000ff","role":"authenticated"}', true);
select throws_ok($$ select public.salva_push('https://push.test/2', 'k', 'a') $$, '42501', null,
  'chi è in attesa non si iscrive alle notifiche');

select throws_ok($$ select * from public.promemoria_da_inviare() $$, '42501', null, 'un utente non legge i promemoria');

-- ===================== PROMEMORIA =====================
reset role;
select ok(has_table_privilege('service_role', 'public.profiles', 'select')
  and has_table_privilege('service_role', 'public.push_subscriptions', 'delete'), 'le Edge Function leggono i dati che servono');

-- Libro estratto il 1° marzo 2027, incontro il 22 marzo. M1 risponde e aggiorna il segnalibro il 10; M2 non fa nulla;
-- M3 ha finito il libro ma non ha risposto; P è in attesa.
update public.books set stato = 'letto' where stato = 'in_lettura';
insert into public.books (id, titolo, autore, pagine, categoria, proposto_da, stato) values
  ('0b000000-0000-0000-0000-000000000001', 'Promemoria', 'X', 100, 'breve', '0a000000-0000-0000-0000-000000000001', 'in_lettura');
insert into public.draws (book_id, vincitore_id, categoria, modalita, created_at) values
  ('0b000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', 'breve', 'libera', '2027-03-01 12:00+01');
insert into public.meetings (id, book_id, data_ora) values
  ('0c000000-0000-0000-0000-000000000001', '0b000000-0000-0000-0000-000000000001', '2027-03-22 21:00+01');
insert into public.meeting_attendance (meeting_id, user_id, presente) values
  ('0c000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000001', false);
insert into public.reading_progress (user_id, book_id, percentuale, updated_at) values
  ('0a000000-0000-0000-0000-000000000001', '0b000000-0000-0000-0000-000000000001', 40, '2027-03-10 12:00+01'),
  ('0a000000-0000-0000-0000-000000000003', '0b000000-0000-0000-0000-000000000001', 100, '2027-03-08 12:00+01');
delete from public.push_subscriptions;
insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values
  ('https://push.test/m1', '0a000000-0000-0000-0000-000000000001', 'k', 'a'),
  ('https://push.test/m2', '0a000000-0000-0000-0000-000000000002', 'k', 'a'),
  ('https://push.test/m3', '0a000000-0000-0000-0000-000000000003', 'k', 'a'),
  ('https://push.test/p', '0a000000-0000-0000-0000-0000000000ff', 'k', 'a');
create function pg_temp.promemoria(p_oggi date) returns text language sql as $$
  select coalesce(string_agg(tipo || ':' || split_part(endpoint, '/', 4), ' ' order by tipo, endpoint), '')
  from public.promemoria_da_inviare(p_oggi)
$$;

select is(pg_temp.promemoria('2027-03-01'), '', 'nessun promemoria il giorno dell''estrazione');
select is(pg_temp.promemoria('2027-03-08'), 'segnalibro:m2', 'dopo 7 giorni si ricorda il segnalibro a chi è fermo');
select is(pg_temp.promemoria('2027-03-09'), '', 'il segnalibro non si ricorda ogni giorno');
select is(pg_temp.promemoria('2027-03-15'), 'presenza:m2 presenza:m3 segnalibro:m2',
  'a 7 giorni dall''incontro si scrive solo a chi non ha risposto');
select is(pg_temp.promemoria('2027-03-17'), 'segnalibro:m1', 'i 7 giorni ripartono dall''ultimo aggiornamento');
select is(pg_temp.promemoria('2027-03-19'), 'presenza:m2 presenza:m3', 'promemoria presenza a 3 giorni');
select is(pg_temp.promemoria('2027-03-21'), 'presenza:m2 presenza:m3', 'promemoria presenza il giorno prima');
select is(pg_temp.promemoria('2027-03-29'), '', 'nessun promemoria a incontro passato');
update public.meetings set fase = 'voto_freddo' where id = '0c000000-0000-0000-0000-000000000001';
select is(pg_temp.promemoria('2027-03-15'), '', 'nessun promemoria quando si vota');
set local role authenticated;

-- ===================== GESTIONE MEMBRI =====================
select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$ select public.imposta_membro(auth.uid(), 'disattivo') $$, 'P0001', null,
  'l''admin non può disattivare se stesso');
select is((select stato from public.imposta_membro('0a000000-0000-0000-0000-0000000000ff', 'attivo')), 'attivo',
  'l''admin approva un nuovo membro');

select set_config('request.jwt.claims', '{"sub":"0a000000-0000-0000-0000-0000000000ff","role":"authenticated"}', true);
select ok((select count(*) from public.books) > 0, 'un membro approvato vede i libri');

set local role anon;
select throws_ok($$ select count(*) from public.books $$, '42501', null, 'gli utenti anonimi non leggono nulla');

reset role;
select * from finish();
rollback;