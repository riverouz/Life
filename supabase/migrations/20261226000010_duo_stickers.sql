-- Stickers the two make from their own photos.
--
-- The picture lies in the same private bucket as the chat's photos, and one row here says that it is a sticker.
-- Both of the two may see and send it; only the one who made it can take it away, and then it is gone from the
-- tray and from every message it was sent in, because a message holds only the sticker's id. The daily tidy takes
-- the file off the server.
-- Who made it is kept by seat, so moving to a new phone changes nothing.
-- Additive, safe to run twice. An older Life shows one of the faces in its place. To go back:
--   put duo.photo_open and duo.photos_lost from 20261224000020_duo_onward.sql back, then
--   drop table public.duo_stickers;
--   drop function public.duo_sticker_put(uuid, text, text, integer, integer), public.duo_sticker_drop(uuid),
--     duo.sticker_put(uuid, text, text, integer, integer), duo.sticker_drop(uuid);

create table if not exists public.duo_stickers (
  id uuid primary key,
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  seat smallint not null check (seat in (0, 1)),
  photo text,
  -- The face their character makes beside it, if it should stand there at all.
  face text check (char_length(face) between 1 and 16),
  w integer not null check (w between 1 and 2000),
  h integer not null check (h between 1 and 2000),
  at timestamptz not null default now(),
  gone_at timestamptz,
  check ((photo is null) = (gone_at is not null))
);
create index if not exists duo_stickers_couple on public.duo_stickers (couple_id, at desc);
create index if not exists duo_stickers_photo on public.duo_stickers (photo) where photo is not null;

alter table public.duo_stickers enable row level security;
revoke all on public.duo_stickers from public, anon, authenticated;
grant select on public.duo_stickers to authenticated;
grant all on public.duo_stickers to service_role;
drop policy if exists "the two of you" on public.duo_stickers;
create policy "the two of you" on public.duo_stickers for select to authenticated using (couple_id = (select duo.my_couple()));
drop trigger if exists duo_tell on public.duo_stickers;
create trigger duo_tell after insert or update or delete on public.duo_stickers for each row execute function duo.tell();

-- A cut-out has clear edges, which a jpeg can't have. Phones that can't write webp send a png.
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/webp', 'image/png', 'audio/webm', 'audio/mp4', 'audio/ogg'] where id = 'duo-photos';

create or replace function duo.sticker_put(p_id uuid, p_photo text, p_face text, p_w integer, p_h integer) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  if p_photo is null or p_photo !~ '\.(webp|png)$' or not duo.photo_ok(p_photo) then raise exception 'bad_photo'; end if;
  if (select count(*) from public.duo_stickers where couple_id = c and gone_at is null) >= 200 then raise exception 'too_many'; end if;
  insert into public.duo_stickers (id, couple_id, seat, photo, face, w, h) values (p_id, c, duo.seat(), p_photo, nullif(p_face, ''), p_w, p_h)
    on conflict (id) do nothing; -- a retry after a lost answer is the same sticker
end $$;

create or replace function duo.sticker_drop(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.duo_stickers set photo = null, face = null, gone_at = now()
  where id = p_id and couple_id = duo.my_couple() and seat = duo.seat() and gone_at is null
$$;

-- As in 20261224000020_duo_onward.sql, and now for stickers as well.
create or replace function duo.photo_open(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p like duo.my_couple()::text || '/%' and (
    split_part(p, '/', 2) = (select auth.uid())::text
    or exists (select 1 from public.duo_posts x
               where x.photo = p and x.couple_id = duo.my_couple() and x.gone_at is null)
    or exists (select 1 from public.duo_stickers k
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
    and not exists (select 1 from public.duo_stickers k where k.photo = o.name)
    and not exists (select 1 from public.duo_reveal_parts r where r.photo = o.name)
    and not exists (select 1 from public.duo_votes v where v.couple_id::text = split_part(o.name, '/', 1) and v.options @> jsonb_build_array(jsonb_build_object('p', o.name)))
    and (o.created_at < now() - interval '1 day'
      or not exists (select 1 from public.duo_couples c where c.id::text = split_part(o.name, '/', 1)))
  limit 500
$$;

create or replace function public.duo_sticker_put(p_id uuid, p_photo text, p_face text, p_w integer, p_h integer) returns void language sql security invoker set search_path = '' as $$ select duo.sticker_put(p_id, p_photo, p_face, p_w, p_h) $$;
create or replace function public.duo_sticker_drop(p_id uuid) returns void language sql security invoker set search_path = '' as $$ select duo.sticker_drop(p_id) $$;

do $$
declare f text;
begin
  foreach f in array array['duo.sticker_put(uuid,text,text,integer,integer)', 'duo.sticker_drop(uuid)',
    'public.duo_sticker_put(uuid,text,text,integer,integer)', 'public.duo_sticker_drop(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role, authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
