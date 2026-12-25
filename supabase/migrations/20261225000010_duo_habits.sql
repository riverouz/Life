-- A habit the two of them keep together.
--
--  * duo_habits: one of them asks, the other says yes. Only then does either one's tick leave a phone.
--    The habit itself stays an ordinary habit on each phone, under the same id, so it is ticked, reminded
--    and counted like any other. Nothing about any other habit is told here.
--  * duo_habit_days: a row is one seat's tick on one day.
--  * plan: how often, in the phone's own words ({"frequency", "everyN", "days"}), so it falls on the same days for both.
--
-- People are kept by seat, so moving to a new phone changes nothing. Additive: phones that don't know about
-- it carry on as before. Safe to run twice. Life also runs without it; then the way in isn't shown.
-- To go back:
--   drop trigger duo_habits_go on public.duo_members;
--   drop table public.duo_habit_days, public.duo_habits; drop the functions below. Nothing else uses them.

create table if not exists public.duo_habits (
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  emoji text not null check (char_length(emoji) between 1 and 16),
  plan jsonb not null,
  start date not null,
  asked_by smallint not null check (asked_by in (0, 1)),
  yes_at timestamptz,
  gone_at timestamptz,
  at timestamptz not null default now(),
  primary key (couple_id, id)
);
create table if not exists public.duo_habit_days (
  couple_id uuid not null,
  habit_id uuid not null,
  day date not null,
  seat smallint not null check (seat in (0, 1)),
  at timestamptz not null default now(),
  primary key (couple_id, habit_id, day, seat),
  foreign key (couple_id, habit_id) references public.duo_habits (couple_id, id) on delete cascade
);
do $$
declare t text;
begin
  foreach t in array array['duo_habits', 'duo_habit_days'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists "the two of you" on public.%I', t);
    execute format('create policy "the two of you" on public.%I for select to authenticated using (couple_id = (select duo.my_couple()))', t);
    execute format('drop trigger if exists duo_tell on public.%I', t);
    execute format('create trigger duo_tell after insert or update or delete on public.%I for each row execute function duo.tell()', t);
  end loop;
end $$;

-- Whoever unpairs takes the shared habits apart: each phone keeps its own habit and its own days. The same
-- person on a new phone isn't that: there the old account's row is taken away by the new account.
create or replace function duo.habits_go() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.user_id = auth.uid() then delete from public.duo_habits where couple_id = old.couple_id; end if;
  return null;
end $$;
drop trigger if exists duo_habits_go on public.duo_members;
create trigger duo_habits_go after delete on public.duo_members for each row execute function duo.habits_go();

-- p_say: the habit's name in the other one's language, for the notification.
create or replace function duo.habit_ask(p_id uuid, p_name text, p_emoji text, p_plan jsonb, p_start date, p_say text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); n text := left(trim(coalesce(p_name, '')), 80); clean jsonb;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  if p_id is null or n = '' or coalesce(trim(p_emoji), '') = '' or not duo.near_today(p_start) then raise exception 'bad_input'; end if;
  if coalesce(p_plan ->> 'frequency', '') not in ('daily', 'interval', 'days') or coalesce(p_plan ->> 'days', '') !~ '^[0-6]{0,7}$'
    or coalesce(p_plan ->> 'everyN', '1') !~ '^[0-9]{1,2}$' then raise exception 'bad_input'; end if;
  clean := jsonb_build_object('frequency', p_plan ->> 'frequency', 'everyN', coalesce(p_plan ->> 'everyN', '1')::integer, 'days', coalesce(p_plan ->> 'days', ''));
  perform 1 from public.duo_couples where id = c for update; -- one at a time, so the limit holds
  if exists (select 1 from public.duo_habits where couple_id = c and id = p_id and gone_at is null) then return; end if;
  if (select count(*) from public.duo_habits where couple_id = c and gone_at is null) >= 8 then raise exception 'too_many'; end if;
  -- Asked again after it ended: what they did together then stays.
  insert into public.duo_habits (couple_id, id, name, emoji, plan, start, asked_by) values (c, p_id, n, left(trim(p_emoji), 16), clean, p_start, s)
    on conflict (couple_id, id) do update set name = excluded.name, emoji = excluded.emoji, plan = excluded.plan, start = excluded.start, asked_by = s, yes_at = null, gone_at = null, at = now();
  perform duo.ping('habit_ask', p_id, jsonb_build_object('title', left(trim(coalesce(nullif(trim(p_say), ''), n)), 80)));
end $$;

create or replace function duo.habit_answer(p_id uuid, p_yes boolean, p_say text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); h public.duo_habits;
begin
  update public.duo_habits set yes_at = case when p_yes then now() end, gone_at = case when p_yes then null else now() end, at = now()
    where couple_id = c and id = p_id and asked_by <> s and yes_at is null and gone_at is null returning * into h;
  if h.id is not null and p_yes then perform duo.ping('habit_yes', p_id, jsonb_build_object('title', left(trim(coalesce(nullif(trim(p_say), ''), h.name)), 80))); end if;
end $$;

create or replace function duo.habit_end(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.duo_habits set gone_at = now(), at = now() where couple_id = duo.need_couple() and id = p_id and gone_at is null
$$;

-- My half of a day. The other one hears of it once a day at most, for the first habit only, while theirs is
-- still open, when it's about today and inside the hours they chose for such words.
create or replace function duo.habit_tick(p_id uuid, p_day date, p_on boolean, p_say text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); h public.duo_habits; q duo.nudges; mins integer;
begin
  select * into h from public.duo_habits where couple_id = c and id = p_id and yes_at is not null and gone_at is null;
  if h.id is null or p_day is null or p_day > (now() at time zone 'utc')::date + 1 or p_day < current_date - 60 then return; end if;
  if not p_on then
    delete from public.duo_habit_days where couple_id = c and habit_id = p_id and day = p_day and seat = s;
    return;
  end if;
  insert into public.duo_habit_days (couple_id, habit_id, day, seat) values (c, p_id, p_day, s) on conflict do nothing;
  if not found or coalesce(trim(p_say), '') = '' then return; end if;
  if exists (select 1 from public.duo_habit_days where couple_id = c and habit_id = p_id and day = p_day and seat <> s) then return; end if;
  select * into q from duo.nudges where couple_id = c and seat <> s;
  if q.seat is null or not q.on_ or p_day <> (now() at time zone q.zone)::date then return; end if;
  mins := extract(hour from now() at time zone q.zone) * 60 + extract(minute from now() at time zone q.zone);
  if not (case when q.from_min <= q.to_min then mins between q.from_min and q.to_min else mins >= q.from_min or mins <= q.to_min end) then return; end if;
  insert into duo.nudged (couple_id, seat, ref) values (c, q.seat, 'habit')
    on conflict (couple_id, seat, ref) do update set at = now(), n = 1 where duo.nudged.at < now() - interval '20 hours';
  if found then perform duo.ping('habit_half', p_id, jsonb_build_object('title', left(trim(p_say), 80))); end if;
end $$;

create or replace function public.duo_habit_ask(p_id uuid, p_name text, p_emoji text, p_plan jsonb, p_start date, p_say text default null) returns void language sql security invoker set search_path = '' as $$ select duo.habit_ask(p_id, p_name, p_emoji, p_plan, p_start, p_say) $$;
create or replace function public.duo_habit_answer(p_id uuid, p_yes boolean, p_say text default null) returns void language sql security invoker set search_path = '' as $$ select duo.habit_answer(p_id, p_yes, p_say) $$;
create or replace function public.duo_habit_end(p_id uuid) returns void language sql security invoker set search_path = '' as $$ select duo.habit_end(p_id) $$;
create or replace function public.duo_habit_tick(p_id uuid, p_day date, p_on boolean, p_say text default null) returns void language sql security invoker set search_path = '' as $$ select duo.habit_tick(p_id, p_day, p_on, p_say) $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig, replace(p.proname, 'duo_', '') nm from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'duo' or (n.nspname = 'public' and p.proname like 'duo\_%')) and replace(p.proname, 'duo_', '') in ('habit_ask', 'habit_answer', 'habit_end', 'habit_tick', 'habits_go') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.nm <> 'habits_go' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
notify pgrst, 'reload schema';
