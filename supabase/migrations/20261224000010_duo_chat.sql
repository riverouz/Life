-- The chat: how far each of the two has read, putting a sent message right, and keeping one for both.
--
-- An edited or kept message says so in its own `meta` ("edited", "kept"), so an older Life simply doesn't show it,
-- and unsending, which empties `meta`, takes both off again. Nothing here widens who may read what.
-- Safe to run twice. To go back: drop the six functions and the column, and put the trigger from
-- 20261223000000_duo.sql back.

alter table public.duo_members add column if not exists read_at timestamptz;

drop trigger if exists duo_tell on public.duo_members;
create trigger duo_tell after insert or delete or update of name, role, share, seen_at, read_at on public.duo_members
  for each row execute function duo.tell();

-- Up to and including the message sent at `p_at`. It only moves forward, and never past now.
create or replace function duo.read(p_at timestamptz) returns void
language sql security definer set search_path = '' as $$
  update public.duo_members set read_at = least(p_at, now())
  where user_id = (select auth.uid()) and p_at is not null and (read_at is null or read_at < least(p_at, now()))
$$;

-- My own words, for a day.
create or replace function duo.edit(p_id uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  if coalesce(trim(p_body), '') = '' then raise exception 'bad_input'; end if;
  update public.duo_posts set body = trim(p_body), meta = meta || '{"edited": true}'::jsonb
    where id = p_id and couple_id = c and author = auth.uid() and kind = 'text' and gone_at is null
      and not meta ? 'night' and created_at > now() - interval '1 day' and body is distinct from trim(p_body);
end $$;

-- Either of the two can keep a message, for both of them.
create or replace function duo.keep(p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  update public.duo_posts set meta = case when p_on then meta || '{"kept": true}'::jsonb else meta - 'kept' end
    where id = p_id and couple_id = c and gone_at is null and kind in ('text','photo','sticker','voice','todo','workout')
      and (meta ? 'kept') is distinct from p_on;
end $$;

create or replace function public.duo_read(p_at timestamptz) returns void language sql security invoker set search_path = '' as $$ select duo.read(p_at) $$;
create or replace function public.duo_edit(p_id uuid, p_body text) returns void language sql security invoker set search_path = '' as $$ select duo.edit(p_id, p_body) $$;
create or replace function public.duo_keep(p_id uuid, p_on boolean) returns void language sql security invoker set search_path = '' as $$ select duo.keep(p_id, p_on) $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'duo' and p.proname in ('read','edit','keep')) or (n.nspname = 'public' and p.proname in ('duo_read','duo_edit','duo_keep')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role, authenticated', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';
