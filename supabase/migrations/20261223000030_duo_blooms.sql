-- The garden for two: a day on which both of them logged something is one flower.
-- A phone only says "I logged something on that day", never what. Until both have said it, neither
-- can read the row, so nobody is shown who hasn't.
-- Who said it is kept by seat, so moving to a new phone changes nothing here.
-- Additive: phones that don't know about it carry on as before. To go back:
--   drop function public.duo_bloom(date), duo.bloom(date); drop table public.duo_blooms;

create table if not exists public.duo_blooms (
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  day date not null,
  seats smallint[] not null default '{}',
  bloomed_at timestamptz,
  primary key (couple_id, day)
);
alter table public.duo_blooms enable row level security;
revoke all on public.duo_blooms from public, anon, authenticated;
grant select (couple_id, day, bloomed_at) on public.duo_blooms to authenticated;
grant all on public.duo_blooms to service_role;
drop policy if exists "the two of you" on public.duo_blooms;
create policy "the two of you" on public.duo_blooms for select to authenticated
  using (bloomed_at is not null and couple_id = (select duo.my_couple()));

-- The other phone hears about a flower, not about a half.
drop trigger if exists duo_tell on public.duo_blooms;
create trigger duo_tell after insert or update on public.duo_blooms
  for each row when (new.bloomed_at is not null) execute function duo.tell();

create or replace function duo.bloom(p_day date) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); s smallint; today date := (now() at time zone 'utc')::date;
begin
  if p_day > today + 1 or p_day < today - 7 then raise exception 'bad_day'; end if;
  -- Days from before the two were together here don't count.
  if exists (select 1 from public.duo_couples where id = c and p_day < (created_at at time zone 'utc')::date) then return; end if;
  select seat into s from public.duo_members where user_id = auth.uid();
  insert into public.duo_blooms (couple_id, day) values (c, p_day) on conflict (couple_id, day) do nothing;
  update public.duo_blooms b set seats = b.seats || s,
      bloomed_at = case when cardinality(b.seats) >= 1 then now() end
    where b.couple_id = c and b.day = p_day and not (s = any (b.seats));
end $$;
create or replace function public.duo_bloom(p_day date) returns void
language sql security invoker set search_path = '' as $$ select duo.bloom(p_day) $$;
revoke all on function duo.bloom(date), public.duo_bloom(date) from public, anon, authenticated;
grant execute on function duo.bloom(date), public.duo_bloom(date) to authenticated, service_role;

-- Flowers for the days that already count: both plates of a meal opened, or both shared something
-- they entered themselves (steps and sleep can come from a watch).
insert into public.duo_blooms (couple_id, day, seats, bloomed_at)
  select couple_id, day, '{0,1}', now() from (
    select couple_id, day from public.duo_reveals where kind = 'meal' and opened_at is not null
    union
    select couple_id, day from public.duo_days where (data - 'steps' - 'sleep' - 'stand') <> '{}'::jsonb
      group by couple_id, day having count(*) = 2
  ) d
  on conflict (couple_id, day) do nothing;

notify pgrst, 'reload schema';
