-- v2 check-ins: mood, meals, sleep + the "show on Today" toggles.
-- Same conventions as init: (user_id, day…) keys, client updated_at,
-- trigger-set server_updated_at for sync pulls, owner-only RLS.

alter table public.settings
  add column show_mood  boolean not null default true,
  add column show_sleep boolean not null default true,
  add column show_meals boolean not null default true;

create table public.mood_logs (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day                date not null,
  mood               smallint check (mood between 1 and 5), -- null = cleared
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, day)
);

create table public.meal_logs (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day                date not null,
  slot               text not null check (slot in ('breakfast', 'lunch', 'dinner')),
  quality            text check (quality in ('healthy', 'ok', 'bad')), -- null = cleared
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, day, slot)
);

-- Sleep for the night that ended on the morning of `day`.
create table public.sleep_logs (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day                date not null,
  hours              numeric(3,1) check (hours between 0 and 24), -- null = cleared
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, day)
);

do $$
declare
  t text;
begin
  foreach t in array array['mood_logs', 'meal_logs', 'sleep_logs'] loop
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
