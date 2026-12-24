-- Things for the whole way: before the wedding, on the day, and after it.
--
--  1. Clothes: duo_members.wear, what each character has on. Either of the two can dress either one.
--  2. Votes: duo_votes. A question with two to four answers. Each picks in secret; both picks show once
--     both are in. Until then a phone only ever gets its own pick.
--  3. Messages for later: duo_letters. Nobody but the one who wrote it knows it exists. When its time
--     comes it turns into an ordinary message in the chat. "The wedding morning" follows the wedding date.
--  4. Shared lists: duo_things, for the home ('home'), the suitcase ('pack') and the bookings ('trip').
--  5. The honeymoon: where to and when, on the couple.
--
-- People are kept by seat, so moving to a new phone changes nothing here.
-- Additive: phones that don't know about it carry on as before. Safe to run twice.
-- It must be in place before the site that reads it goes live.
-- To go back:
--   select cron.unschedule('life-duo-letters');
--   drop table public.duo_votes, public.duo_letters, public.duo_things; drop the functions below;
--   put duo.photo_open and duo.leave back from 20261224000000_duo_more_fun.sql, duo.photos_lost from
--   20261223000001_duo_tidy.sql and the duo_members trigger from 20261224000010_duo_chat.sql.
--   The four new columns can stay, nothing else reads them.

-- ---------------------------------------------------------------- tables
alter table public.duo_members add column if not exists wear jsonb not null default '{}'::jsonb;
alter table public.duo_couples add column if not exists trip_to text check (char_length(trip_to) between 1 and 60);
alter table public.duo_couples add column if not exists trip_from date;
alter table public.duo_couples add column if not exists trip_till date;

create table if not exists public.duo_votes (
  id uuid primary key,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  seat smallint not null check (seat in (0, 1)), -- who asked
  title text not null check (char_length(title) between 1 and 120),
  options jsonb not null, -- [{"t": "words", "p": "photo path"}], two to four of them, checked in vote_new
  v0 smallint, v1 smallint,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists duo_votes_couple on public.duo_votes (couple_id, created_at);

create table if not exists public.duo_letters (
  id uuid primary key,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  seat smallint not null check (seat in (0, 1)),
  body text not null check (char_length(body) between 1 and 2000),
  at timestamptz, -- null: on the wedding morning
  zone text not null,
  created_at timestamptz not null default now()
);
create index if not exists duo_letters_due on public.duo_letters (at);
create index if not exists duo_letters_couple on public.duo_letters (couple_id, seat);

create table if not exists public.duo_things (
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9-]{1,60}$'),
  list text not null check (list in ('home', 'pack', 'trip')),
  title text not null check (char_length(title) between 1 and 80),
  note text check (char_length(note) <= 300),
  kind text check (kind ~ '^[a-z]{1,16}$'), -- the room, or what sort of booking
  who text check (who in ('0', '1', 'both')),
  day date,
  made_by smallint check (made_by in (0, 1)),
  done_at timestamptz,
  done_by smallint check (done_by in (0, 1)),
  gone_at timestamptz,
  at timestamptz not null default now(),
  primary key (couple_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['duo_votes', 'duo_letters', 'duo_things'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop trigger if exists duo_tell on public.%I', t);
    -- A letter is a secret, so the other phone isn't even told that this table moved.
    if t <> 'duo_letters' then
      execute format('create trigger duo_tell after insert or update or delete on public.%I for each row execute function duo.tell()', t);
    end if;
  end loop;
end $$;
-- The lists can be read. Votes and letters only through their functions.
grant select on public.duo_things to authenticated;
drop policy if exists "the two of you" on public.duo_things;
create policy "the two of you" on public.duo_things for select to authenticated
  using (couple_id = (select duo.my_couple()));

drop trigger if exists duo_tell on public.duo_members;
create trigger duo_tell after insert or delete or update of name, role, share, seen_at, read_at, wear on public.duo_members
  for each row execute function duo.tell();

-- ---------------------------------------------------------------- clothes
-- Only known places, and only short names in them: what each name looks like is the phones' business.
create or replace function duo.dress(p_seat integer, p_wear jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); clean jsonb; tag text := 'dress'; did boolean;
begin
  if p_seat is null or p_seat not in (0, 1) or jsonb_typeof(p_wear) is distinct from 'object' then raise exception 'bad_input'; end if;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into clean from jsonb_each(p_wear) e
    where e.key in ('hat', 'face', 'neck', 'body') and jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^[a-z0-9]{1,20}$';
  update public.duo_members set wear = clean where couple_id = c and seat = p_seat and wear is distinct from clean;
  did := found;
  if not did or p_seat = s or clean = '{}'::jsonb then return; end if;
  -- Trying on ten hats is one surprise, not ten.
  insert into duo.nudged (couple_id, seat, ref) values (c, s, tag)
    on conflict (couple_id, seat, ref) do update set at = now(), n = 1 where duo.nudged.at < now() - interval '15 minutes';
  if found then perform duo.ping('dress', null); end if;
end $$;

-- ---------------------------------------------------------------- votes
create or replace function duo.votes() returns table (id uuid, seat smallint, title text, options jsonb, mine smallint, theirs smallint, theirs_in boolean, created_at timestamptz, done_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select v.id, v.seat, v.title, v.options, case m.seat when 0 then v.v0 else v.v1 end,
    case when v.done_at is not null then case m.seat when 0 then v.v1 else v.v0 end end,
    case m.seat when 0 then v.v1 else v.v0 end is not null, v.created_at, v.done_at
  from public.duo_members m join public.duo_votes v on v.couple_id = m.couple_id
  where m.user_id = (select auth.uid()) order by v.created_at desc limit 200
$$;

create or replace function duo.vote_new(p_id uuid, p_title text, p_options jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); o jsonb; clean jsonb := '[]'::jsonb; t text; ph text;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  t := left(trim(coalesce(p_title, '')), 120);
  if t = '' or p_id is null or jsonb_typeof(p_options) is distinct from 'array' or jsonb_array_length(p_options) not between 2 and 4 then raise exception 'bad_input'; end if;
  for o in select * from jsonb_array_elements(p_options) loop
    ph := nullif(o ->> 'p', '');
    if ph is not null and (not duo.photo_ok(ph) or ph ~ '\.(webm|m4a|ogg)$') then raise exception 'bad_photo'; end if;
    if ph is null and coalesce(trim(o ->> 't'), '') = '' then raise exception 'bad_input'; end if;
    clean := clean || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('t', nullif(left(trim(o ->> 't'), 60), ''), 'p', ph)));
  end loop;
  if (select count(*) from public.duo_votes where couple_id = c) >= 1000 then raise exception 'too_many'; end if;
  insert into public.duo_votes (id, couple_id, seat, title, options) values (p_id, c, s, t, clean) on conflict (id) do nothing;
  if not found then return; end if; -- a retry after a lost answer
  -- An ordinary spot in the chat; the vote itself lives in its own table.
  insert into public.duo_posts (id, couple_id, author, kind, meta)
    values (gen_random_uuid(), c, auth.uid(), 'game', jsonb_build_object('kind', 'vote', 'vote', p_id));
  perform duo.ping('vote_new', p_id, jsonb_build_object('title', left(t, 80)));
end $$;

create or replace function duo.vote_put(p_id uuid, p_pick integer) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); v public.duo_votes; first_ boolean;
begin
  -- Locked, so two phones picking in the same second still open it exactly once.
  select * into v from public.duo_votes where id = p_id and couple_id = c for update;
  if v.id is null then raise exception 'gone'; end if;
  if v.done_at is not null then return; end if;
  if p_pick is null or p_pick < 0 or p_pick >= jsonb_array_length(v.options) then raise exception 'bad_input'; end if;
  first_ := (case s when 0 then v.v0 else v.v1 end) is null;
  update public.duo_votes set v0 = case s when 0 then p_pick else v0 end, v1 = case s when 1 then p_pick else v1 end where id = v.id returning * into v;
  if v.v0 is null or v.v1 is null then
    if first_ and v.seat <> s then perform duo.ping('vote_in', v.id, jsonb_build_object('title', left(v.title, 80))); end if;
    return;
  end if;
  update public.duo_votes set done_at = now() where id = v.id;
  insert into public.duo_posts (id, couple_id, author, kind, meta)
    values (gen_random_uuid(), c, auth.uid(), 'game', jsonb_build_object('kind', 'voted', 'vote', v.id));
  perform duo.ping('vote_over', v.id, jsonb_build_object('title', left(v.title, 80), 'same', v.v0 = v.v1));
end $$;

-- Whoever asked can take it back, while it's still open.
create or replace function duo.vote_drop(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  delete from public.duo_votes where id = p_id and couple_id = c and seat = duo.seat() and done_at is null;
  if found then delete from public.duo_posts where couple_id = c and kind = 'game' and meta ->> 'vote' = p_id::text; end if;
end $$;

-- ---------------------------------------------------------------- messages for later
-- Mine only. The other one learns nothing here, not even a number.
create or replace function duo.letters() returns table (id uuid, body text, at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.id, l.body, l.at, l.created_at from public.duo_members m join public.duo_letters l on l.couple_id = m.couple_id and l.seat = m.seat
  where m.user_id = (select auth.uid()) order by l.at nulls last, l.created_at limit 100
$$;

-- p_at null is the wedding morning, seven o'clock where the writer lives.
create or replace function duo.letter_put(p_id uuid, p_body text, p_at timestamptz, p_zone text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); t text := left(trim(coalesce(p_body, '')), 2000); w date;
begin
  if p_id is null or t = '' then raise exception 'bad_input'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) then raise exception 'bad_input'; end if;
  if p_at is null then
    select wedding_on into w from public.duo_couples where id = c;
    if w is null or (w + time '07:00') at time zone p_zone <= now() then raise exception 'bad_day'; end if;
  elsif p_at > now() + interval '10 years' then raise exception 'bad_day';
  end if;
  if (select count(*) from public.duo_letters where couple_id = c and seat = s and id <> p_id) >= 50 then raise exception 'too_many'; end if;
  insert into public.duo_letters (id, couple_id, seat, body, at, zone) values (p_id, c, s, t, p_at, p_zone)
    on conflict (id) do update set body = excluded.body, at = excluded.at, zone = excluded.zone
      where public.duo_letters.couple_id = c and public.duo_letters.seat = s;
end $$;

create or replace function duo.letter_drop(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.duo_letters where id = p_id and couple_id = duo.my_couple() and seat = duo.seat()
$$;

-- Every five minutes: what has come due becomes a message from the one who wrote it.
create or replace function duo.letters_go() returns integer
language plpgsql security definer set search_path = '' as $$
declare l record; pid uuid; n integer := 0;
begin
  for l in
    select x.*, m.user_id as author, o.user_id as reader from public.duo_letters x
      join public.duo_couples k on k.id = x.couple_id
      join public.duo_members m on m.couple_id = x.couple_id and m.seat = x.seat
      join public.duo_members o on o.couple_id = x.couple_id and o.seat <> x.seat
    where coalesce(x.at, (k.wedding_on + time '07:00') at time zone x.zone) <= now()
    order by x.at nulls last, x.created_at limit 200 for update of x skip locked
  loop
    pid := gen_random_uuid();
    insert into public.duo_posts (id, couple_id, author, kind, body, meta)
      values (pid, l.couple_id, l.author, 'text', l.body, jsonb_build_object('later', l.created_at) || case when l.at is null then '{"wedding": true}'::jsonb else '{}'::jsonb end);
    delete from public.duo_letters where id = l.id;
    perform duo.ping_to(l.reader, 'text', pid);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- the shared lists, and the trip
-- Changes one thing. p holds only what changes: title, note, kind, who, day, done, gone.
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
    done_at = case when p -> 'done' = 'true'::jsonb then coalesce(done_at, now()) when p ? 'done' then null else done_at end,
    done_by = case when p -> 'done' = 'true'::jsonb then coalesce(done_by, me) when p ? 'done' then null else done_by end,
    gone_at = case when p -> 'gone' = 'true'::jsonb then coalesce(gone_at, now()) when p ? 'gone' then null else gone_at end,
    at = now()
  where couple_id = c and id = p_id;
end $$;

create or replace function duo.trip_set(p_to text, p_from date, p_till date) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  if p_till is not null and (p_from is null or p_till < p_from) then raise exception 'bad_day'; end if;
  update public.duo_couples set trip_to = nullif(left(trim(p_to), 60), ''), trip_from = p_from, trip_till = p_till where id = c;
end $$;

-- ---------------------------------------------------------------- what was there, and has to know about the new things
create or replace function duo.photo_open(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p like duo.my_couple()::text || '/%' and (
    split_part(p, '/', 2) = (select auth.uid())::text
    or exists (select 1 from public.duo_posts x
               where x.photo = p and x.couple_id = duo.my_couple() and x.gone_at is null)
    or exists (select 1 from public.duo_votes v
               where v.couple_id = duo.my_couple() and v.options @> jsonb_build_array(jsonb_build_object('p', p)))
    or exists (select 1 from public.duo_reveal_parts a
               join public.duo_reveals r on r.id = a.reveal_id
               where a.photo = p and a.couple_id = duo.my_couple() and coalesce(r.opened_at, r.eaten_at) is not null)
  )
$$;
create or replace function duo.photos_lost() returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'duo-photos'
    and not exists (select 1 from public.duo_posts p where p.photo = o.name)
    and not exists (select 1 from public.duo_reveal_parts r where r.photo = o.name)
    and not exists (select 1 from public.duo_votes v where v.couple_id::text = split_part(o.name, '/', 1) and v.options @> jsonb_build_array(jsonb_build_object('p', o.name)))
    and (o.created_at < now() - interval '1 day'
      or not exists (select 1 from public.duo_couples c where c.id::text = split_part(o.name, '/', 1)))
  limit 500
$$;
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
create or replace function public.duo_dress(p_seat integer, p_wear jsonb) returns void language sql security invoker set search_path = '' as $$ select duo.dress(p_seat, p_wear) $$;
create or replace function public.duo_votes() returns table (id uuid, seat smallint, title text, options jsonb, mine smallint, theirs smallint, theirs_in boolean, created_at timestamptz, done_at timestamptz) language sql stable security invoker set search_path = '' as $$ select * from duo.votes() $$;
create or replace function public.duo_vote_new(p_id uuid, p_title text, p_options jsonb) returns void language sql security invoker set search_path = '' as $$ select duo.vote_new(p_id, p_title, p_options) $$;
create or replace function public.duo_vote_put(p_id uuid, p_pick integer) returns void language sql security invoker set search_path = '' as $$ select duo.vote_put(p_id, p_pick) $$;
create or replace function public.duo_vote_drop(p_id uuid) returns void language sql security invoker set search_path = '' as $$ select duo.vote_drop(p_id) $$;
create or replace function public.duo_letters() returns table (id uuid, body text, at timestamptz, created_at timestamptz) language sql stable security invoker set search_path = '' as $$ select * from duo.letters() $$;
create or replace function public.duo_letter_put(p_id uuid, p_body text, p_at timestamptz, p_zone text) returns void language sql security invoker set search_path = '' as $$ select duo.letter_put(p_id, p_body, p_at, p_zone) $$;
create or replace function public.duo_letter_drop(p_id uuid) returns void language sql security invoker set search_path = '' as $$ select duo.letter_drop(p_id) $$;
create or replace function public.duo_thing_put(p_id text, p_list text, p jsonb) returns void language sql security invoker set search_path = '' as $$ select duo.thing_put(p_id, p_list, p) $$;
create or replace function public.duo_trip_set(p_to text, p_from date, p_till date) returns void language sql security invoker set search_path = '' as $$ select duo.trip_set(p_to, p_from, p_till) $$;

do $$
declare f record;
  open_ text[] := array['dress','votes','vote_new','vote_put','vote_drop','letters','letter_put','letter_drop','thing_put','trip_set','leave','photo_open'];
  shut text[] := array['letters_go','photos_lost'];
begin
  for f in select p.oid::regprocedure sig, replace(p.proname, 'duo_', '') nm from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'duo' or (n.nspname = 'public' and p.proname like 'duo\_%') loop
    continue when f.nm <> all (open_ || shut);
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.nm = any (open_) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

select cron.schedule('life-duo-letters', '*/5 * * * *', 'select duo.letters_go()');
notify pgrst, 'reload schema';
