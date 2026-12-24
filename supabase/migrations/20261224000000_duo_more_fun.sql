-- Five things that make opening Life together more fun.
--
--  1. Peas that meet: nothing here, it runs over the live channel and stores nothing.
--  2. Good night: duo_nights. Each tucks in and may leave a note. The note stays shut until the other
--     one's phone says they're up, and never sooner than three hours after it was left.
--  3. Wedding jobs by game: duo_cakes. One cake each for a job, from the same seed. The other one's
--     cake is hidden until both are baked; then the server says who lost and puts the job on them.
--  4. Nothing left hanging: a plate alone under its lid for twelve hours is eaten (eaten_at): it opens
--     as it is and nobody can add to it. What waits for someone is told to them once a day at most,
--     at hours their phone chose, and never more than twice about the same thing.
--  5. Who knows who: duo_quizzes. Six questions, answered for yourself and guessed for the other.
--
-- People are kept by seat, so moving to a new phone changes nothing here.
-- Additive: phones that don't know about it carry on as before. Safe to run twice.
-- To go back:
--   select cron.unschedule('life-duo-nudge');
--   drop table public.duo_nights, public.duo_cakes, public.duo_quizzes, duo.nudges, duo.nudged;
--   drop the functions below; put duo.photo_open, duo.is_open, duo.reveal_put, duo.ping and duo.leave
--   back from 20261223000000_duo.sql; the three new columns can stay, nothing else reads them.

-- ---------------------------------------------------------------- tables
create table if not exists public.duo_nights (
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  night date not null, -- the evening it began
  seat smallint not null check (seat in (0, 1)),
  bed_at timestamptz not null default now(),
  up_at timestamptz,
  note text check (char_length(note) between 1 and 300), -- never granted to the phones
  note_at timestamptz,
  post_id uuid, -- the chat message the note became once it was read
  primary key (couple_id, night, seat)
);

create table if not exists public.duo_cakes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  job_id text not null check (job_id ~ '^[A-Za-z0-9-]{1,60}$'),
  seed integer not null default floor(random() * 2147483647)::integer,
  at timestamptz not null default now(),
  -- How far off each layer landed, in tenths, by seat.
  c0 integer[], c1 integer[],
  in_at timestamptz, -- the first cake
  done_at timestamptz,
  loser smallint check (loser in (0, 1)), -- null when it came out level
  unique (couple_id, job_id)
);

create table if not exists public.duo_quizzes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  n integer not null, -- which six questions
  by smallint not null check (by in (0, 1)),
  created_at timestamptz not null default now(),
  a0 text, a1 text, -- "my six|my six guesses"
  in_at timestamptz,
  done_at timestamptz,
  winner smallint check (winner in (0, 1)),
  unique (couple_id, n)
);

create table if not exists duo.nudges (
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  seat smallint not null check (seat in (0, 1)),
  on_ boolean not null,
  zone text not null,
  from_min smallint not null check (from_min between 0 and 1439),
  to_min smallint not null check (to_min between 0 and 1439),
  sent_at timestamptz,
  primary key (couple_id, seat)
);
create table if not exists duo.nudged (
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  seat smallint not null,
  ref text not null,
  n smallint not null default 1,
  at timestamptz not null default now(),
  primary key (couple_id, seat, ref)
);

alter table public.duo_reveals add column if not exists eaten_at timestamptz;
-- Whose move it is follows from each game's own rules, which only the phones know: they write it here.
alter table public.duo_games add column if not exists waits smallint[];
alter table public.duo_games add column if not exists waits_n integer;

do $$
declare t text;
begin
  foreach t in array array['duo_nights', 'duo_cakes', 'duo_quizzes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop trigger if exists duo_tell on public.%I', t);
    execute format('create trigger duo_tell after insert or update or delete on public.%I for each row execute function duo.tell()', t);
  end loop;
  foreach t in array array['nudges', 'nudged'] loop
    execute format('alter table duo.%I enable row level security', t);
    execute format('revoke all on duo.%I from public, anon, authenticated', t);
    execute format('grant all on duo.%I to service_role', t);
  end loop;
end $$;
-- Nights can be read, but not the words of a note. Cakes and quizzes only through their functions.
grant select (couple_id, night, seat, bed_at, up_at, note_at, post_id) on public.duo_nights to authenticated;
drop policy if exists "the two of you" on public.duo_nights;
create policy "the two of you" on public.duo_nights for select to authenticated
  using (couple_id = (select duo.my_couple()));

-- ---------------------------------------------------------------- pushes to someone by name
create or replace function duo.ping_to(p_who uuid, p_kind text, p_ref uuid, p_info jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare pid uuid; base text; secret text;
begin
  if p_who is null or not exists (select 1 from duo.push_targets where user_id = p_who) then return; end if;
  insert into duo.pings (to_user, kind, ref, info) values (p_who, p_kind, p_ref, p_info) returning id into pid;
  begin
    execute 'select (select decrypted_secret from vault.decrypted_secrets where name = ''project_url''),
                    (select decrypted_secret from vault.decrypted_secrets where name = ''life_push_cron'')'
      into base, secret;
    if base is not null and secret is not null then
      execute 'select net.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := 25000)'
        using base || '/functions/v1/duo-push',
              jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret),
              jsonb_build_object('id', pid);
    end if;
  exception when others then null; -- the post itself must go through even if pushes are down
  end;
end $$;
create or replace function duo.ping(p_kind text, p_ref uuid, p_info jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = '' as $$ select duo.ping_to(duo.partner(), p_kind, p_ref, p_info) $$;

-- ---------------------------------------------------------------- good night
create or replace function duo.night_put(p_night date, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); t text := nullif(left(trim(p_note), 300), ''); fresh boolean;
begin
  if not duo.near_today(p_night) then raise exception 'bad_day'; end if;
  insert into public.duo_nights (couple_id, night, seat) values (c, p_night, s) on conflict do nothing;
  fresh := found;
  -- A note that was read stays read; anything else can still be changed.
  update public.duo_nights set note = t, note_at = case when t is not null then now() end
    where couple_id = c and night = p_night and seat = s and post_id is null and note is distinct from t;
  -- Somebody already in bed isn't rung.
  if fresh and not exists (select 1 from public.duo_nights where couple_id = c and night = p_night and seat <> s and up_at is null) then
    perform duo.ping('night', null, jsonb_build_object('note', t is not null));
  end if;
end $$;

create or replace function duo.night_up(p_night date) returns void
language sql security definer set search_path = '' as $$
  update public.duo_nights set up_at = now()
  where couple_id = duo.my_couple() and night = p_night and seat = duo.seat() and up_at is null
$$;

-- I'm up: the note the other one left becomes a message in the chat, once.
create or replace function duo.night_open(p_night date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); x public.duo_nights; pid uuid; them uuid := duo.partner();
begin
  select * into x from public.duo_nights where couple_id = c and night = p_night and seat <> s for update;
  if x.post_id is not null then return x.post_id; end if;
  if x.note is null then return null; end if;
  if x.note_at > now() - interval '3 hours' then raise exception 'early'; end if;
  pid := gen_random_uuid();
  insert into public.duo_posts (id, couple_id, author, kind, body, meta)
    values (pid, c, them, 'text', x.note, jsonb_build_object('night', p_night));
  update public.duo_nights set note = null, post_id = pid where couple_id = c and night = p_night and seat = x.seat;
  perform duo.ping('night_read', pid);
  return pid;
end $$;

-- ---------------------------------------------------------------- a cake each for the next job
-- Straight on top is worth 5000; every tenth off takes 8. The same sum is in src/lib/duo/cake.ts.
create or replace function duo.cake_score(p integer[]) returns integer
language sql immutable set search_path = '' as $$ select coalesce(sum(greatest(0, 5000 - 8 * abs(x))), 0)::integer from unnest(p) x $$;

create or replace function duo.cakes() returns table (id uuid, job_id text, seed integer, mine integer[], theirs integer[], theirs_in boolean, in_at timestamptz, done_at timestamptz, loser smallint)
language sql stable security definer set search_path = '' as $$
  select k.id, k.job_id, k.seed, case m.seat when 0 then k.c0 else k.c1 end,
    case when k.done_at is not null then case m.seat when 0 then k.c1 else k.c0 end end,
    case m.seat when 0 then k.c1 else k.c0 end is not null, k.in_at, k.done_at, k.loser
  from public.duo_members m join public.duo_cakes k on k.couple_id = m.couple_id
  where m.user_id = (select auth.uid()) order by k.at desc limit 200
$$;

create or replace function duo.cake_new(p_job text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); k uuid;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  if p_job like 'j-%' and not exists (select 1 from public.duo_jobs where couple_id = c and id = p_job and gone_at is null) then raise exception 'gone'; end if;
  if (select count(*) from public.duo_cakes where couple_id = c) >= 300 then raise exception 'too_many'; end if;
  insert into public.duo_cakes (couple_id, job_id) values (c, p_job) on conflict (couple_id, job_id) do nothing;
  select id into k from public.duo_cakes where couple_id = c and job_id = p_job;
  return k;
end $$;

-- p_say is the job's name in the other one's language, for the notification.
create or replace function duo.cake_put(p_id uuid, p_layers integer[], p_say text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); k public.duo_cakes; a integer; b integer; say jsonb;
begin
  if cardinality(p_layers) <> 5 or exists (select 1 from unnest(p_layers) x where x is null or abs(x) > 5000) then raise exception 'bad_input'; end if;
  select * into k from public.duo_cakes where id = p_id and couple_id = c for update;
  if k.id is null then raise exception 'gone'; end if;
  -- One cake each: the first one counts, whatever is sent after it.
  if (case s when 0 then k.c0 else k.c1 end) is not null then return; end if;
  update public.duo_cakes set c0 = case s when 0 then p_layers else c0 end, c1 = case s when 1 then p_layers else c1 end, in_at = coalesce(in_at, now())
    where id = k.id returning * into k;
  say := jsonb_build_object('job', left(coalesce(trim(p_say), ''), 80), 'id', k.job_id);
  if k.c0 is null or k.c1 is null then
    perform duo.ping('cake_in', k.id, say);
    return;
  end if;
  a := duo.cake_score(k.c0); b := duo.cake_score(k.c1);
  update public.duo_cakes set done_at = now(), loser = case when a < b then 0 when b < a then 1 end where id = k.id returning * into k;
  -- The job goes to whoever lost, on the list the two already share.
  insert into public.duo_jobs (couple_id, id, made_by, who) values (c, k.job_id, s, coalesce(k.loser::text, 'both'))
    on conflict (couple_id, id) do update set who = excluded.who, at = now();
  insert into public.duo_posts (id, couple_id, author, kind, meta)
    values (gen_random_uuid(), c, case when k.loser is not null then (select user_id from public.duo_members where couple_id = c and seat <> k.loser) end,
      'game', jsonb_build_object('kind', 'cake', 'cake', k.id, 'job', k.job_id));
  perform duo.ping('cake_over', k.id, say || jsonb_build_object('you', case when k.loser is null then 'level' when k.loser = s then 'won' else 'lost' end));
end $$;

-- ---------------------------------------------------------------- who knows who
create or replace function duo.quizzes() returns table (id uuid, n integer, by smallint, created_at timestamptz, mine text, theirs text, theirs_in boolean, in_at timestamptz, done_at timestamptz, winner smallint)
language sql stable security definer set search_path = '' as $$
  select q.id, q.n, q.by, q.created_at, case m.seat when 0 then q.a0 else q.a1 end,
    case when q.done_at is not null then case m.seat when 0 then q.a1 else q.a0 end end,
    case m.seat when 0 then q.a1 else q.a0 end is not null, q.in_at, q.done_at, q.winner
  from public.duo_members m join public.duo_quizzes q on q.couple_id = m.couple_id
  where m.user_id = (select auth.uid()) order by q.n desc limit 100
$$;

create or replace function duo.quiz_new() returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); q uuid;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  perform 1 from public.duo_couples where id = c for update; -- two phones asking at once get the same one
  select id into q from public.duo_quizzes where couple_id = c and done_at is null;
  if q is not null then return q; end if;
  insert into public.duo_quizzes (couple_id, n, by)
    values (c, coalesce((select max(n) + 1 from public.duo_quizzes where couple_id = c), 0), duo.seat()) returning id into q;
  return q;
end $$;

create or replace function duo.quiz_put(p_id uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); q public.duo_quizzes; k0 integer; k1 integer; w smallint; who uuid;
begin
  if p_body is null or p_body !~ '^[0-3]{6}\|[0-3]{6}$' then raise exception 'bad_input'; end if;
  select * into q from public.duo_quizzes where id = p_id and couple_id = c for update;
  if q.id is null then raise exception 'gone'; end if;
  if (case s when 0 then q.a0 else q.a1 end) is not null then return; end if;
  update public.duo_quizzes set a0 = case s when 0 then p_body else a0 end, a1 = case s when 1 then p_body else a1 end, in_at = coalesce(in_at, now())
    where id = q.id returning * into q;
  if q.a0 is null or q.a1 is null then
    perform duo.ping('game_move', q.id, jsonb_build_object('game', 'know'));
    return;
  end if;
  select count(*) filter (where substr(q.a0, 7 + i, 1) = substr(q.a1, i, 1)), count(*) filter (where substr(q.a1, 7 + i, 1) = substr(q.a0, i, 1))
    into k0, k1 from generate_series(1, 6) i;
  w := case when k0 > k1 then 0 when k1 > k0 then 1 end;
  who := (select user_id from public.duo_members where couple_id = c and seat = w);
  update public.duo_quizzes set done_at = now(), winner = w where id = q.id;
  insert into public.duo_posts (id, couple_id, author, kind, meta)
    values (gen_random_uuid(), c, who, 'game', jsonb_build_object('kind', 'know', 'game', q.id));
  perform duo.ping('game_over', q.id, jsonb_build_object('game', 'know', 'you', who is not null and who = duo.partner()));
end $$;

-- ---------------------------------------------------------------- plates that waited too long
create or replace function duo.eat() returns void
language sql security definer set search_path = '' as $$
  update public.duo_reveals r set eaten_at = now()
  where r.kind = 'meal' and r.opened_at is null and r.eaten_at is null and cardinality(r.done) = 1
    and exists (select 1 from public.duo_reveal_parts a where a.reveal_id = r.id and a.at < now() - interval '12 hours')
$$;
create or replace function duo.is_open(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(opened_at, eaten_at) is not null from public.duo_reveals where id = r
$$;
create or replace function duo.photo_open(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p like duo.my_couple()::text || '/%' and (
    split_part(p, '/', 2) = (select auth.uid())::text
    or exists (select 1 from public.duo_posts x
               where x.photo = p and x.couple_id = duo.my_couple() and x.gone_at is null)
    or exists (select 1 from public.duo_reveal_parts a
               join public.duo_reveals r on r.id = a.reveal_id
               where a.photo = p and a.couple_id = duo.my_couple() and coalesce(r.opened_at, r.eaten_at) is not null)
  )
$$;
-- The same as before, but a plate that was eaten takes nothing more.
create or replace function duo.reveal_put(p_kind text, p_day date, p_slot text, p_photo text, p_body text) returns public.duo_reveals
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); r public.duo_reveals; post uuid; was boolean;
begin
  if not duo.near_today(p_day) then raise exception 'bad_day'; end if;
  if p_kind = 'meal' then
    if p_slot not in ('breakfast','lunch','dinner','snack') then raise exception 'bad_input'; end if;
    if p_photo is null or not duo.photo_ok(p_photo) then raise exception 'bad_photo'; end if;
  elsif p_kind = 'question' then
    if coalesce(trim(p_body), '') = '' or p_photo is not null then raise exception 'bad_input'; end if;
  else raise exception 'bad_input';
  end if;
  insert into public.duo_reveals (couple_id, kind, day, slot) values (c, p_kind, p_day, p_slot)
    on conflict (couple_id, kind, day, slot) do nothing;
  -- Locked, so two phones sealing in the same second still open it exactly once.
  select * into r from public.duo_reveals where couple_id = c and kind = p_kind and day = p_day and slot = p_slot for update;
  if r.opened_at is not null or r.eaten_at is not null then return r; end if;
  was := auth.uid() = any (r.done);
  insert into public.duo_reveal_parts (reveal_id, user_id, couple_id, photo, body)
    values (r.id, auth.uid(), c, p_photo, nullif(trim(p_body), ''))
    on conflict (reveal_id, user_id) do update set photo = excluded.photo, body = excluded.body, at = now();
  update public.duo_reveals set
      done = case when was then done else done || auth.uid() end,
      opened_at = case when (select count(*) from public.duo_reveal_parts where reveal_id = r.id) = 2 then now() end
    where id = r.id returning * into r;
  if r.opened_at is not null then
    post := gen_random_uuid();
    insert into public.duo_posts (id, couple_id, author, kind, meta)
      values (post, c, auth.uid(), 'reveal', jsonb_build_object('reveal', r.id, 'kind', r.kind, 'slot', r.slot, 'day', r.day));
    perform duo.ping('opened', r.id, jsonb_build_object('kind', r.kind, 'slot', r.slot));
  elsif not was then
    perform duo.ping('sealed', r.id, jsonb_build_object('kind', r.kind, 'slot', r.slot));
  end if;
  return r;
end $$;

-- ---------------------------------------------------------------- a word about what waits
-- p_n is the number of moves the phone counted, so an old answer never replaces a newer one.
create or replace function duo.waits(p_game uuid, p_n integer, p_seats smallint[]) returns void
language sql security definer set search_path = '' as $$
  update public.duo_games set waits = p_seats, waits_n = p_n
  where id = p_game and couple_id = duo.my_couple() and moves = p_n and over_at is null
    and waits_n is distinct from p_n and p_seats <@ '{0,1}'::smallint[]
$$;

-- This phone's own answer: whether it wants these, and between which hours of its own day.
create or replace function duo.nudge_set(p_on boolean, p_zone text, p_from integer, p_to integer) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) then raise exception 'bad_input'; end if;
  insert into duo.nudges (couple_id, seat, on_, zone, from_min, to_min) values (c, duo.seat(), p_on, p_zone, p_from, p_to)
    on conflict (couple_id, seat) do update set on_ = excluded.on_, zone = excluded.zone, from_min = excluded.from_min, to_min = excluded.to_min;
end $$;

-- Every half hour: eats what waited too long, then tells each person about one thing at most, when
-- it's their hour for it, they haven't been in Life for an hour, and nothing was said today.
create or replace function duo.nudge() returns integer
language plpgsql security definer set search_path = '' as $$
declare p record; x record; mins integer; sent integer := 0;
begin
  perform duo.eat();
  for p in
    select n.*, m.user_id, o.user_id as other from duo.nudges n
      join public.duo_members m on m.couple_id = n.couple_id and m.seat = n.seat
      join public.duo_members o on o.couple_id = n.couple_id and o.seat <> n.seat
    where n.on_ and m.seen_at < now() - interval '1 hour' and coalesce(n.sent_at, '-infinity') < now() - interval '20 hours'
      and exists (select 1 from duo.push_targets t where t.user_id = m.user_id)
  loop
    mins := extract(hour from now() at time zone p.zone) * 60 + extract(minute from now() at time zone p.zone);
    continue when not (case when p.from_min <= p.to_min then mins between p.from_min and p.to_min else mins >= p.from_min or mins <= p.to_min end);
    -- A new thing first, then the one that was mentioned longest ago. Twice is enough for anything.
    select w.* into x from (
      select 1 as rank, r.id as ref, jsonb_build_object('what', 'plate', 'slot', r.slot) as info, a.at
        from public.duo_reveals r join public.duo_reveal_parts a on a.reveal_id = r.id
        where r.couple_id = p.couple_id and r.kind = 'meal' and r.opened_at is null and r.eaten_at is null
          and r.done = array[p.other] and a.at < now() - interval '2 hours'
      union all
      select 2, k.id, jsonb_build_object('what', 'cake', 'id', k.job_id), k.in_at from public.duo_cakes k
        where k.couple_id = p.couple_id and k.done_at is null and k.in_at < now() - interval '4 hours'
          and (case p.seat when 0 then k.c0 else k.c1 end) is null
      union all
      select 3, q.id, jsonb_build_object('what', 'game', 'game', 'know'), q.in_at from public.duo_quizzes q
        where q.couple_id = p.couple_id and q.done_at is null and q.in_at < now() - interval '4 hours'
          and (case p.seat when 0 then q.a0 else q.a1 end) is null
      union all
      select 4, g.id, jsonb_build_object('what', 'game', 'game', g.kind), g.moved_at from public.duo_games g
        where g.couple_id = p.couple_id and g.over_at is null and g.moved_at < now() - interval '6 hours'
          and case when g.kind = 'meld' then exists (select 1 from public.duo_seals s where s.game_id = g.id and s.user_id = p.other and s.opened_at is null)
                     and not exists (select 1 from public.duo_seals s where s.game_id = g.id and s.user_id = p.user_id and s.opened_at is null)
                   else g.waits_n = g.moves and p.seat = any (g.waits) and g.moves > 0 end
    ) w left join duo.nudged d on d.couple_id = p.couple_id and d.seat = p.seat and d.ref = w.ref::text
    where d.ref is null or (d.n < 2 and d.at < now() - interval '2 days')
    order by d.n nulls first, d.at nulls first, w.rank, w.at limit 1;
    continue when not found;
    insert into duo.nudged (couple_id, seat, ref) values (p.couple_id, p.seat, x.ref::text)
      on conflict (couple_id, seat, ref) do update set n = duo.nudged.n + 1, at = now();
    update duo.nudges set sent_at = now() where couple_id = p.couple_id and seat = p.seat;
    perform duo.ping_to(p.user_id, 'nudge', x.ref, x.info);
    sent := sent + 1;
  end loop;
  delete from duo.nudged where at < now() - interval '60 days';
  return sent;
end $$;

-- A tap on "your turn, slowpoke": once every three hours for each game.
create or replace function duo.poke(p_game uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); k text; tag text := 'poke:' || p_game;
begin
  select kind into k from public.duo_games where id = p_game and couple_id = c and over_at is null;
  if k is null then select 'know' into k from public.duo_quizzes where id = p_game and couple_id = c and done_at is null; end if;
  if k is null then raise exception 'gone'; end if;
  insert into duo.nudged (couple_id, seat, ref) values (c, s, tag)
    on conflict (couple_id, seat, ref) do update set at = now(), n = 1 where duo.nudged.at < now() - interval '3 hours';
  if not found then return false; end if;
  perform duo.ping('poke', p_game, jsonb_build_object('game', k));
  return true;
end $$;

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
  delete from duo.nudges where couple_id = c and seat = s;
  delete from public.duo_reveal_parts a using public.duo_reveals r
    where a.reveal_id = r.id and a.user_id = auth.uid() and r.opened_at is null;
  if not exists (select 1 from public.duo_members where couple_id = c) then
    delete from public.duo_couples where id = c;
  end if;
end $$;

-- ---------------------------------------------------------------- the public doors
create or replace function public.duo_night_put(p_night date, p_note text default null) returns void language sql security invoker set search_path = '' as $$ select duo.night_put(p_night, p_note) $$;
create or replace function public.duo_night_up(p_night date) returns void language sql security invoker set search_path = '' as $$ select duo.night_up(p_night) $$;
create or replace function public.duo_night_open(p_night date) returns uuid language sql security invoker set search_path = '' as $$ select duo.night_open(p_night) $$;
create or replace function public.duo_cakes() returns table (id uuid, job_id text, seed integer, mine integer[], theirs integer[], theirs_in boolean, in_at timestamptz, done_at timestamptz, loser smallint) language sql stable security invoker set search_path = '' as $$ select * from duo.cakes() $$;
create or replace function public.duo_cake_new(p_job text) returns uuid language sql security invoker set search_path = '' as $$ select duo.cake_new(p_job) $$;
create or replace function public.duo_cake_put(p_id uuid, p_layers integer[], p_say text default null) returns void language sql security invoker set search_path = '' as $$ select duo.cake_put(p_id, p_layers, p_say) $$;
create or replace function public.duo_quizzes() returns table (id uuid, n integer, by smallint, created_at timestamptz, mine text, theirs text, theirs_in boolean, in_at timestamptz, done_at timestamptz, winner smallint) language sql stable security invoker set search_path = '' as $$ select * from duo.quizzes() $$;
create or replace function public.duo_quiz_new() returns uuid language sql security invoker set search_path = '' as $$ select duo.quiz_new() $$;
create or replace function public.duo_quiz_put(p_id uuid, p_body text) returns void language sql security invoker set search_path = '' as $$ select duo.quiz_put(p_id, p_body) $$;
create or replace function public.duo_waits(p_game uuid, p_n integer, p_seats smallint[]) returns void language sql security invoker set search_path = '' as $$ select duo.waits(p_game, p_n, p_seats) $$;
create or replace function public.duo_nudge_set(p_on boolean, p_zone text, p_from integer, p_to integer) returns void language sql security invoker set search_path = '' as $$ select duo.nudge_set(p_on, p_zone, p_from, p_to) $$;
create or replace function public.duo_poke(p_game uuid) returns boolean language sql security invoker set search_path = '' as $$ select duo.poke(p_game) $$;

do $$
declare f record;
  open_ text[] := array['night_put','night_up','night_open','cakes','cake_new','cake_put','quizzes','quiz_new','quiz_put','waits','nudge_set','poke','leave','reveal_put','is_open','photo_open'];
  shut text[] := array['ping_to','ping','cake_score','eat','nudge'];
begin
  for f in select p.oid::regprocedure sig, replace(p.proname, 'duo_', '') nm from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'duo' or (n.nspname = 'public' and p.proname like 'duo\_%') loop
    continue when f.nm <> all (open_ || shut);
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.nm = any (open_) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

select cron.schedule('life-duo-nudge', '7,37 * * * *', 'select duo.nudge()');
notify pgrst, 'reload schema';
