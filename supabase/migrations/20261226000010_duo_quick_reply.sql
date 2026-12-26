-- Answering from a notification (functions duo-push and duo-reply).

-- 1. A ping also says who it is for, so their notification can carry their own reply pass.
do $$
declare def text := pg_get_functiondef('duo.ping_take(uuid)'::regprocedure);
begin
  if position('''to'', p.to_user' in def) = 0 then
    execute replace(def, '''kind'', p.kind, ', '''to'', p.to_user, ''kind'', p.kind, ');
  end if;
end $$;

-- 2. Send a text as one member. Only the server may call it, after it has checked the pass.
create or replace function duo.reply_as(p_user uuid, p_id uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform duo.send(p_id, 'text', p_text, null, '{}'::jsonb, null);
end $$;

create or replace function public.duo_reply_as(p_user uuid, p_id uuid, p_text text) returns void
language sql security invoker set search_path = '' as $$ select duo.reply_as(p_user, p_id, p_text) $$;

revoke all on function duo.reply_as(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.duo_reply_as(uuid, uuid, text) from public, anon, authenticated;
grant execute on function duo.reply_as(uuid, uuid, text) to service_role;
grant execute on function public.duo_reply_as(uuid, uuid, text) to service_role;

notify pgrst, 'reload schema';
