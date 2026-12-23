-- Life for two: pairing, chat, blind reveals, duels, shared goals, games, pushes.
--
-- Who can read what
--  * Every table is readable by the two members of a couple and by nobody else.
--  * A sealed photo, answer or game word is readable by its owner only, until both are in.
--  * Nobody writes to a table directly. Every write goes through a duo_* function that
--    checks the caller, so one phone can't write as the other or open a seal early.
-- Safe to run twice.

create schema if not exists duo;
revoke all on schema duo from public, anon;
grant usage on schema duo to authenticated, service_role;

-- ---------------------------------------------------------------- tables
create table if not exists public.duo_couples (
  id uuid primary key default gen_random_uuid(),
  wedding_on date,
  created_at timestamptz not null default now()
);

create table if not exists public.duo_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  seat smallint not null check (seat in (0, 1)),
  name text not null check (char_length(name) between 1 and 30),
  role text not null check (role in ('groom', 'bride')),
  lang text not null default 'en' check (lang in ('en', 'ar')),
  -- What the partner may see: {"steps":true,...}. Everything is off until its owner turns it on.
  share jsonb not null default '{}'::jsonb,
  seen_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  unique (couple_id, seat)
);

create table if not exists duo.invites (
  code_hash bytea primary key,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  seat smallint not null check (seat in (0, 1)),
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);

-- One row per wrong code or new phone account, so both can be limited.
create table if not exists duo.attempts (
  id bigint generated always as identity primary key,
  kind text not null,
  at timestamptz not null default now()
);

create table if not exists public.duo_posts (
  id uuid primary key,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  author uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('text','photo','sticker','todo','workout','reveal','duel','goal','game')),
  body text check (char_length(body) <= 2000),
  photo text,
  meta jsonb not null default '{}'::jsonb check (pg_column_size(meta) <= 4000),
  reply_to uuid references public.duo_posts (id) on delete set null,
  created_at timestamptz not null default now(),
  gone_at timestamptz
);
create index if not exists duo_posts_feed on public.duo_posts (couple_id, created_at desc);
create index if not exists duo_posts_photo on public.duo_posts (photo) where photo is not null;

create table if not exists public.duo_reacts (
  post_id uuid not null references public.duo_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  face text not null check (char_length(face) between 1 and 16),
  at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists duo_reacts_couple on public.duo_reacts (couple_id, at);

create table if not exists public.duo_reveals (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  kind text not null check (kind in ('meal', 'question')),
  day date not null,
  slot text not null check (char_length(slot) <= 20),
  -- Who is in. Says that a seal exists, never what is under it.
  done uuid[] not null default '{}',
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  unique (couple_id, kind, day, slot)
);

create table if not exists public.duo_reveal_parts (
  reveal_id uuid not null references public.duo_reveals (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  photo text,
  body text check (char_length(body) <= 500),
  at timestamptz not null default now(),
  primary key (reveal_id, user_id)
);
create index if not exists duo_parts_photo on public.duo_reveal_parts (photo) where photo is not null;

create table if not exists public.duo_duels (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  starts date not null,
  metric text not null check (metric in ('steps', 'sleep', 'water')),
  stake text not null check (char_length(stake) between 1 and 80),
  asked_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  closed_at timestamptz,
  winner uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists duo_one_open_duel on public.duo_duels (couple_id) where closed_at is null;

create table if not exists public.duo_duel_days (
  duel_id uuid not null references public.duo_duels (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  day date not null,
  value integer not null check (value between 0 and 200000),
  primary key (duel_id, user_id, day)
);

create table if not exists public.duo_goals (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  unit text check (char_length(unit) <= 16),
  target integer not null check (target between 1 and 1000000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  gone_at timestamptz
);

create table if not exists public.duo_goal_adds (
  id uuid primary key,
  goal_id uuid not null references public.duo_goals (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  amount integer not null check (amount between -100000 and 100000 and amount <> 0),
  at timestamptz not null default now()
);

create table if not exists public.duo_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  day date not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.duo_games (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  kind text not null check (kind in ('four', 'dots', 'pairs', 'draw', 'meld', 'tug')),
  seed integer not null default floor(random() * 2147483647)::integer,
  -- Who moves first.
  first uuid references auth.users (id) on delete set null,
  moves integer not null default 0,
  over_at timestamptz,
  winner uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  moved_at timestamptz not null default now()
);
create unique index if not exists duo_one_open_game on public.duo_games (couple_id, kind) where over_at is null;

create table if not exists public.duo_moves (
  game_id uuid not null references public.duo_games (id) on delete cascade,
  n integer not null,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  move jsonb not null check (pg_column_size(move) <= 60000),
  at timestamptz not null default now(),
  primary key (game_id, n)
);

-- Words nobody else may see yet: the word being drawn, or one side of a meld round.
create table if not exists public.duo_seals (
  game_id uuid not null references public.duo_games (id) on delete cascade,
  round integer not null check (round between 0 and 200),
  user_id uuid not null references auth.users (id) on delete cascade,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 60),
  opened_at timestamptz,
  primary key (game_id, round, user_id)
);

create table if not exists duo.push_targets (
  endpoint text primary key check (char_length(endpoint) <= 1000),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  at timestamptz not null default now()
);
create index if not exists duo_push_user on duo.push_targets (user_id);

create table if not exists duo.pings (
  id uuid primary key default gen_random_uuid(),
  to_user uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  ref uuid,
  info jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists duo_pings_user on duo.pings (to_user, created_at desc);

-- ---------------------------------------------------------------- who am I
create or replace function duo.my_couple() returns uuid
language sql stable security definer set search_path = '' as $$
  select couple_id from public.duo_members where user_id = (select auth.uid())
$$;

create or replace function duo.need_couple() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare c uuid := duo.my_couple();
begin
  if c is null then raise exception 'not_paired' using errcode = 'P0001'; end if;
  return c;
end $$;

create or replace function duo.partner() returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.duo_members
  where couple_id = duo.my_couple() and user_id <> (select auth.uid())
$$;

-- Days are the phone's own; a day either side covers any time zone.
create or replace function duo.near_today(d date) returns boolean
language sql stable set search_path = '' as $$
  select d between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1
$$;

create or replace function duo.photo_ok(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p is null or exists (
    select 1 from storage.objects o
    where o.bucket_id = 'duo-photos' and o.name = p
      and p like duo.my_couple()::text || '/' || (select auth.uid())::text || '/%'
  )
$$;

-- May the caller see this photo? Their own always; the partner's once it's posted or opened.
create or replace function duo.photo_open(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p like duo.my_couple()::text || '/%' and (
    split_part(p, '/', 2) = (select auth.uid())::text
    or exists (select 1 from public.duo_posts x
               where x.photo = p and x.couple_id = duo.my_couple() and x.gone_at is null)
    or exists (select 1 from public.duo_reveal_parts a
               join public.duo_reveals r on r.id = a.reveal_id
               where a.photo = p and a.couple_id = duo.my_couple() and r.opened_at is not null)
  )
$$;

create or replace function duo.is_open(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select opened_at is not null from public.duo_reveals where id = r
$$;

-- ---------------------------------------------------------------- row access
do $$
declare t text;
begin
  foreach t in array array['duo_couples','duo_members','duo_posts','duo_reacts','duo_reveals','duo_reveal_parts',
    'duo_duels','duo_duel_days','duo_goals','duo_goal_adds','duo_days','duo_games','duo_moves','duo_seals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists "the two of you" on public.%I', t);
    if t = 'duo_couples' then
      execute 'create policy "the two of you" on public.duo_couples for select to authenticated using (id = (select duo.my_couple()))';
    elsif t = 'duo_reveal_parts' then
      execute 'create policy "the two of you" on public.duo_reveal_parts for select to authenticated
        using (couple_id = (select duo.my_couple()) and (user_id = (select auth.uid()) or duo.is_open(reveal_id)))';
    elsif t = 'duo_seals' then
      execute 'create policy "the two of you" on public.duo_seals for select to authenticated
        using (couple_id = (select duo.my_couple()) and (user_id = (select auth.uid()) or opened_at is not null))';
    else
      execute format('create policy "the two of you" on public.%I for select to authenticated
        using (couple_id = (select duo.my_couple()))', t);
    end if;
  end loop;
  foreach t in array array['invites','attempts','push_targets','pings'] loop
    execute format('alter table duo.%I enable row level security', t);
    execute format('revoke all on duo.%I from public, anon, authenticated', t);
    execute format('grant all on duo.%I to service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('duo-photos', 'duo-photos', false, 3145728, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "duo photos in" on storage.objects;
create policy "duo photos in" on storage.objects for insert to authenticated
  with check (bucket_id = 'duo-photos'
    and (storage.foldername(name))[1] = (select duo.my_couple())::text
    and (storage.foldername(name))[2] = (select auth.uid())::text);
drop policy if exists "duo photos out" on storage.objects;
create policy "duo photos out" on storage.objects for select to authenticated
  using (bucket_id = 'duo-photos' and duo.photo_open(name));
drop policy if exists "duo photos gone" on storage.objects;
create policy "duo photos gone" on storage.objects for delete to authenticated
  using (bucket_id = 'duo-photos'
    and (storage.foldername(name))[1] = (select duo.my_couple())::text
    and (storage.foldername(name))[2] = (select auth.uid())::text);

-- ---------------------------------------------------------------- live updates
-- The message says which table moved, never what is in it: the phone then reads the
-- row under the rules above.
create or replace function duo.tell() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
declare c text := case when tg_table_name = 'duo_couples' then r ->> 'id' else r ->> 'couple_id' end;
begin
  perform realtime.send(jsonb_build_object('t', tg_table_name), 'change', 'duo:' || c, true);
  return null;
exception when others then
  return null; -- a missed live update is caught by the next refresh; the write must not fail
end $$;

do $$
declare t text;
begin
  foreach t in array array['duo_couples','duo_members','duo_posts','duo_reacts','duo_reveals',
    'duo_duels','duo_duel_days','duo_goals','duo_goal_adds','duo_days','duo_games','duo_moves','duo_seals'] loop
    execute format('drop trigger if exists duo_tell on public.%I', t);
    execute format('create trigger duo_tell after insert or update or delete on public.%I
      for each row execute function duo.tell()', t);
  end loop;
end $$;
-- Opening the app stamps seen_at; that alone needs no broadcast storm.
drop trigger if exists duo_tell on public.duo_members;
create trigger duo_tell after insert or delete or update of name, role, share, seen_at on public.duo_members
  for each row execute function duo.tell();

drop policy if exists "duo channel in" on realtime.messages;
create policy "duo channel in" on realtime.messages for select to authenticated
  using ((select realtime.topic()) = 'duo:' || (select duo.my_couple())::text);
drop policy if exists "duo channel out" on realtime.messages;
create policy "duo channel out" on realtime.messages for insert to authenticated
  with check ((select realtime.topic()) = 'duo:' || (select duo.my_couple())::text);

-- ---------------------------------------------------------------- pushes
create or replace function duo.ping(p_kind text, p_ref uuid, p_info jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := duo.partner(); pid uuid; base text; secret text;
begin
  if who is null or not exists (select 1 from duo.push_targets where user_id = who) then return; end if;
  insert into duo.pings (to_user, kind, ref, info) values (who, p_kind, p_ref, p_info) returning id into pid;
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

-- ---------------------------------------------------------------- pairing
create or replace function duo.hash(p text) returns bytea
language sql immutable set search_path = '' as $$
  select sha256(convert_to('life-duo:' || upper(regexp_replace(p, '[^A-Za-z0-9]', '', 'g')), 'utf8'))
$$;

-- Used by the duo-phone function (service role) before it makes a phone account.
create or replace function duo.may_enter(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  delete from duo.attempts where at < now() - interval '1 day';
  if (select count(*) from duo.attempts where kind = 'phone') >= 12 then return 'busy'; end if;
  if p_code is not null then
    if (select count(*) from duo.attempts where kind = 'wrong' and at > now() - interval '1 hour') >= 20 then return 'busy'; end if;
    if not exists (select 1 from duo.invites where code_hash = duo.hash(p_code) and used_at is null and expires_at > now()) then
      insert into duo.attempts (kind) values ('wrong');
      return 'wrong';
    end if;
  end if;
  insert into duo.attempts (kind) values ('phone');
  return 'ok';
end $$;

create or replace function duo.start(p_name text, p_role text, p_lang text, p_wedding date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c uuid;
begin
  if me is null then raise exception 'signed_out'; end if;
  c := duo.my_couple();
  if c is not null then return c; end if;
  insert into public.duo_couples (wedding_on) values (p_wedding) returning id into c;
  insert into public.duo_members (user_id, couple_id, seat, name, role, lang) values (me, c, 0, trim(p_name), p_role, p_lang);
  return c;
end $$;

-- A code for the empty seat, or for my own seat on a new phone.
create or replace function duo.code(p_for text) returns text
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint; code text := ''; b bytea; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; i int;
begin
  select seat into s from public.duo_members where user_id = auth.uid();
  if p_for = 'partner' then
    s := 1 - s;
  elsif p_for <> 'me' then
    raise exception 'bad_input';
  end if;
  -- 31 letters and digits that don't look alike; bytes past 247 are dropped so each is equally likely.
  while char_length(code) < 8 loop
    b := extensions.gen_random_bytes(16);
    for i in 0..15 loop
      if get_byte(b, i) < 248 and char_length(code) < 8 then
        code := code || substr(abc, (get_byte(b, i) % 31) + 1, 1);
      end if;
    end loop;
  end loop;
  delete from duo.invites where couple_id = c and seat = s and used_at is null;
  insert into duo.invites (code_hash, couple_id, seat, created_by, expires_at)
    values (duo.hash(code), c, s, auth.uid(), now() + interval '1 day');
  return substr(code, 1, 4) || '-' || substr(code, 5, 4);
end $$;

create or replace function duo.join(p_code text, p_name text, p_role text, p_lang text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); inv duo.invites; old public.duo_members;
begin
  if me is null then raise exception 'signed_out'; end if;
  if duo.my_couple() is not null then raise exception 'already_paired'; end if;
  update duo.invites set used_at = now()
    where code_hash = duo.hash(p_code) and used_at is null and expires_at > now() returning * into inv;
  if inv.couple_id is null then raise exception 'wrong_code'; end if;
  select * into old from public.duo_members where couple_id = inv.couple_id and seat = inv.seat;
  if old.user_id is not null then
    -- Same person, new phone: everything of theirs moves to the new account.
    delete from public.duo_members where user_id = old.user_id;
    insert into public.duo_members (user_id, couple_id, seat, name, role, lang, share)
      values (me, inv.couple_id, inv.seat, old.name, old.role, p_lang, old.share);
    perform duo.move_all(old.user_id, me);
  else
    insert into public.duo_members (user_id, couple_id, seat, name, role, lang)
      values (me, inv.couple_id, inv.seat, trim(p_name), p_role, p_lang);
  end if;
  perform duo.ping('joined', null);
  return inv.couple_id;
end $$;

create or replace function duo.move_all(p_old uuid, p_new uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.duo_posts set author = p_new where author = p_old;
  update public.duo_reacts set user_id = p_new where user_id = p_old;
  update public.duo_reveals set done = array_replace(done, p_old, p_new) where p_old = any (done);
  update public.duo_reveal_parts set user_id = p_new where user_id = p_old;
  update public.duo_duels set asked_by = p_new where asked_by = p_old;
  update public.duo_duels set winner = p_new where winner = p_old;
  update public.duo_duel_days set user_id = p_new where user_id = p_old;
  update public.duo_goals set created_by = p_new where created_by = p_old;
  update public.duo_goal_adds set user_id = p_new where user_id = p_old;
  update public.duo_days set user_id = p_new where user_id = p_old;
  update public.duo_games set first = p_new where first = p_old;
  update public.duo_games set winner = p_new where winner = p_old;
  update public.duo_moves set user_id = p_new where user_id = p_old;
  update public.duo_seals set user_id = p_new where user_id = p_old;
  delete from duo.push_targets where user_id = p_old;
end $$;

create or replace function duo.leave() returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  delete from public.duo_members where user_id = auth.uid();
  delete from duo.push_targets where user_id = auth.uid();
  -- What I shared goes with me; the chat stays with the one who stays.
  delete from public.duo_days where user_id = auth.uid();
  delete from public.duo_reveal_parts a using public.duo_reveals r
    where a.reveal_id = r.id and a.user_id = auth.uid() and r.opened_at is null;
  if not exists (select 1 from public.duo_members where couple_id = c) then
    delete from public.duo_couples where id = c;
  end if;
end $$;

create or replace function duo.me_set(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); k text; s jsonb;
begin
  if p ? 'wedding_on' then
    update public.duo_couples set wedding_on = (p ->> 'wedding_on')::date where id = c;
  end if;
  update public.duo_members set
    name = coalesce(nullif(trim(p ->> 'name'), ''), name),
    role = coalesce(p ->> 'role', role),
    lang = coalesce(p ->> 'lang', lang)
  where user_id = auth.uid();
  if p ? 'share' then
    select coalesce(jsonb_object_agg(e.key, true), '{}'::jsonb) into s
      from jsonb_each(p -> 'share') e
      where e.value = 'true'::jsonb and e.key in ('steps','sleep','water','workout','mood','weight','habits');
    update public.duo_members set share = s where user_id = auth.uid();
    -- Turning something off takes back the days already shared.
    update public.duo_days d set data = coalesce(
      (select jsonb_object_agg(e.key, e.value) from jsonb_each(d.data) e where s ? e.key), '{}'::jsonb)
      where d.user_id = auth.uid();
  end if;
end $$;

create or replace function duo.seen() returns void
language sql security definer set search_path = '' as $$
  update public.duo_members set seen_at = now() where user_id = (select auth.uid())
$$;

-- ---------------------------------------------------------------- chat
create or replace function duo.send(p_id uuid, p_kind text, p_body text, p_photo text, p_meta jsonb, p_reply uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  if p_kind not in ('text','photo','sticker','todo','workout') then raise exception 'bad_input'; end if;
  if (p_kind = 'photo') <> (p_photo is not null) or not duo.photo_ok(p_photo) then raise exception 'bad_photo'; end if;
  if p_kind = 'text' and coalesce(trim(p_body), '') = '' then raise exception 'bad_input'; end if;
  if p_reply is not null and not exists (select 1 from public.duo_posts where id = p_reply and couple_id = c) then
    p_reply := null;
  end if;
  insert into public.duo_posts (id, couple_id, author, kind, body, photo, meta, reply_to)
    values (p_id, c, auth.uid(), p_kind, nullif(trim(p_body), ''), p_photo, coalesce(p_meta, '{}'::jsonb), p_reply)
    on conflict (id) do nothing; -- a retry after a lost answer is not a second message
  if found then perform duo.ping(p_kind, p_id, case when p_kind = 'sticker' then jsonb_build_object('face', p_meta->>'face') else '{}'::jsonb end); end if;
end $$;

create or replace function duo.unsend(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.duo_posts set gone_at = now(), body = null, photo = null, meta = '{}'::jsonb
  where id = p_id and author = (select auth.uid()) and kind in ('text','photo','sticker','todo','workout')
$$;

create or replace function duo.react(p_post uuid, p_face text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); a uuid;
begin
  select author into a from public.duo_posts where id = p_post and couple_id = c and gone_at is null;
  if not found then raise exception 'gone'; end if;
  if p_face is null then
    delete from public.duo_reacts where post_id = p_post and user_id = auth.uid();
    return;
  end if;
  insert into public.duo_reacts (post_id, user_id, couple_id, face) values (p_post, auth.uid(), c, p_face)
    on conflict (post_id, user_id) do update set face = excluded.face, at = now();
  if a is distinct from auth.uid() then perform duo.ping('react', p_post, jsonb_build_object('face', p_face)); end if;
end $$;

-- ---------------------------------------------------------------- blind reveals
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
  if r.opened_at is not null then return r; end if;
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

-- ---------------------------------------------------------------- shared days and duels
create or replace function duo.day_put(p_day date, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s jsonb; d public.duo_duels; v numeric;
begin
  if p_day > (now() at time zone 'utc')::date + 1 or p_day < (now() at time zone 'utc')::date - 14 then raise exception 'bad_day'; end if;
  select share into s from public.duo_members where user_id = auth.uid();
  insert into public.duo_days (user_id, couple_id, day, data)
    select auth.uid(), c, p_day, coalesce(jsonb_object_agg(e.key, e.value) filter (
      where s ? e.key and jsonb_typeof(e.value) in ('number','boolean')), '{}'::jsonb)
    from jsonb_each(p_data) e
    on conflict (user_id, day) do update set data = excluded.data, updated_at = now()
    where public.duo_days.data is distinct from excluded.data;
  -- Saying yes to a duel shares that one number for that week, and nothing else.
  select * into d from public.duo_duels
    where couple_id = c and accepted_at is not null and closed_at is null and p_day between starts and starts + 6;
  if d.id is not null and jsonb_typeof(p_data -> d.metric) = 'number' then
    v := (p_data ->> d.metric)::numeric;
    insert into public.duo_duel_days (duel_id, user_id, couple_id, day, value)
      values (d.id, auth.uid(), c, p_day, least(greatest(round(v), 0), 200000)::integer)
      on conflict (duel_id, user_id, day) do update set value = excluded.value
      where public.duo_duel_days.value <> excluded.value;
  end if;
end $$;

create or replace function duo.duel_ask(p_metric text, p_stake text, p_starts date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); d uuid;
begin
  if p_starts < (now() at time zone 'utc')::date - 7 or p_starts > (now() at time zone 'utc')::date + 7 then raise exception 'bad_day'; end if;
  -- An offer nobody answered makes way for a new one; a running duel doesn't.
  delete from public.duo_duels where couple_id = c and accepted_at is null and closed_at is null;
  if exists (select 1 from public.duo_duels where couple_id = c and closed_at is null) then raise exception 'duel_running'; end if;
  insert into public.duo_duels (couple_id, starts, metric, stake, asked_by)
    values (c, p_starts, p_metric, trim(p_stake), auth.uid()) returning id into d;
  perform duo.ping('duel_ask', d, jsonb_build_object('metric', p_metric));
  return d;
end $$;

create or replace function duo.duel_answer(p_id uuid, p_yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  if not p_yes then
    delete from public.duo_duels where id = p_id and couple_id = c and accepted_at is null;
    return;
  end if;
  update public.duo_duels set accepted_at = now()
    where id = p_id and couple_id = c and accepted_at is null and asked_by is distinct from auth.uid();
  if found then
    insert into public.duo_posts (id, couple_id, author, kind, meta)
      values (gen_random_uuid(), c, auth.uid(), 'duel', jsonb_build_object('duel', p_id, 'state', 'on'));
    perform duo.ping('duel_on', p_id);
  end if;
end $$;

-- Either phone may ask for the result once the seven days are over, with a day's grace for late steps.
create or replace function duo.duel_close(p_id uuid) returns public.duo_duels
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); d public.duo_duels; mine bigint; theirs bigint; w uuid;
begin
  select * into d from public.duo_duels where id = p_id and couple_id = c for update;
  if d.id is null then raise exception 'gone'; end if;
  if d.closed_at is not null or d.accepted_at is null or (now() at time zone 'utc')::date < d.starts + 8 then return d; end if;
  select coalesce(sum(value) filter (where user_id = auth.uid()), 0),
         coalesce(sum(value) filter (where user_id <> auth.uid()), 0)
    into mine, theirs from public.duo_duel_days where duel_id = d.id;
  w := case when mine > theirs then auth.uid() when theirs > mine then duo.partner() end;
  update public.duo_duels set closed_at = now(), winner = w where id = d.id returning * into d;
  insert into public.duo_posts (id, couple_id, author, kind, meta)
    values (gen_random_uuid(), c, w, 'duel', jsonb_build_object('duel', d.id, 'state', 'over'));
  perform duo.ping('duel_over', d.id);
  return d;
end $$;

-- ---------------------------------------------------------------- goals
create or replace function duo.goal_new(p_title text, p_target integer, p_unit text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); g uuid;
begin
  if (select count(*) from public.duo_goals where couple_id = c and done_at is null and gone_at is null) >= 12 then raise exception 'too_many'; end if;
  insert into public.duo_goals (couple_id, title, target, unit, created_by)
    values (c, trim(p_title), p_target, nullif(trim(p_unit), ''), auth.uid()) returning id into g;
  perform duo.ping('goal_new', g);
  return g;
end $$;

create or replace function duo.goal_add(p_id uuid, p_goal uuid, p_amount integer) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); g public.duo_goals; total bigint;
begin
  select * into g from public.duo_goals where id = p_goal and couple_id = c and gone_at is null for update;
  if g.id is null then raise exception 'gone'; end if;
  insert into public.duo_goal_adds (id, goal_id, user_id, couple_id, amount) values (p_id, g.id, auth.uid(), c, p_amount)
    on conflict (id) do nothing;
  if not found then return; end if;
  select sum(amount) into total from public.duo_goal_adds where goal_id = g.id;
  if total >= g.target and g.done_at is null then
    update public.duo_goals set done_at = now() where id = g.id;
    insert into public.duo_posts (id, couple_id, author, kind, meta)
      values (gen_random_uuid(), c, auth.uid(), 'goal', jsonb_build_object('goal', g.id));
    perform duo.ping('goal_done', g.id);
  elsif total < g.target and g.done_at is not null then
    update public.duo_goals set done_at = null where id = g.id;
  end if;
end $$;

create or replace function duo.goal_drop(p_goal uuid) returns void
language sql security definer set search_path = '' as $$
  update public.duo_goals set gone_at = now() where id = p_goal and couple_id = duo.my_couple()
$$;

-- ---------------------------------------------------------------- games
-- A game is its seed plus an ordered list of moves. Both phones replay the list with the
-- same rules, so a move the rules don't allow is ignored by both.
create or replace function duo.game_new(p_kind text) returns public.duo_games
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); g public.duo_games; last public.duo_games; f uuid;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  select * into g from public.duo_games where couple_id = c and kind = p_kind and over_at is null;
  if g.id is not null then return g; end if;
  -- The other one starts next time.
  select * into last from public.duo_games where couple_id = c and kind = p_kind order by created_at desc limit 1;
  f := case when last.first = auth.uid() then duo.partner() else auth.uid() end;
  insert into public.duo_games (couple_id, kind, first) values (c, p_kind, f)
    on conflict (couple_id, kind) where over_at is null do nothing returning * into g;
  if g.id is null then
    select * into g from public.duo_games where couple_id = c and kind = p_kind and over_at is null;
  else
    perform duo.ping('game_new', g.id, jsonb_build_object('game', p_kind));
  end if;
  return g;
end $$;

-- p_n is the number of moves the phone has seen. If the other one was quicker, nothing is
-- written and the answer is false: the phone reads the new move and tries again.
create or replace function duo.game_move(p_game uuid, p_n integer, p_move jsonb, p_quiet boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); g public.duo_games;
begin
  select * into g from public.duo_games where id = p_game and couple_id = c for update;
  if g.id is null then raise exception 'gone'; end if;
  if g.over_at is not null or g.moves <> p_n or g.moves >= 2000 then return false; end if;
  if p_move ? 'sys' then raise exception 'bad_input'; end if; -- only the server writes those
  insert into public.duo_moves (game_id, n, couple_id, user_id, move) values (g.id, p_n, c, auth.uid(), p_move);
  update public.duo_games set moves = moves + 1, moved_at = now() where id = g.id;
  if not p_quiet then perform duo.ping('game_move', g.id, jsonb_build_object('game', g.kind)); end if;
  return true;
end $$;

create or replace function duo.game_over(p_game uuid, p_winner uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); g public.duo_games;
begin
  if p_winner is not null and not exists (select 1 from public.duo_members where user_id = p_winner and couple_id = c) then
    raise exception 'bad_input';
  end if;
  update public.duo_games set over_at = now(), winner = p_winner
    where id = p_game and couple_id = c and over_at is null returning * into g;
  if g.id is null then return; end if;
  update public.duo_seals set opened_at = now() where game_id = g.id and opened_at is null;
  insert into public.duo_posts (id, couple_id, author, kind, meta)
    values (gen_random_uuid(), c, p_winner, 'game', jsonb_build_object('game', g.id, 'kind', g.kind));
  perform duo.ping('game_over', g.id, jsonb_build_object('game', g.kind, 'you', p_winner is not distinct from duo.partner()));
end $$;

-- Letters only, one spelling for the look-alikes, so أحمد and احمد are the same word.
create or replace function duo.plain(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(translate(regexp_replace(lower(trim(p)), '[ً-ْـ]', '', 'g'), 'أإآىةؤئ', 'ااايهوي'), '[^[:alnum:]]', '', 'g')
$$;

-- meld: both words of a round open together. draw: the word stays shut until it's guessed.
create or replace function duo.seal(p_game uuid, p_round integer, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); g public.duo_games; a text; b text; me uuid := auth.uid();
begin
  select * into g from public.duo_games where id = p_game and couple_id = c and over_at is null for update;
  if g.id is null or g.kind not in ('meld', 'draw') then raise exception 'gone'; end if;
  if p_round > 0 and exists (select 1 from generate_series(0, p_round - 1) r
      where not exists (select 1 from public.duo_seals s where s.game_id = g.id and s.round = r and s.opened_at is not null)) then
    raise exception 'bad_input'; -- rounds open in order
  end if;
  if g.kind = 'draw' and exists (select 1 from public.duo_seals where game_id = g.id and round = p_round and user_id <> me) then
    raise exception 'bad_input'; -- one drawer a round
  end if;
  insert into public.duo_seals (game_id, round, user_id, couple_id, body) values (g.id, p_round, me, c, trim(p_body))
    on conflict (game_id, round, user_id) do nothing;
  if not found then return; end if;
  if g.kind = 'draw' then return; end if;
  if (select count(*) from public.duo_seals where game_id = g.id and round = p_round) = 2 then
    update public.duo_seals set opened_at = now() where game_id = g.id and round = p_round;
    select body into a from public.duo_seals where game_id = g.id and round = p_round and user_id = me;
    select body into b from public.duo_seals where game_id = g.id and round = p_round and user_id <> me;
    insert into public.duo_moves (game_id, n, couple_id, user_id, move)
      values (g.id, g.moves, c, null, jsonb_build_object('sys', 'open', 'round', p_round, 'same', duo.plain(a) = duo.plain(b)));
    update public.duo_games set moves = moves + 1, moved_at = now() where id = g.id;
    if duo.plain(a) = duo.plain(b) then perform duo.game_over(g.id, null);
    else perform duo.ping('game_move', g.id, jsonb_build_object('game', g.kind)); end if;
  else
    perform duo.ping('game_move', g.id, jsonb_build_object('game', g.kind));
  end if;
end $$;

-- The server compares, so the guesser's phone never holds the word.
create or replace function duo.guess(p_game uuid, p_round integer, p_body text, p_give_up boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); g public.duo_games; s public.duo_seals; ok boolean;
begin
  select * into g from public.duo_games where id = p_game and couple_id = c and kind = 'draw' and over_at is null for update;
  if g.id is null then raise exception 'gone'; end if;
  select * into s from public.duo_seals where game_id = g.id and round = p_round and user_id <> auth.uid();
  if s.body is null then raise exception 'bad_input'; end if;
  if s.opened_at is not null then return false; end if;
  -- A drawn word is kept as english|arabic, and either one is right.
  ok := not p_give_up and duo.plain(p_body) <> ''
    and exists (select 1 from unnest(string_to_array(s.body, '|')) x where duo.plain(x) = duo.plain(p_body));
  if ok or p_give_up then
    update public.duo_seals set opened_at = now() where game_id = g.id and round = p_round;
  end if;
  insert into public.duo_moves (game_id, n, couple_id, user_id, move)
    values (g.id, g.moves, c, auth.uid(), jsonb_build_object('sys', 'guess', 'round', p_round, 'text', left(coalesce(p_body, ''), 40), 'ok', ok, 'up', p_give_up));
  update public.duo_games set moves = moves + 1, moved_at = now() where id = g.id;
  if ok or p_give_up then perform duo.ping('game_move', g.id, jsonb_build_object('game', g.kind)); end if;
  return ok;
end $$;

-- ---------------------------------------------------------------- this phone's push address
create or replace function duo.push_set(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform duo.need_couple();
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/' then
    raise exception 'bad_input';
  end if;
  insert into duo.push_targets (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, at = now();
  delete from duo.push_targets where user_id = auth.uid()
    and endpoint not in (select endpoint from duo.push_targets where user_id = auth.uid() order by at desc limit 4);
end $$;

create or replace function duo.push_off(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from duo.push_targets where endpoint = p_endpoint and user_id = (select auth.uid())
$$;

-- What the push function needs to send one ping, once. Service role only.
create or replace function duo.ping_take(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p duo.pings;
begin
  update duo.pings set sent_at = now() where id = p_id and sent_at is null returning * into p;
  if p.id is null then return null; end if;
  delete from duo.pings where created_at < now() - interval '3 days';
  return jsonb_build_object(
    'kind', p.kind, 'ref', p.ref, 'info', p.info, 'at', p.created_at,
    'lang', (select lang from public.duo_members where user_id = p.to_user),
    'from', (select m.name from public.duo_members m join public.duo_members t on t.couple_id = m.couple_id
             where t.user_id = p.to_user and m.user_id <> p.to_user),
    'role', (select m.role from public.duo_members m join public.duo_members t on t.couple_id = m.couple_id
             where t.user_id = p.to_user and m.user_id <> p.to_user),
    'body', (select left(body, 160) from public.duo_posts where id = p.ref and p.kind in ('text','photo','todo','workout')),
    'photo', case when p.kind = 'photo' then (select photo from public.duo_posts where id = p.ref)
                  when p.kind = 'opened' then (select a.photo from public.duo_reveal_parts a join public.duo_reveals r on r.id = a.reveal_id
                    where r.id = p.ref and r.opened_at is not null and a.user_id <> p.to_user) end,
    'targets', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]'::jsonb)
                from duo.push_targets where user_id = p.to_user));
end $$;

create or replace function duo.push_dead(p_endpoint text) returns void
language sql security definer set search_path = '' as $$ delete from duo.push_targets where endpoint = p_endpoint $$;

-- ---------------------------------------------------------------- the public doors
-- Thin wrappers, because the API only reaches the public schema. They run as the caller.
create or replace function public.duo_start(p_name text, p_role text, p_lang text, p_wedding date) returns uuid language sql security invoker set search_path = '' as $$ select duo.start(p_name, p_role, p_lang, p_wedding) $$;
create or replace function public.duo_code(p_for text) returns text language sql security invoker set search_path = '' as $$ select duo.code(p_for) $$;
create or replace function public.duo_join(p_code text, p_name text, p_role text, p_lang text) returns uuid language sql security invoker set search_path = '' as $$ select duo.join(p_code, p_name, p_role, p_lang) $$;
create or replace function public.duo_leave() returns void language sql security invoker set search_path = '' as $$ select duo.leave() $$;
create or replace function public.duo_me_set(p jsonb) returns void language sql security invoker set search_path = '' as $$ select duo.me_set(p) $$;
create or replace function public.duo_seen() returns void language sql security invoker set search_path = '' as $$ select duo.seen() $$;
create or replace function public.duo_send(p_id uuid, p_kind text, p_body text default null, p_photo text default null, p_meta jsonb default '{}'::jsonb, p_reply uuid default null) returns void language sql security invoker set search_path = '' as $$ select duo.send(p_id, p_kind, p_body, p_photo, p_meta, p_reply) $$;
create or replace function public.duo_unsend(p_id uuid) returns void language sql security invoker set search_path = '' as $$ select duo.unsend(p_id) $$;
create or replace function public.duo_react(p_post uuid, p_face text default null) returns void language sql security invoker set search_path = '' as $$ select duo.react(p_post, p_face) $$;
create or replace function public.duo_reveal_put(p_kind text, p_day date, p_slot text, p_photo text default null, p_body text default null) returns public.duo_reveals language sql security invoker set search_path = '' as $$ select duo.reveal_put(p_kind, p_day, p_slot, p_photo, p_body) $$;
create or replace function public.duo_day_put(p_day date, p_data jsonb) returns void language sql security invoker set search_path = '' as $$ select duo.day_put(p_day, p_data) $$;
create or replace function public.duo_duel_ask(p_metric text, p_stake text, p_starts date) returns uuid language sql security invoker set search_path = '' as $$ select duo.duel_ask(p_metric, p_stake, p_starts) $$;
create or replace function public.duo_duel_answer(p_id uuid, p_yes boolean) returns void language sql security invoker set search_path = '' as $$ select duo.duel_answer(p_id, p_yes) $$;
create or replace function public.duo_duel_close(p_id uuid) returns public.duo_duels language sql security invoker set search_path = '' as $$ select duo.duel_close(p_id) $$;
create or replace function public.duo_goal_new(p_title text, p_target integer, p_unit text default null) returns uuid language sql security invoker set search_path = '' as $$ select duo.goal_new(p_title, p_target, p_unit) $$;
create or replace function public.duo_goal_add(p_id uuid, p_goal uuid, p_amount integer) returns void language sql security invoker set search_path = '' as $$ select duo.goal_add(p_id, p_goal, p_amount) $$;
create or replace function public.duo_goal_drop(p_goal uuid) returns void language sql security invoker set search_path = '' as $$ select duo.goal_drop(p_goal) $$;
create or replace function public.duo_game_new(p_kind text) returns public.duo_games language sql security invoker set search_path = '' as $$ select duo.game_new(p_kind) $$;
create or replace function public.duo_game_move(p_game uuid, p_n integer, p_move jsonb, p_quiet boolean default false) returns boolean language sql security invoker set search_path = '' as $$ select duo.game_move(p_game, p_n, p_move, p_quiet) $$;
create or replace function public.duo_game_over(p_game uuid, p_winner uuid default null) returns void language sql security invoker set search_path = '' as $$ select duo.game_over(p_game, p_winner) $$;
create or replace function public.duo_seal(p_game uuid, p_round integer, p_body text) returns void language sql security invoker set search_path = '' as $$ select duo.seal(p_game, p_round, p_body) $$;
create or replace function public.duo_guess(p_game uuid, p_round integer, p_body text default null, p_give_up boolean default false) returns boolean language sql security invoker set search_path = '' as $$ select duo.guess(p_game, p_round, p_body, p_give_up) $$;
create or replace function public.duo_push_set(p_endpoint text, p_p256dh text, p_auth text) returns void language sql security invoker set search_path = '' as $$ select duo.push_set(p_endpoint, p_p256dh, p_auth) $$;
create or replace function public.duo_push_off(p_endpoint text) returns void language sql security invoker set search_path = '' as $$ select duo.push_off(p_endpoint) $$;
-- Service role only:
create or replace function public.duo_may_enter(p_code text default null) returns text language sql security invoker set search_path = '' as $$ select duo.may_enter(p_code) $$;
create or replace function public.duo_ping_take(p_id uuid) returns jsonb language sql security invoker set search_path = '' as $$ select duo.ping_take(p_id) $$;
create or replace function public.duo_push_dead(p_endpoint text) returns void language sql security invoker set search_path = '' as $$ select duo.push_dead(p_endpoint) $$;

do $$
declare f record; server_only text[] := array['may_enter','ping_take','push_dead'];
  inner_only text[] := array['ping','move_all','tell','photo_ok','need_couple','partner','hash','plain','near_today'];
begin
  for f in select p.oid::regprocedure sig, n.nspname ns, p.proname nm from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'duo' or (n.nspname = 'public' and p.proname like 'duo\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if replace(f.nm, 'duo_', '') <> all (server_only) and not (f.ns = 'duo' and f.nm = any (inner_only)) then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
