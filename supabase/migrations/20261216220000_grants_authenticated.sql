-- Nel cloud i progetti nuovi non concedono i privilegi di default: li esplicitiamo.
-- La sicurezza resta in carico a RLS; qui si riallineano i permessi al locale.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Restrizioni già definite in 20261216100100_rls.sql
revoke insert, update, delete on public.profiles from authenticated;
grant update (nome, avatar_url) on public.profiles to authenticated;
revoke insert, update, delete on public.draws from authenticated;
