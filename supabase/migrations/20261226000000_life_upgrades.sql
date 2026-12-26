-- Life full phased upgrades (2026-12-26)
-- All additions are idempotent and backwards-compatible with older app builds.

-- 1. Extend duo_games.kind CHECK constraint for 6 new couple games
do $$
declare
  c_name text;
begin
  select conname into c_name
    from pg_constraint
   where conrelid = 'public.duo_games'::regclass
     and contype = 'c'
     and pg_get_constraintdef(oid) ilike '%kind%';
  if c_name is not null then
    execute format('alter table public.duo_games drop constraint %I', c_name);
  end if;
end $$;

alter table public.duo_games
  add constraint duo_games_kind_check
  check (kind in ('four', 'dots', 'pairs', 'draw', 'meld', 'tug', 'wave', 'corpse', 'wordlock', 'hearts', 'snap', 'flip'));

-- 2. Extend duo_things.list CHECK constraint for shared home, jar, dates, and weekly stakes
do $$
declare
  c_name text;
begin
  select conname into c_name
    from pg_constraint
   where conrelid = 'public.duo_things'::regclass
     and contype = 'c'
     and pg_get_constraintdef(oid) ilike '%list%';
  if c_name is not null then
    execute format('alter table public.duo_things drop constraint %I', c_name);
  end if;
end $$;

alter table public.duo_things
  add constraint duo_things_list_check
  check (list in ('home', 'pack', 'trip', 'day', 'dates', 'jar', 'stakes'));

-- 3. Active game moves (no 14-day / 900-row truncation for open games!)
create or replace function public.duo_active_moves()
returns table (game_id uuid, n integer, user_id uuid, move jsonb, at timestamptz)
language sql
security definer
set search_path = public
as $$
  with me as (
    select couple_id from public.duo_members where user_id = auth.uid() limit 1
  )
  select m.game_id, m.n, m.user_id, m.move, m.at
    from public.duo_moves m
    join public.duo_games g on g.id = m.game_id
    join me on g.couple_id = me.couple_id
   where g.over_at is null
      or m.at >= now() - interval '14 days'
   order by m.at desc
   limit 4000;
$$;

grant execute on function public.duo_active_moves() to authenticated;

-- 4. Lifetime game tallies (not capped at 120 games)
create or replace function public.duo_game_tallies()
returns table (kind text, mine integer, theirs integer, draws integer, total integer, best_meld integer)
language sql
security definer
set search_path = public
as $$
  with me as (
    select couple_id, user_id from public.duo_members where user_id = auth.uid() limit 1
  )
  select g.kind,
         count(*) filter (where g.winner = me.user_id)::integer as mine,
         count(*) filter (where g.winner is not null and g.winner <> me.user_id)::integer as theirs,
         count(*) filter (where g.over_at is not null and g.winner is null)::integer as draws,
         count(*) filter (where g.over_at is not null)::integer as total,
         min(g.moves) filter (where g.kind = 'meld' and g.over_at is not null and g.moves > 0)::integer as best_meld
    from public.duo_games g
    join me on g.couple_id = me.couple_id
   group by g.kind;
$$;

grant execute on function public.duo_game_tallies() to authenticated;

-- 5. Windowed chat jump (avoids permanent 1,000-row refetch storms)
create or replace function public.duo_posts_around(p_id uuid, p_half integer default 40)
returns table (
  id uuid, author uuid, kind text, body text, photo text, meta jsonb,
  reply_to uuid, created_at timestamptz, gone_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  with me as (
    select couple_id from public.duo_members where user_id = auth.uid() limit 1
  ),
  target as (
    select p.created_at, p.couple_id
      from public.duo_posts p
      join me on p.couple_id = me.couple_id
     where p.id = p_id
     limit 1
  ),
  before_rows as (
    select p.id, p.author, p.kind, p.body, p.photo, p.meta, p.reply_to, p.created_at, p.gone_at
      from public.duo_posts p, target t
     where p.couple_id = t.couple_id and p.created_at <= t.created_at
     order by p.created_at desc
     limit greatest(1, least(coalesce(p_half, 40), 100))
  ),
  after_rows as (
    select p.id, p.author, p.kind, p.body, p.photo, p.meta, p.reply_to, p.created_at, p.gone_at
      from public.duo_posts p, target t
     where p.couple_id = t.couple_id and p.created_at > t.created_at
     order by p.created_at asc
     limit greatest(1, least(coalesce(p_half, 40), 100))
  )
  select * from before_rows
  union all
  select * from after_rows
  order by created_at asc;
$$;

grant execute on function public.duo_posts_around(uuid, integer) to authenticated;

-- 6. Clean forfeit / close stuck game
create or replace function public.duo_game_forfeit(p_game uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c uuid;
  other uuid;
begin
  select couple_id into c from public.duo_members where user_id = auth.uid() limit 1;
  if c is null then raise exception 'not paired'; end if;
  select user_id into other from public.duo_members where couple_id = c and user_id <> auth.uid() limit 1;
  update public.duo_games
     set over_at = coalesce(over_at, now()),
         winner = coalesce(winner, other),
         moved_at = now()
   where id = p_game and couple_id = c and over_at is null;
end;
$$;

grant execute on function public.duo_game_forfeit(uuid) to authenticated;

-- 7. Pin / unpin a chat post (stored in meta.pinned, either partner may pin)
create or replace function public.duo_pin(p_id uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c uuid;
begin
  select couple_id into c from public.duo_members where user_id = auth.uid() limit 1;
  if c is null then raise exception 'not paired'; end if;
  update public.duo_posts
     set meta = case when p_on then meta || jsonb_build_object('pinned', true) else meta - 'pinned' end
   where id = p_id and couple_id = c and gone_at is null;
end;
$$;

grant execute on function public.duo_pin(uuid, boolean) to authenticated;

-- 8. Toggle an item in an inline chat checklist (meta.items)
create or replace function public.duo_checklist_toggle(p_id uuid, p_index integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c uuid;
  cur jsonb;
  item jsonb;
begin
  select couple_id into c from public.duo_members where user_id = auth.uid() limit 1;
  if c is null then raise exception 'not paired'; end if;
  select meta->'items' into cur from public.duo_posts where id = p_id and couple_id = c and gone_at is null for update;
  if cur is null or jsonb_typeof(cur) <> 'array' or p_index < 0 or p_index >= jsonb_array_length(cur) then return; end if;
  item := cur->p_index;
  item := jsonb_set(item, '{done}', to_jsonb(not coalesce((item->>'done')::boolean, false)));
  update public.duo_posts
     set meta = jsonb_set(meta, array['items', p_index::text], item)
   where id = p_id and couple_id = c;
end;
$$;

grant execute on function public.duo_checklist_toggle(uuid, integer) to authenticated;

-- 9. Signed-in people only, like every other duo_ function (new functions are open to anon by default here).
do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('duo_active_moves','duo_game_tallies','duo_posts_around','duo_game_forfeit','duo_pin','duo_checklist_toggle') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role, authenticated', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';
