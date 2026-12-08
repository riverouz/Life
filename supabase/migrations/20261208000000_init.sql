-- Life v1 schema.
-- Every row belongs to auth.uid(); RLS keeps it that way.
-- `updated_at` is written by the client, `server_updated_at` by the trigger
-- below and is what the app's sync pull uses as its cursor.

create or replace function public.touch_server_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

-- settings ------------------------------------------------------------------
create table public.settings (
  user_id              uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  wedding_date         date not null default '2027-03-27',
  journey_start        date,
  height_cm            numeric(5,1) not null default 177,
  start_weight_kg      numeric(5,2) not null default 105,
  goal_weight_kg       numeric(5,2),
  water_goal           int not null default 8 check (water_goal between 1 and 40),
  water_unit           text not null default 'glass' check (water_unit in ('glass', 'bottle')),
  water_unit_ml        int not null default 250 check (water_unit_ml between 50 and 5000),
  supplements_enabled  boolean not null default false,
  timezone             text not null default 'Asia/Baghdad',
  updated_at           timestamptz not null default now(),
  server_updated_at    timestamptz not null default now()
);

-- habits (supplements are habits with kind = 'supplement') -------------------
create table public.habits (
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id                   uuid not null,
  name                 text not null check (char_length(name) between 1 and 80),
  emoji                text not null default '✅',
  kind                 text not null default 'habit' check (kind in ('habit', 'supplement')),
  sort_order           int not null default 0,
  start_day            date not null,
  archived             boolean not null default false,
  updated_at           timestamptz not null default now(),
  server_updated_at    timestamptz not null default now(),
  primary key (user_id, id)
);

-- habit_logs: one row per habit per local day ------------------------------
create table public.habit_logs (
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id             uuid not null,
  day                  date not null,
  done                 boolean not null default true,
  updated_at           timestamptz not null default now(),
  server_updated_at    timestamptz not null default now(),
  primary key (user_id, habit_id, day),
  foreign key (user_id, habit_id) references public.habits (user_id, id) on delete cascade
);

-- water_logs: one counter per local day ------------------------------------
create table public.water_logs (
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day                  date not null,
  count                int not null default 0 check (count between 0 and 100),
  goal                 int not null default 8,
  updated_at           timestamptz not null default now(),
  server_updated_at    timestamptz not null default now(),
  primary key (user_id, day)
);

-- weight_logs: one weigh-in per local day ----------------------------------
create table public.weight_logs (
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day                  date not null,
  weight_kg            numeric(5,2) not null check (weight_kg between 20 and 400),
  deleted              boolean not null default false,
  updated_at           timestamptz not null default now(),
  server_updated_at    timestamptz not null default now(),
  primary key (user_id, day)
);

-- triggers, pull indexes, RLS ------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['settings', 'habits', 'habit_logs', 'water_logs', 'weight_logs'] loop
    execute format(
      'create trigger %1$s_touch before insert or update on public.%1$I
         for each row execute function public.touch_server_updated_at()', t);
    execute format(
      'create index %1$s_pull_idx on public.%1$I (user_id, server_updated_at)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;
