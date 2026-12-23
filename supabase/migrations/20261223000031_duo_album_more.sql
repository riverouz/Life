-- The album for two, second part: a line from each under a day, hearts, chat photos once both
-- agree, and flowers that show what the day held.
-- Who wrote what is kept by seat, so moving to a new phone changes nothing here.
-- Additive: phones that don't know about it carry on as before. To go back:
--   drop table public.duo_marks, public.duo_album, public.duo_album_out;
--   drop function public.duo_line(date, text), public.duo_heart(date, boolean), public.duo_chat_photos(boolean),
--     public.duo_album_take(uuid, boolean), public.duo_dish(uuid, text), public.duo_garden(),
--     duo.line(date, text), duo.heart(date, boolean), duo.chat_photos(boolean), duo.album_take(uuid, boolean),
--     duo.dish(uuid, text), duo.garden(), duo.seat(), duo.album_day(date);

-- One row per person and day: their line and whether they put a heart on it.
create table if not exists public.duo_marks (
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  day date not null,
  seat smallint not null check (seat in (0, 1)),
  line text check (char_length(line) between 1 and 140),
  heart boolean not null default false,
  at timestamptz not null default now(),
  primary key (couple_id, day, seat)
);
-- Who wants chat photos in the album. They join while both seats are in here.
create table if not exists public.duo_album (
  couple_id uuid primary key references public.duo_couples (id) on delete cascade,
  chat smallint[] not null default '{}'
);
-- Chat photos one of them took out of the album. They stay in the chat.
create table if not exists public.duo_album_out (
  post_id uuid primary key references public.duo_posts (id) on delete cascade,
  couple_id uuid not null references public.duo_couples (id) on delete cascade
);
create index if not exists duo_album_out_couple on public.duo_album_out (couple_id);

do $$
declare t text;
begin
  foreach t in array array['duo_marks', 'duo_album', 'duo_album_out'] loop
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

create or replace function duo.seat() returns smallint
language sql stable security definer set search_path = '' as $$
  select seat from public.duo_members where user_id = (select auth.uid())
$$;
-- From the day the two came together here, up to today in any time zone.
create or replace function duo.album_day(d date) returns boolean
language sql stable security definer set search_path = '' as $$
  select d <= (now() at time zone 'utc')::date + 1
    and exists (select 1 from public.duo_couples where id = duo.my_couple() and d >= (created_at at time zone 'utc')::date - 1)
$$;

create or replace function duo.line(p_day date, p_line text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); t text := nullif(trim(p_line), '');
begin
  if not duo.album_day(p_day) then raise exception 'bad_day'; end if;
  insert into public.duo_marks (couple_id, day, seat, line) values (c, p_day, s, t)
    on conflict (couple_id, day, seat) do update set line = excluded.line, at = now();
  delete from public.duo_marks where couple_id = c and day = p_day and seat = s and line is null and not heart;
end $$;

create or replace function duo.heart(p_day date, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat();
begin
  if not duo.album_day(p_day) then raise exception 'bad_day'; end if;
  insert into public.duo_marks (couple_id, day, seat, heart) values (c, p_day, s, p_on)
    on conflict (couple_id, day, seat) do update set heart = excluded.heart, at = now();
  delete from public.duo_marks where couple_id = c and day = p_day and seat = s and line is null and not heart;
end $$;

-- Yes or no is each one's own. Either no takes every chat photo out of the album.
create or replace function duo.chat_photos(p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat();
begin
  insert into public.duo_album (couple_id) values (c) on conflict (couple_id) do nothing;
  update public.duo_album a set chat = case when p_on then array_remove(a.chat, s) || s else array_remove(a.chat, s) end
    where a.couple_id = c and p_on is distinct from (s = any (a.chat));
end $$;

create or replace function duo.album_take(p_post uuid, p_out boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  if not p_out then
    delete from public.duo_album_out where post_id = p_post and couple_id = c;
    return;
  end if;
  insert into public.duo_album_out (post_id, couple_id)
    select id, couple_id from public.duo_posts where id = p_post and couple_id = c and kind = 'photo'
    on conflict (post_id) do nothing;
end $$;

-- The name I gave my own meal goes with its photo. The other one reads it when they can see the photo.
create or replace function duo.dish(p_reveal uuid, p_name text) returns void
language sql security definer set search_path = '' as $$
  update public.duo_reveal_parts a set body = nullif(left(trim(p_name), 60), '')
  from public.duo_reveals r
  where r.id = a.reveal_id and r.kind = 'meal' and a.reveal_id = p_reveal
    and a.user_id = (select auth.uid()) and a.couple_id = duo.my_couple()
    and a.body is distinct from nullif(left(trim(p_name), 60), '')
$$;

-- The flowers, each with what the day held: only from things both of them can already see.
create or replace function duo.garden() returns table (day date, kind text)
language sql stable security definer set search_path = '' as $$
  with me as (select duo.my_couple() c),
  held as (
    select r.day,
      bool_or(r.kind = 'meal') plates,
      bool_or(r.kind = 'meal' and exists (select 1 from public.duo_reveal_parts a where a.reveal_id = r.id
        and a.body ~* '(كباب|kebab|kabab|kebap)')) kebab,
      bool_or(r.kind = 'question' and (select count(*) = 2 and count(distinct lower(trim(a.body))) = 1
        from public.duo_reveal_parts a where a.reveal_id = r.id)) agreed
    from public.duo_reveals r where r.couple_id = (select c from me) and r.opened_at is not null group by r.day
  ),
  played as (
    select distinct (g.over_at at time zone 'Asia/Baghdad')::date as day from public.duo_games g
    where g.couple_id = (select c from me) and g.over_at is not null
  )
  select b.day, case when h.kebab then 'kebab' when h.agreed then 'agreed' when p.day is not null then 'game' when h.plates then 'plates' else 'plain' end
  from public.duo_blooms b left join held h on h.day = b.day left join played p on p.day = b.day
  where b.couple_id = (select c from me) and b.bloomed_at is not null
  order by b.day desc limit 1000
$$;

create or replace function public.duo_line(p_day date, p_line text default null) returns void language sql security invoker set search_path = '' as $$ select duo.line(p_day, p_line) $$;
create or replace function public.duo_heart(p_day date, p_on boolean) returns void language sql security invoker set search_path = '' as $$ select duo.heart(p_day, p_on) $$;
create or replace function public.duo_chat_photos(p_on boolean) returns void language sql security invoker set search_path = '' as $$ select duo.chat_photos(p_on) $$;
create or replace function public.duo_album_take(p_post uuid, p_out boolean) returns void language sql security invoker set search_path = '' as $$ select duo.album_take(p_post, p_out) $$;
create or replace function public.duo_dish(p_reveal uuid, p_name text default null) returns void language sql security invoker set search_path = '' as $$ select duo.dish(p_reveal, p_name) $$;
create or replace function public.duo_garden() returns table (day date, kind text) language sql stable security invoker set search_path = '' as $$ select * from duo.garden() $$;

do $$
declare f text;
begin
  foreach f in array array['duo.seat()', 'duo.album_day(date)', 'duo.line(date,text)', 'duo.heart(date,boolean)', 'duo.chat_photos(boolean)',
    'duo.album_take(uuid,boolean)', 'duo.dish(uuid,text)', 'duo.garden()', 'public.duo_line(date,text)', 'public.duo_heart(date,boolean)',
    'public.duo_chat_photos(boolean)', 'public.duo_album_take(uuid,boolean)', 'public.duo_dish(uuid,text)', 'public.duo_garden()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
    if f not in ('duo.seat()', 'duo.album_day(date)') then execute format('grant execute on function %s to authenticated', f); end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
