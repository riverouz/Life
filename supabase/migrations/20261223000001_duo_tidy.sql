-- Photos nobody can open any more (unsent, replaced, or from a pair that ended) leave the
-- server too. Once a day; a fresh upload that isn't posted yet gets a day before it counts.
create or replace function duo.photos_lost() returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'duo-photos'
    and not exists (select 1 from public.duo_posts p where p.photo = o.name)
    and not exists (select 1 from public.duo_reveal_parts r where r.photo = o.name)
    and (o.created_at < now() - interval '1 day'
      or not exists (select 1 from public.duo_couples c where c.id::text = split_part(o.name, '/', 1)))
  limit 500
$$;
create or replace function public.duo_photos_lost() returns setof text
language sql stable security invoker set search_path = '' as $$ select duo.photos_lost() $$;

create or replace function duo.tidy() returns void
language plpgsql security definer set search_path = '' as $$
declare base text; secret text;
begin
  if not exists (select 1 from duo.photos_lost()) then return; end if;
  select decrypted_secret into base from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'life_push_cron';
  perform net.http_post(url := base || '/functions/v1/duo-tidy',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret),
    body := '{}'::jsonb, timeout_milliseconds := 25000);
end $$;

revoke all on function duo.photos_lost(), public.duo_photos_lost(), duo.tidy() from public, anon, authenticated;
grant execute on function duo.photos_lost(), public.duo_photos_lost() to service_role;

select cron.schedule('life-duo-tidy', '20 1 * * *', 'select duo.tidy()');
