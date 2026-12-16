-- Usata dal workflow GitHub "keep-alive" per evitare la pausa del progetto gratuito.
create or replace function public.ping() returns int
language sql stable security invoker
as $$ select 1 $$;

revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
