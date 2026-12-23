-- Two fixes from the first real phones.
-- 1. Both phones asked for a code, so each sat alone waiting for the other. A phone that waits
--    alone may now type the other's code: its own empty pair goes and it takes the seat.
-- 2. Every look at the waiting screen made a new code and killed the one already sent.
--    The last three stay good for their day; joining ends them all.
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
  delete from duo.invites where couple_id = c and seat = s and used_at is null
    and code_hash not in (select code_hash from duo.invites where couple_id = c and seat = s and used_at is null order by expires_at desc limit 2);
  insert into duo.invites (code_hash, couple_id, seat, created_by, expires_at)
    values (duo.hash(code), c, s, auth.uid(), now() + interval '1 day');
  return substr(code, 1, 4) || '-' || substr(code, 5, 4);
end $$;

create or replace function duo.join(p_code text, p_name text, p_role text, p_lang text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); inv duo.invites; old public.duo_members; mine uuid := duo.my_couple();
begin
  if me is null then raise exception 'signed_out'; end if;
  if mine is not null and (duo.partner() is not null or exists (select 1 from public.duo_posts where couple_id = mine)) then
    raise exception 'already_paired';
  end if;
  update duo.invites set used_at = now()
    where code_hash = duo.hash(p_code) and used_at is null and expires_at > now() returning * into inv;
  if inv.couple_id is null or inv.couple_id = mine then raise exception 'wrong_code'; end if;
  -- I was waiting alone in a pair of my own: it was empty, so it makes way.
  if mine is not null then delete from public.duo_couples where id = mine; end if;
  delete from duo.invites where couple_id = inv.couple_id and seat = inv.seat and used_at is null;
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
