-- Time away (those days do not break a streak) and a daily stand counter.

alter table public.settings
  add column if not exists away_from date,
  add column if not exists away_until date,
  add column if not exists show_stands boolean not null default true,
  add column if not exists stand_goal int not null default 8;

alter table public.settings
  drop constraint if exists settings_stand_goal_check;
alter table public.settings
  add constraint settings_stand_goal_check check (stand_goal between 1 and 30);

create table if not exists public.stand_logs (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day                date not null,
  count              int not null default 0 check (count between 0 and 100),
  goal               int not null default 8,
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, day)
);

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'stand_logs_touch') then
    create trigger stand_logs_touch before insert or update on public.stand_logs
      for each row execute function public.touch_server_updated_at();
  end if;
end $$;

create index if not exists stand_logs_pull_idx on public.stand_logs (user_id, server_updated_at);

alter table public.stand_logs enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'stand_logs' and policyname = 'own rows'
  ) then
    create policy "own rows" on public.stand_logs for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;
