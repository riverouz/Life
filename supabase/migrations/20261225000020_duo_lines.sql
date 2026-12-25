-- "Say it for me": a short game each plays alone. One story of four scenes; each writes what the other
-- one says in it. Nobody sees a line until both are in; then the story is read with everyone's lines.
-- Afterwards each may mark which of the lines written for them sound like them.
--
-- It is the same thing "Who knows who" already keeps: a sheet each, sealed until both are in. So it lives in
-- the same table, told apart by `kind`, with `n` counting down from -1 so the two never meet.
-- Phones on an older Life ask duo_quizzes(), which hands out "Who knows who" alone: they never see these.
-- Only adds: no row that is there now is touched. Safe to run twice.
-- To go back: put duo.quizzes, duo.quiz_new and duo.poke back from 20261224000000_duo_more_fun.sql.
-- The columns can stay, nothing else reads them.

alter table public.duo_quizzes add column if not exists kind text not null default 'know' check (kind in ('know', 'lines'));
-- When the first sheet of a story came in. in_at stays empty: the half-hourly reminder reads it and would name the wrong game.
alter table public.duo_quizzes add column if not exists put_at timestamptz;
-- "That's me": a seat's own marks on the lines written for it, "0110".
alter table public.duo_quizzes add column if not exists m0 text check (m0 ~ '^[01]{4}$');
alter table public.duo_quizzes add column if not exists m1 text check (m1 ~ '^[01]{4}$');

-- ---------------------------------------------------------------- "Who knows who" keeps to its own
create or replace function duo.quizzes() returns table (id uuid, n integer, by smallint, created_at timestamptz, mine text, theirs text, theirs_in boolean, in_at timestamptz, done_at timestamptz, winner smallint)
language sql stable security definer set search_path = '' as $$
  select q.id, q.n, q.by, q.created_at, case m.seat when 0 then q.a0 else q.a1 end,
    case when q.done_at is not null then case m.seat when 0 then q.a1 else q.a0 end end,
    case m.seat when 0 then q.a1 else q.a0 end is not null, q.in_at, q.done_at, q.winner
  from public.duo_members m join public.duo_quizzes q on q.couple_id = m.couple_id
  where m.user_id = (select auth.uid()) and q.kind = 'know' order by q.n desc limit 100
$$;

create or replace function duo.quiz_new() returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); q uuid;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  perform 1 from public.duo_couples where id = c for update; -- two phones asking at once get the same one
  select id into q from public.duo_quizzes where couple_id = c and kind = 'know' and done_at is null;
  if q is not null then return q; end if;
  insert into public.duo_quizzes (couple_id, n, by)
    values (c, coalesce((select max(n) + 1 from public.duo_quizzes where couple_id = c and kind = 'know'), 0), duo.seat()) returning id into q;
  return q;
end $$;

-- ---------------------------------------------------------------- the story
create or replace function duo.lines() returns table (id uuid, n integer, by smallint, created_at timestamptz, mine jsonb, theirs jsonb, theirs_in boolean, put_at timestamptz, done_at timestamptz, my_marks text, their_marks text)
language sql stable security definer set search_path = '' as $$
  select q.id, -1 - q.n, q.by, q.created_at, (case m.seat when 0 then q.a0 else q.a1 end)::jsonb,
    case when q.done_at is not null then (case m.seat when 0 then q.a1 else q.a0 end)::jsonb end,
    case m.seat when 0 then q.a1 else q.a0 end is not null, q.put_at, q.done_at,
    case m.seat when 0 then q.m0 else q.m1 end, case m.seat when 0 then q.m1 else q.m0 end
  from public.duo_members m join public.duo_quizzes q on q.couple_id = m.couple_id
  where m.user_id = (select auth.uid()) and q.kind = 'lines' order by q.n limit 60
$$;

create or replace function duo.lines_new() returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); q uuid;
begin
  if duo.partner() is null then raise exception 'alone'; end if;
  perform 1 from public.duo_couples where id = c for update;
  select id into q from public.duo_quizzes where couple_id = c and kind = 'lines' and done_at is null;
  if q is not null then return q; end if;
  insert into public.duo_quizzes (couple_id, kind, n, by)
    values (c, 'lines', coalesce((select min(n) - 1 from public.duo_quizzes where couple_id = c and kind = 'lines'), -1), duo.seat()) returning id into q;
  return q;
end $$;

-- Four lines, one for each scene: {"f": a face, "l": which ready line} or {"f": a face, "t": their own words}.
create or replace function duo.lines_put(p_id uuid, p_lines jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); q public.duo_quizzes; x jsonb; clean jsonb := '[]'::jsonb;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) <> 4 then raise exception 'bad_input'; end if;
  for x in select * from jsonb_array_elements(p_lines) loop
    if coalesce(x ->> 'f', '') !~ '^[a-z]{2,10}$' then raise exception 'bad_input'; end if;
    if coalesce(x ->> 'l', '') ~ '^[0-9]$' then
      clean := clean || jsonb_build_array(jsonb_build_object('f', x ->> 'f', 'l', (x ->> 'l')::integer));
    elsif char_length(trim(coalesce(x ->> 't', ''))) between 1 and 80 then
      clean := clean || jsonb_build_array(jsonb_build_object('f', x ->> 'f', 't', trim(x ->> 't')));
    else raise exception 'bad_input';
    end if;
  end loop;
  select * into q from public.duo_quizzes where id = p_id and couple_id = c and kind = 'lines' for update;
  if q.id is null then raise exception 'gone'; end if;
  -- One sheet each: the first one counts, whatever is sent after it.
  if (case s when 0 then q.a0 else q.a1 end) is not null then return; end if;
  update public.duo_quizzes set a0 = case s when 0 then clean::text else a0 end, a1 = case s when 1 then clean::text else a1 end,
      put_at = coalesce(put_at, now()) where id = q.id returning * into q;
  if q.a0 is null or q.a1 is null then
    perform duo.ping('game_move', q.id, jsonb_build_object('game', 'lines'));
    return;
  end if;
  update public.duo_quizzes set done_at = now() where id = q.id;
  insert into public.duo_posts (id, couple_id, author, kind, meta)
    values (gen_random_uuid(), c, null, 'game', jsonb_build_object('kind', 'lines', 'game', q.id));
  perform duo.ping('game_over', q.id, jsonb_build_object('game', 'lines'));
end $$;

create or replace function duo.lines_mark(p_id uuid, p_marks text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat();
begin
  if coalesce(p_marks, '') !~ '^[01]{4}$' then raise exception 'bad_input'; end if;
  update public.duo_quizzes set m0 = case s when 0 then p_marks else m0 end, m1 = case s when 1 then p_marks else m1 end
    where id = p_id and couple_id = c and kind = 'lines' and done_at is not null;
end $$;

-- The same as before, and it knows which of the two sheet games it is about.
create or replace function duo.poke(p_game uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint := duo.seat(); k text; tag text := 'poke:' || p_game;
begin
  select kind into k from public.duo_games where id = p_game and couple_id = c and over_at is null;
  if k is null then select kind into k from public.duo_quizzes where id = p_game and couple_id = c and done_at is null; end if;
  if k is null then raise exception 'gone'; end if;
  insert into duo.nudged (couple_id, seat, ref) values (c, s, tag)
    on conflict (couple_id, seat, ref) do update set at = now(), n = 1 where duo.nudged.at < now() - interval '3 hours';
  if not found then return false; end if;
  perform duo.ping('poke', p_game, jsonb_build_object('game', k));
  return true;
end $$;

-- ---------------------------------------------------------------- the public doors
create or replace function public.duo_lines() returns table (id uuid, n integer, by smallint, created_at timestamptz, mine jsonb, theirs jsonb, theirs_in boolean, put_at timestamptz, done_at timestamptz, my_marks text, their_marks text) language sql stable security invoker set search_path = '' as $$ select * from duo.lines() $$;
create or replace function public.duo_lines_new() returns uuid language sql security invoker set search_path = '' as $$ select duo.lines_new() $$;
create or replace function public.duo_lines_put(p_id uuid, p_lines jsonb) returns void language sql security invoker set search_path = '' as $$ select duo.lines_put(p_id, p_lines) $$;
create or replace function public.duo_lines_mark(p_id uuid, p_marks text) returns void language sql security invoker set search_path = '' as $$ select duo.lines_mark(p_id, p_marks) $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'duo' and p.proname in ('lines', 'lines_new', 'lines_put', 'lines_mark'))
              or (n.nspname = 'public' and p.proname in ('duo_lines', 'duo_lines_new', 'duo_lines_put', 'duo_lines_mark')) loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
notify pgrst, 'reload schema';
