-- The wedding day, habits for two, and the chat in numbers.
--
--  1. The plan of the day: a fourth list in duo_things ('day') whose lines have a time. A quarter of an
--     hour before each, both phones are told (duo.day_go, every five minutes).
--  2. Habits for two: duo_habits. Each keeps the habit on their own phone as any other; what is shared
--     here is its name, how often, and the days each of them did it.
--  3. duo_numbers(): how much, when and with which emoji the two write. Counted when asked, never stored.
--
-- Additive: phones that don't know about it carry on as before. Safe to run twice.
-- It must be in place before the site that reads it goes live.
-- To go back:
--   select cron.unschedule('life-duo-day');
--   drop table public.duo_habits; delete from public.duo_things where list = 'day';
--   drop the functions duo_habit_new, _join, _days, _drop, duo_numbers and duo.day_go;
--   put duo.thing_put and duo.leave back from 20261224000020_duo_onward.sql.

-- ---------------------------------------------------------------- the plan of the day
alter table public.duo_things add column if not exists clock text check (clock ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
alter table public.duo_things add column if not exists told_at timestamptz;
alter table public.duo_things drop constraint if exists duo_things_list_check;
alter table public.duo_things add constraint duo_things_list_check check (list in ('home', 'pack', 'trip', 'day'));

-- As before, and now with a time. A step that moved is announced again.
create or replace function duo.thing_put(p_id text, p_list text, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); me smallint := duo.seat(); fresh boolean;
begin
  perform 1 from public.duo_couples where id = c for update; -- one change at a time, so the limit holds
  fresh := not exists (select 1 from public.duo_things where couple_id = c and id = p_id);
  if fresh then
    if coalesce(trim(p ->> 'title'), '') = '' then raise exception 'bad_input'; end if;
    if (select count(*) from public.duo_things where couple_id = c and gone_at is null) >= 400 then raise exception 'too_many'; end if;
    insert into public.duo_things (couple_id, id, list, title, made_by) values (c, p_id, p_list, left(trim(p ->> 'title'), 80), me);
  end if;
  update public.duo_things set
    title = coalesce(nullif(left(trim(p ->> 'title'), 80), ''), title),
    note = case when p ? 'note' then nullif(left(trim(p ->> 'note'), 300), '') else note end,
    kind = case when p ? 'kind' then p ->> 'kind' else kind end,
    who = case when p ? 'who' then p ->> 'who' else who end,
    day = case when p ? 'day' then (p ->> 'day')::date else day end,
    clock = case when p ? 'clock' then p ->> 'clock' else clock end,
    told_at = case when p ? 'clock' and p ->> 'clock' is distinct from clock then null else told_at end,
    done_at = case when p -> 'done' = 'true'::jsonb then coalesce(done_at, now()) when p ? 'done' then null else done_at end,
    done_by = case when p -> 'done' = 'true'::jsonb then coalesce(done_by, me) when p ? 'done' then null else done_by end,
    gone_at = case when p -> 'gone' = 'true'::jsonb then coalesce(gone_at, now()) when p ? 'gone' then null else gone_at end,
    at = now()
  where couple_id = c and id = p_id;
end $$;

-- A quarter of an hour before each step, told once. What is before five in the morning is the end of the night
-- before, not the start of the day. Whoever switched the gentle words off isn't told.
create or replace function duo.day_go() returns integer
language plpgsql security definer set search_path = '' as $$
declare x record; m record; n integer := 0;
begin
  for x in
    select t.couple_id, t.id, t.title, t.clock, t.who from public.duo_things t
      join public.duo_couples k on k.id = t.couple_id
      join lateral (select z.zone from duo.nudges z where z.couple_id = t.couple_id order by z.seat limit 1) z on true
    where t.list = 'day' and t.gone_at is null and t.clock is not null and t.told_at is null
      and k.wedding_on between current_date - 2 and current_date + 2
      and (k.wedding_on + t.clock::time + case when t.clock < '05:00' then interval '1 day' else interval '0' end) at time zone z.zone
          between now() - interval '2 minutes' and now() + interval '16 minutes'
    order by t.clock for update of t skip locked
  loop
    update public.duo_things set told_at = now() where couple_id = x.couple_id and id = x.id;
    for m in select d.user_id from public.duo_members d join duo.nudges z on z.couple_id = d.couple_id and z.seat = d.seat
             where d.couple_id = x.couple_id and z.on_ and (x.who is null or x.who = 'both' or x.who = d.seat::text) loop
      perform duo.ping_to(m.user_id, 'day_next', null, jsonb_build_object('title', x.title, 'clock', x.clock));
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- habits for two
create table if not exists public.duo_habits (
  id uuid primary key,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  art text not null check (char_length(art) between 1 and 16),
  plan jsonb not null default '{}'::jsonb, -- {"frequency", "everyN", "days"}: how often, for whoever joins
  made_by smallint not null check (made_by in (0, 1)),
  h0 uuid, h1 uuid, -- the habit each of them keeps it as; null: not in it
  d0 date[] not null default '{}', d1 date[] not null default '{}', -- the days each of them did it
  created_at timestamptz not null default now()
);
create index if not exists duo_habits_couple on public.duo_habits (couple_id);
alter table public.duo_habits enable row level security;
revoke all on public.duo_habits from public, anon, authenticated;
grant all on public.duo_habits to service_role;
grant select on public.duo_habits to authenticated;
drop policy if exists "the two of you" on public.duo_habits;
create policy "the two of you" on public.duo_habits for select to authenticated using (couple_id = (select duo.my_couple()));
drop trigger if exists duo_tell on public.duo_habits;
create trigger duo_tell after insert or update or delete on public.duo_habits for each row execute function duo.tell();

-- The last four hundred of them, each once, none from the future.
create or replace function duo.days_ok(p date[]) returns date[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(d order by d), '{}') from (select distinct d from unnest(p) d where d is not null and d <= current_date + 1 order by d desc limit 400) x
$$;

create or replace function duo.habit_new(p_id uuid, p_title text, p_art text, p_plan jsonb, p_mine uuid, p_days date[]) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); t text := left(trim(coalesce(p_title, '')), 80); a text := left(coalesce(nullif(trim(p_art), ''), '⭐'), 16); dd date[] := duo.days_ok(p_days); pl jsonb;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  if p_id is null or p_mine is null or t = '' then raise exception 'bad_input'; end if;
  perform 1 from public.duo_couples where id = c for update;
  if (select count(*) from public.duo_habits where couple_id = c) >= 12 then raise exception 'too_many'; end if;
  pl := jsonb_build_object(
    'frequency', case when p_plan ->> 'frequency' in ('daily', 'interval', 'days') then p_plan ->> 'frequency' else 'daily' end,
    'everyN', case when p_plan ->> 'everyN' ~ '^([1-9]|[1-9][0-9])$' then (p_plan ->> 'everyN')::integer else 1 end,
    'days', case when p_plan ->> 'days' ~ '^[0-6]{1,7}$' then p_plan ->> 'days' else '0123456' end);
  insert into public.duo_habits (id, couple_id, title, art, plan, made_by, h0, h1, d0, d1)
    values (p_id, c, t, a, pl, s, case s when 0 then p_mine end, case s when 1 then p_mine end, case s when 0 then dd else '{}' end, case s when 1 then dd else '{}' end)
    on conflict (id) do nothing;
  if found then perform duo.ping('habit_new', p_id, jsonb_build_object('title', t, 'art', a)); end if;
end $$;

create or replace function duo.habit_join(p_id uuid, p_mine uuid, p_days date[]) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); r public.duo_habits; was uuid;
begin
  if p_mine is null then raise exception 'bad_input'; end if;
  select * into r from public.duo_habits where id = p_id and couple_id = c for update;
  if r.id is null then raise exception 'gone'; end if;
  was := case s when 0 then r.h0 else r.h1 end;
  update public.duo_habits set h0 = case s when 0 then p_mine else h0 end, h1 = case s when 1 then p_mine else h1 end,
    d0 = case s when 0 then duo.days_ok(p_days) else d0 end, d1 = case s when 1 then duo.days_ok(p_days) else d1 end where id = r.id;
  -- A new phone finding its own habit again is no news.
  if was is null then perform duo.ping('habit_on', r.id, jsonb_build_object('title', r.title, 'art', r.art)); end if;
end $$;

-- All the days I did it, as my phone knows them. A tick for today is told, once in three hours for all of them together.
create or replace function duo.habit_days(p_id uuid, p_days date[]) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); r public.duo_habits; dd date[] := duo.days_ok(p_days); mine date[]; theirs date[]; today date;
begin
  select * into r from public.duo_habits where id = p_id and couple_id = c for update;
  if r.id is null then raise exception 'gone'; end if;
  mine := case s when 0 then r.d0 else r.d1 end; theirs := case s when 0 then r.d1 else r.d0 end;
  if mine = dd then return; end if;
  update public.duo_habits set d0 = case s when 0 then dd else d0 end, d1 = case s when 1 then dd else d1 end where id = r.id;
  if (case s when 0 then r.h1 else r.h0 end) is null then return; end if;
  today := (now() at time zone coalesce((select n.zone from duo.nudges n where n.couple_id = c and n.seat = s), 'Asia/Baghdad'))::date;
  if not today = any (dd) or today = any (mine) then return; end if;
  insert into duo.nudged (couple_id, seat, ref) values (c, s, 'habit')
    on conflict (couple_id, seat, ref) do update set at = now(), n = 1 where duo.nudged.at < now() - interval '3 hours';
  if found then perform duo.ping('habit_in', r.id, jsonb_build_object('title', r.title, 'art', r.art, 'both', today = any (theirs))); end if;
end $$;

-- For one of them it ends for both: each keeps their own habit, and their own days.
create or replace function duo.habit_drop(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.duo_habits where id = p_id and couple_id = duo.my_couple()
$$;

-- ---------------------------------------------------------------- the chat in numbers
-- Everything by seat: [seat 0, seat 1]. A day begins at four in the morning, where the one asking lives.
create or replace function duo.numbers(p_zone text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); out_ jsonb;
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) then raise exception 'bad_input'; end if;
  with p as materialized (
    select m.seat, x.kind, x.body, x.created_at, x.meta, (x.created_at at time zone p_zone) as here, ((x.created_at at time zone p_zone) - interval '4 hours')::date as day
      from public.duo_posts x join public.duo_members m on m.couple_id = x.couple_id and m.user_id = x.author
      where x.couple_id = c and x.gone_at is null and x.kind in ('text', 'photo', 'sticker', 'voice', 'todo', 'workout')
  ), by_day as (select day, count(*) as n, count(distinct seat) as who from p group by day),
  firsts as (select distinct on (day) day, seat from p order by day, created_at),
  runs as (select count(*) as n, max(day) as till from (select day, day - (row_number() over (order by day))::integer as grp from by_day where who = 2) g group by grp),
  emo as (select p.seat, e[1] as e, count(*) as n from p, lateral regexp_matches(p.body, '[\u2600-\u27BF\u2B50\U0001F300-\U0001F3FA\U0001F400-\U0001F64F\U0001F680-\U0001F6FF\U0001F90C-\U0001F9FF\U0001FA70-\U0001FAFF]', 'g') e
          where p.body is not null group by 1, 2),
  top as (select seat, e, n, row_number() over (partition by seat order by n desc, e) as at from emo)
  select jsonb_build_object(
    'since', (select min(created_at) from p),
    'all', jsonb_build_array((select count(*) from p where seat = 0), (select count(*) from p where seat = 1)),
    'photos', jsonb_build_array((select count(*) from p where seat = 0 and kind = 'photo'), (select count(*) from p where seat = 1 and kind = 'photo')),
    'voice', jsonb_build_array((select count(*) from p where seat = 0 and kind = 'voice'), (select count(*) from p where seat = 1 and kind = 'voice')),
    'faces', jsonb_build_array((select count(*) from p where seat = 0 and kind = 'sticker'), (select count(*) from p where seat = 1 and kind = 'sticker')),
    'first', jsonb_build_array((select count(*) from firsts where seat = 0), (select count(*) from firsts where seat = 1)),
    'late', jsonb_build_array((select count(*) from p where seat = 0 and extract(hour from here) < 4), (select count(*) from p where seat = 1 and extract(hour from here) < 4)),
    'days', (select count(*) from by_day where who = 2),
    'best', (select jsonb_build_object('day', day, 'n', n) from by_day order by n desc, day limit 1),
    'run', coalesce((select max(n) from runs), 0),
    'hour', (select extract(hour from here)::integer from p group by 1 order by count(*) desc, 1 limit 1),
    'kept', (select count(*) from p where meta @> '{"kept": true}'),
    'emoji', jsonb_build_array(
      coalesce((select jsonb_agg(jsonb_build_array(e, n) order by at) from top where seat = 0 and at <= 3), '[]'::jsonb),
      coalesce((select jsonb_agg(jsonb_build_array(e, n) order by at) from top where seat = 1 and at <= 3), '[]'::jsonb))
  ) into out_;
  return out_;
end $$;

-- ---------------------------------------------------------------- what was there, and has to know about the new things
create or replace function duo.leave() returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat();
begin
  delete from public.duo_members where user_id = auth.uid();
  delete from duo.push_targets where user_id = auth.uid();
  -- What I shared goes with me; the chat stays with the one who stays.
  delete from public.duo_days where user_id = auth.uid();
  delete from public.duo_nights where couple_id = c and seat = s;
  delete from public.duo_quizzes where couple_id = c and done_at is null;
  delete from public.duo_cakes where couple_id = c and done_at is null;
  delete from public.duo_votes where couple_id = c and done_at is null;
  -- A habit for two needs two. Each still has it as their own.
  delete from public.duo_habits where couple_id = c;
  -- Nobody is left to send my letters, and none may reach whoever comes next.
  delete from public.duo_letters where couple_id = c;
  delete from duo.nudges where couple_id = c and seat = s;
  delete from public.duo_reveal_parts a using public.duo_reveals r
    where a.reveal_id = r.id and a.user_id = auth.uid() and r.opened_at is null;
  if not exists (select 1 from public.duo_members where couple_id = c) then
    delete from public.duo_couples where id = c;
  end if;
end $$;

-- ---------------------------------------------------------------- the public doors
create or replace function public.duo_habit_new(p_id uuid, p_title text, p_art text, p_plan jsonb, p_mine uuid, p_days date[]) returns void language sql security invoker set search_path = '' as $$ select duo.habit_new(p_id, p_title, p_art, p_plan, p_mine, p_days) $$;
create or replace function public.duo_habit_join(p_id uuid, p_mine uuid, p_days date[]) returns void language sql security invoker set search_path = '' as $$ select duo.habit_join(p_id, p_mine, p_days) $$;
create or replace function public.duo_habit_days(p_id uuid, p_days date[]) returns void language sql security invoker set search_path = '' as $$ select duo.habit_days(p_id, p_days) $$;
create or replace function public.duo_habit_drop(p_id uuid) returns void language sql security invoker set search_path = '' as $$ select duo.habit_drop(p_id) $$;
create or replace function public.duo_numbers(p_zone text) returns jsonb language sql stable security invoker set search_path = '' as $$ select duo.numbers(p_zone) $$;

do $$
declare f record;
  open_ text[] := array['habit_new','habit_join','habit_days','habit_drop','numbers','thing_put','leave'];
  shut text[] := array['day_go','days_ok'];
begin
  for f in select p.oid::regprocedure sig, replace(p.proname, 'duo_', '') nm from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'duo' or (n.nspname = 'public' and p.proname like 'duo\_%') loop
    continue when f.nm <> all (open_ || shut);
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.nm = any (open_) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

select cron.schedule('life-duo-day', '*/5 * * * *', 'select duo.day_go()');
notify pgrst, 'reload schema';
