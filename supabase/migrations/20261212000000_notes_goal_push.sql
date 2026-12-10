-- One sentence per day, a weekly gym aim, and the phone tokens used to
-- ping when the app is closed. Owner-only, same as the rest of the book.
-- The private ping keys live in Vault, not in this file.

alter table public.settings
  add column workout_goal_days int not null default 3,
  add column show_notes boolean not null default true;

alter table public.settings
  drop constraint if exists settings_workout_goal_days_check;
alter table public.settings
  add constraint settings_workout_goal_days_check check (workout_goal_days between 1 and 7);

alter table public.habits
  drop constraint if exists habits_remind_at_check;
alter table public.habits
  add constraint habits_remind_at_check
  check (remind_at is null or remind_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

create table public.day_notes (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day                date not null,
  body               text not null default '' check (char_length(body) <= 280),
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, day)
);

create table public.push_subscriptions (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint           text not null check (endpoint like 'https://%' and char_length(endpoint) between 12 and 2000),
  p256dh             text not null check (char_length(p256dh) between 1 and 200),
  auth               text not null check (char_length(auth) between 1 and 200),
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, endpoint)
);

-- Which habit already got today's closed-app ping. Service role only.
create table public.push_sent (
  user_id            uuid not null references auth.users (id) on delete cascade,
  habit_id           uuid not null,
  day                date not null,
  sent_at            timestamptz not null default now(),
  primary key (user_id, habit_id, day)
);

do $$
declare
  t text;
begin
  foreach t in array array['day_notes', 'push_subscriptions'] loop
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

alter table public.push_sent enable row level security;

-- Returns the web-push keys only when the caller knows the cron secret.
-- Granted to service_role only. The secret and the private key stay in Vault.
create or replace function public.push_secrets(p_secret text)
returns table (vapid_public text, vapid_private text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected text;
begin
  select decrypted_secret into expected
  from vault.decrypted_secrets
  where name = 'life_push_cron';

  if expected is null or p_secret is null or p_secret <> expected then
    return;
  end if;

  return query
  select
    (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'life_vapid_public'),
    (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'life_vapid_private');
end;
$$;

revoke all on function public.push_secrets(text) from public;
revoke all on function public.push_secrets(text) from anon;
revoke all on function public.push_secrets(text) from authenticated;
grant execute on function public.push_secrets(text) to service_role;
