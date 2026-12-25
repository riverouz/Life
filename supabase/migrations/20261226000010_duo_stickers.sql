-- Stickers the two make from their own photos.
--
-- The picture lies in the same private bucket as the chat's photos, and one row here says that it is a sticker.
-- Both of the two may see and send it; only the one who made it can take it away, and then it is gone from the
-- tray and from every message it was sent in, because a message holds only the sticker's id. The daily tidy takes
-- the file off the server.
-- Who made it is kept by seat, so moving to a new phone changes nothing.
-- Additive, safe to run twice. An older Life shows one of the faces in its place. To go back:
--   put the rule "duo photos out" from 20261223000000_duo.sql and public.duo_photos_lost from
--   20261223000001_duo_tidy.sql back, then
--   drop table public.duo_stickers;
--   drop function public.duo_sticker_put(uuid, text, text, integer, integer), public.duo_sticker_drop(uuid),
--     duo.sticker_put(uuid, text, text, integer, integer), duo.sticker_drop(uuid),
--     duo.sticker_open(text), duo.stickers_kept(text);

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

-- May the caller open this file because it is a sticker of the two? It stands beside duo.photo_open instead of
-- inside it, so the two rules can be changed, and put in place, in any order.
create or replace function duo.sticker_open(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.duo_stickers k where k.photo = p and k.couple_id = duo.my_couple() and k.gone_at is null)
$$;
drop policy if exists "duo photos out" on storage.objects;
create policy "duo photos out" on storage.objects for select to authenticated
  using (bucket_id = 'duo-photos' and (duo.photo_open(name) or duo.sticker_open(name)));

-- What the nightly tidy asks for: never a sticker that is still in the tray.
create or replace function duo.stickers_kept(p text) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.duo_stickers k where k.photo = p) $$;
create or replace function public.duo_photos_lost() returns setof text
language sql stable security invoker set search_path = '' as $$ select x from duo.photos_lost() x where not duo.stickers_kept(x) $$;

create or replace function public.duo_sticker_put(p_id uuid, p_photo text, p_face text, p_w integer, p_h integer) returns void language sql security invoker set search_path = '' as $$ select duo.sticker_put(p_id, p_photo, p_face, p_w, p_h) $$;
create or replace function public.duo_sticker_drop(p_id uuid) returns void language sql security invoker set search_path = '' as $$ select duo.sticker_drop(p_id) $$;

do $$
declare f text;
begin
  foreach f in array array['duo.sticker_put(uuid,text,text,integer,integer)', 'duo.sticker_drop(uuid)', 'duo.sticker_open(text)',
    'public.duo_sticker_put(uuid,text,text,integer,integer)', 'public.duo_sticker_drop(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role, authenticated', f);
  end loop;
end $$;
revoke all on function duo.stickers_kept(text) from public, anon, authenticated;
grant execute on function duo.stickers_kept(text) to service_role;

notify pgrst, 'reload schema';
