-- Dati di sviluppo locale: 4 membri (Giulia admin) e 2 proposte a testa.
-- Login locale: OTP via Mailpit (http://127.0.0.1:54324) oppure password "password".

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('password', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.nome), now(), now(),
  '', '', '', ''
from (values
  ('11111111-1111-1111-1111-111111111111'::uuid, 'giulia@club.test', 'Giulia'),
  ('22222222-2222-2222-2222-222222222222'::uuid, 'marco@club.test', 'Marco'),
  ('33333333-3333-3333-3333-333333333333'::uuid, 'sara@club.test', 'Sara'),
  ('44444444-4444-4444-4444-444444444444'::uuid, 'luca@club.test', 'Luca')
) as u (id, email, nome);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@club.test';

update public.profiles set stato = 'attivo' where id in (
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
  '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444');
update public.profiles set ruolo = 'admin' where id = '11111111-1111-1111-1111-111111111111';

insert into public.books (titolo, autore, pagine, categoria, proposto_da) values
  ('Le notti bianche', 'Fëdor Dostoevskij', 96, 'breve', '11111111-1111-1111-1111-111111111111'),
  ('Il fu Mattia Pascal', 'Luigi Pirandello', 280, 'libero', '11111111-1111-1111-1111-111111111111'),
  ('Novecento', 'Alessandro Baricco', 64, 'breve', '22222222-2222-2222-2222-222222222222'),
  ('I Malavoglia', 'Giovanni Verga', 320, 'libero', '22222222-2222-2222-2222-222222222222'),
  ('Cuore di cane', 'Michail Bulgakov', 160, 'breve', '33333333-3333-3333-3333-333333333333'),
  ('La coscienza di Zeno', 'Italo Svevo', 480, 'libero', '33333333-3333-3333-3333-333333333333'),
  ('Il visconte dimezzato', 'Italo Calvino', 112, 'breve', '44444444-4444-4444-4444-444444444444'),
  ('Il Gattopardo', 'Giuseppe Tomasi di Lampedusa', 330, 'libero', '44444444-4444-4444-4444-444444444444');
