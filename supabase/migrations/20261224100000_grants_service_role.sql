-- Nel cloud mancano i grant di default anche per service_role (vedi 20261216220000): senza questi
-- l'Edge Function `notifica` non leggeva i profili e nessuna notifica partiva. Solo il minimo necessario.
grant usage on schema public to service_role;
grant select on public.profiles, public.books, public.meetings to service_role;
grant select, delete on public.push_subscriptions to service_role;
