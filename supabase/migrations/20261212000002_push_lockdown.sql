-- The sent-ping list is for the closed-app job only.
-- The web-call helper stays off the public API.

create policy "no client access" on public.push_sent
  for all to authenticated
  using (false)
  with check (false);

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'net' and p.proname like 'http%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

revoke usage on schema net from public, anon, authenticated;
