-- The games know the two of them: Pairs with photos they picked, and stories told about them.
--
--  1. duo_cards: the photos the two picked for Pairs, one set for both. A card is either a photo that is already
--     in their chat (the card has the id of that message and opens nothing by itself: once the message is
--     unsent, the card is gone too), or one picked from a phone for the game alone. That file lies in the same
--     private bucket as every other photo, only the two can open it, and it is tidied away once it is no card.
--     Which cards a game was dealt goes out with its first move, so a phone on an older Life, which doesn't
--     look at that, plays the same game with the ordinary drawings.
--  2. duo_quizzes.about: a story about the two. It keeps which story it is and the few things it mentions (their
--     names, the wedding date, where the trip goes) as they were when it began, so both phones read the same one.
--     duo_lines() never hands these out, so an older Life doesn't meet a story it can't tell.
--
-- Only adds: no row that is there now is touched. Safe to run twice.
-- It must be in place before the site that uses it goes live; Life also runs without it.
-- To go back: put duo.photo_open and duo.photos_lost back from 20261224000020_duo_onward.sql, duo.lines and
-- duo.lines_new from 20261225000020_duo_lines.sql. The table and the column can stay, nothing else reads them.

-- ---------------------------------------------------------------- the photos for Pairs
create table if not exists public.duo_cards (
  id uuid primary key, -- of the message in the chat, or one of its own
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  seat smallint not null check (seat in (0, 1)), -- who picked it
  photo text, -- null: it is the photo of that message
  at timestamptz not null default now(),
  gone_at timestamptz
);
create index if not exists duo_cards_couple on public.duo_cards (couple_id);
create index if not exists duo_cards_photo on public.duo_cards (photo) where photo is not null;
alter table public.duo_cards enable row level security;
revoke all on public.duo_cards from public, anon, authenticated;
grant all on public.duo_cards to service_role;
create or replace trigger duo_tell after insert or update on public.duo_cards for each row execute function duo.tell();

create or replace function duo.cards() returns table (id uuid, seat smallint, photo text, chat boolean, at timestamptz)
language sql stable security definer set search_path = '' as $$
  select x.id, x.seat, coalesce(x.photo, p.photo), x.photo is null, x.at
  from public.duo_members m join public.duo_cards x on x.couple_id = m.couple_id
  left join public.duo_posts p on p.id = x.id and p.couple_id = x.couple_id and p.gone_at is null
  where m.user_id = (select auth.uid()) and x.gone_at is null and coalesce(x.photo, p.photo) is not null
  order by x.at desc, x.id limit 100
$$;

-- Makes a photo a card, or takes it out again. Either of the two may do either. p_photo only for one from the phone.
create or replace function duo.card_put(p_id uuid, p_on boolean, p_photo text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); was public.duo_cards;
begin
  if p_id is null or p_on is null then raise exception 'bad_input'; end if;
  perform 1 from public.duo_couples where id = c for update; -- one change at a time, so the limit holds
  select * into was from public.duo_cards where id = p_id;
  if was.id is not null and was.couple_id <> c then raise exception 'bad_input'; end if;
  if not p_on then
    update public.duo_cards set gone_at = now() where id = p_id and gone_at is null;
    return;
  end if;
  if was.id is not null and was.gone_at is null then return; end if; -- a retry after a lost answer
  if (select count(*) from duo.cards()) >= 60 then raise exception 'too_many'; end if;
  if was.id is not null then
    update public.duo_cards set gone_at = null, seat = s, at = now() where id = p_id;
    return;
  end if;
  if p_photo is null then
    if not exists (select 1 from public.duo_posts where id = p_id and couple_id = c and kind = 'photo' and gone_at is null) then raise exception 'gone'; end if;
  elsif not duo.photo_ok(p_photo) or p_photo ~ '\.(webm|m4a|ogg)$' then raise exception 'bad_photo';
  end if;
  insert into public.duo_cards (id, couple_id, seat, photo) values (p_id, c, s, p_photo);
end $$;

-- As before, and a photo picked for the game is open to both while it is a card.
create or replace function duo.photo_open(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p like duo.my_couple()::text || '/%' and (
    split_part(p, '/', 2) = (select auth.uid())::text
    or exists (select 1 from public.duo_posts x
               where x.photo = p and x.couple_id = duo.my_couple() and x.gone_at is null)
    or exists (select 1 from public.duo_cards k
               where k.photo = p and k.couple_id = duo.my_couple() and k.gone_at is null)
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
    -- Taken out by a slip of the finger, it can be put back for a day.
    and not exists (select 1 from public.duo_cards k where k.photo = o.name and (k.gone_at is null or k.gone_at > now() - interval '1 day'))
    and not exists (select 1 from public.duo_votes v where v.couple_id::text = split_part(o.name, '/', 1) and v.options @> jsonb_build_array(jsonb_build_object('p', o.name)))
    and (o.created_at < now() - interval '1 day'
      or not exists (select 1 from public.duo_couples c where c.id::text = split_part(o.name, '/', 1)))
  limit 500
$$;

-- ---------------------------------------------------------------- stories about the two
-- {"s": which story, "v": {what it mentions}}. The words of the story are in the app.
alter table public.duo_quizzes add column if not exists about jsonb check (jsonb_typeof(about) = 'object' and char_length(about::text) < 900);

-- The same as before, without the ones about the two.
create or replace function duo.lines() returns table (id uuid, n integer, by smallint, created_at timestamptz, mine jsonb, theirs jsonb, theirs_in boolean, put_at timestamptz, done_at timestamptz, my_marks text, their_marks text)
language sql stable security definer set search_path = '' as $$
  select q.id, -1 - q.n, q.by, q.created_at, (case m.seat when 0 then q.a0 else q.a1 end)::jsonb,
    case when q.done_at is not null then (case m.seat when 0 then q.a1 else q.a0 end)::jsonb end,
    case m.seat when 0 then q.a1 else q.a0 end is not null, q.put_at, q.done_at,
    case m.seat when 0 then q.m0 else q.m1 end, case m.seat when 0 then q.m1 else q.m0 end
  from public.duo_members m join public.duo_quizzes q on q.couple_id = m.couple_id
  where m.user_id = (select auth.uid()) and q.kind = 'lines' and q.about is null order by q.n limit 60
$$;
create or replace function duo.lines_new() returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); q uuid;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  perform 1 from public.duo_couples where id = c for update;
  select id into q from public.duo_quizzes where couple_id = c and kind = 'lines' and about is null and done_at is null;
  if q is not null then return q; end if;
  insert into public.duo_quizzes (couple_id, kind, n, by)
    values (c, 'lines', coalesce((select min(n) - 1 from public.duo_quizzes where couple_id = c and kind = 'lines' and about is null), -1), duo.seat()) returning id into q;
  return q;
end $$;

-- Every story, the ones about the two among them.
create or replace function duo.stories() returns table (id uuid, n integer, by smallint, created_at timestamptz, mine jsonb, theirs jsonb, theirs_in boolean, put_at timestamptz, done_at timestamptz, my_marks text, their_marks text, about jsonb)
language sql stable security definer set search_path = '' as $$
  select q.id, -1 - q.n, q.by, q.created_at, (case m.seat when 0 then q.a0 else q.a1 end)::jsonb,
    case when q.done_at is not null then (case m.seat when 0 then q.a1 else q.a0 end)::jsonb end,
    case m.seat when 0 then q.a1 else q.a0 end is not null, q.put_at, q.done_at,
    case m.seat when 0 then q.m0 else q.m1 end, case m.seat when 0 then q.m1 else q.m0 end, q.about
  from public.duo_members m join public.duo_quizzes q on q.couple_id = m.couple_id
  where m.user_id = (select auth.uid()) and q.kind = 'lines' order by q.created_at desc, q.n limit 90
$$;
-- They count down from a million, so they never take a number from the other stories.
create or replace function duo.story_new(p_about jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); q uuid;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  if jsonb_typeof(p_about) is distinct from 'object' or coalesce(p_about ->> 's', '') !~ '^[a-z0-9]{1,16}$'
    or jsonb_typeof(p_about -> 'v') is distinct from 'object' or char_length(p_about::text) >= 900 then raise exception 'bad_input'; end if;
  perform 1 from public.duo_couples where id = c for update;
  select id into q from public.duo_quizzes where couple_id = c and kind = 'lines' and about is not null and done_at is null;
  if q is not null then return q; end if;
  insert into public.duo_quizzes (couple_id, kind, n, by, about)
    values (c, 'lines', coalesce((select min(n) - 1 from public.duo_quizzes where couple_id = c and about is not null), -1000001), duo.seat(), p_about) returning id into q;
  return q;
end $$;

-- ---------------------------------------------------------------- the public doors
create or replace function public.duo_cards() returns table (id uuid, seat smallint, photo text, chat boolean, at timestamptz) language sql stable security invoker set search_path = '' as $$ select * from duo.cards() $$;
create or replace function public.duo_card_put(p_id uuid, p_on boolean, p_photo text default null) returns void language sql security invoker set search_path = '' as $$ select duo.card_put(p_id, p_on, p_photo) $$;
create or replace function public.duo_stories() returns table (id uuid, n integer, by smallint, created_at timestamptz, mine jsonb, theirs jsonb, theirs_in boolean, put_at timestamptz, done_at timestamptz, my_marks text, their_marks text, about jsonb) language sql stable security invoker set search_path = '' as $$ select * from duo.stories() $$;
create or replace function public.duo_story_new(p_about jsonb) returns uuid language sql security invoker set search_path = '' as $$ select duo.story_new(p_about) $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'duo' and p.proname in ('cards', 'card_put', 'stories', 'story_new'))
              or (n.nspname = 'public' and p.proname in ('duo_cards', 'duo_card_put', 'duo_stories', 'duo_story_new')) loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
notify pgrst, 'reload schema';
