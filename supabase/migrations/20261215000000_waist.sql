-- One waist measurement per local day. Same shape as a weigh-in:
-- re-logging a day overwrites, deleting sets deleted=true so the removal syncs.
-- New public tables are not on the Data API unless granted (Oct 2026).

create table if not exists public.waist_logs (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day                date not null,
  cm                 numeric(4,1) not null check (cm between 40 and 200),
  deleted            boolean not null default false,
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, day)
);

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'waist_logs_touch') then
    create trigger waist_logs_touch before insert or update on public.waist_logs
      for each row execute function public.touch_server_updated_at();
  end if;
end $$;

create index if not exists waist_logs_pull_idx on public.waist_logs (user_id, server_updated_at);

alter table public.waist_logs enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'waist_logs' and policyname = 'own rows'
  ) then
    create policy "own rows" on public.waist_logs for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

revoke all on table public.waist_logs from public;
revoke all on table public.waist_logs from anon;
grant select, insert, update, delete on table public.waist_logs to authenticated;
grant select, insert, update, delete on table public.waist_logs to service_role;
