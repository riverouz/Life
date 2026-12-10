-- v3 workout log: machines in the home gym, and sets.
-- A "workout" is every set logged on a day, so there's no separate workouts table.

create table public.machines (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id                 uuid not null,
  name               text not null check (char_length(name) between 1 and 60),
  emoji              text not null default '🏋️',
  kind               text not null default 'strength' check (kind in ('strength', 'cardio')),
  sort_order         int not null default 0,
  archived           boolean not null default false,
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.workout_sets (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id                 uuid not null,
  day                date not null,
  machine_id         uuid not null,
  at                 timestamptz not null,
  reps               int check (reps between 0 and 500),
  weight_kg          numeric(6,2) check (weight_kg between 0 and 500), -- 0 = bodyweight
  minutes            numeric(5,1) check (minutes between 0 and 600),
  deleted            boolean not null default false,
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, machine_id) references public.machines (user_id, id) on delete cascade
);

create index workout_sets_day_idx on public.workout_sets (user_id, day);

do $$
declare
  t text;
begin
  foreach t in array array['machines', 'workout_sets'] loop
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
