-- Voice messages in the chat.
--
-- A recording is a file in the same private bucket as the photos, and its path sits in the same column
-- of duo_posts. So everything that already guards a photo guards a voice too: only the two can open it,
-- unsending closes it at once, and the daily tidy takes the file off the server.
-- Safe to run twice. To go back: put the old check, the old bucket types and duo.send / duo.unsend from
-- 20261223000000_duo.sql back; posts of kind 'voice' have to go first.

alter table public.duo_posts drop constraint if exists duo_posts_kind_check;
alter table public.duo_posts add constraint duo_posts_kind_check
  check (kind in ('text','photo','sticker','todo','workout','reveal','duel','goal','game','voice'));

update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/webp', 'audio/webm', 'audio/mp4', 'audio/ogg'] where id = 'duo-photos';

create or replace function duo.send(p_id uuid, p_kind text, p_body text, p_photo text, p_meta jsonb, p_reply uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple();
begin
  if p_kind not in ('text','photo','sticker','todo','workout','voice') then raise exception 'bad_input'; end if;
  if (p_kind in ('photo','voice')) <> (p_photo is not null) or not duo.photo_ok(p_photo) then raise exception 'bad_photo'; end if;
  if p_photo is not null and (p_kind = 'voice') <> (p_photo ~ '\.(webm|m4a|ogg)$') then raise exception 'bad_photo'; end if;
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
  where id = p_id and author = (select auth.uid()) and kind in ('text','photo','sticker','todo','workout','voice')
$$;

notify pgrst, 'reload schema';
