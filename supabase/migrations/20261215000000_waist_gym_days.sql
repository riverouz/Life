-- A weekly waist measurement, and the days of the week that count as gym days.

alter table public.settings
  add column if not exists gym_days text not null default '';
alter table public.settings
  add column if not exists show_waist boolean not null default true;

alter table public.settings drop constraint if exists settings_gym_days_check;
alter table public.settings
  add constraint settings_gym_days_check check (gym_days ~ '^[0-6]{0,7}$');

create table if not exists public.waist_logs (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day                date not null,
  cm                 numeric(5,1) not null check (cm between 40 and 200),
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
