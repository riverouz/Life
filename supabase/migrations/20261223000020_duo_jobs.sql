-- One wedding list for the two of them.
--
-- The sixteen ready-made jobs live in the app (src/lib/checklist.ts). A row here is only what the two
-- changed about one of them, or a job they added themselves (its id starts with "j-").
--  * who: '0' or '1' is the seat it belongs to, 'both' is the two of them, null is the app's own guess.
--    Seats and not accounts, so moving to a new phone changes nothing here.
--  * day: null means counted back from the wedding date.
-- Same rules as the rest: only the two can read it, and every write goes through a function.
-- Safe to run twice. It must be in place before the site that reads it goes live.
-- To go back: drop table public.duo_jobs and the four functions. Nothing else uses them.

create table if not exists public.duo_jobs (
  couple_id uuid not null references public.duo_couples (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9-]{1,60}$'),
  title text check (char_length(title) between 1 and 80),
  who text check (who in ('0', '1', 'both')),
  day date,
  made_by smallint check (made_by in (0, 1)),
  done_at timestamptz,
  done_by smallint check (done_by in (0, 1)),
  gone_at timestamptz,
  at timestamptz not null default now(),
  primary key (couple_id, id)
);
alter table public.duo_jobs enable row level security;
revoke all on public.duo_jobs from public, anon, authenticated;
grant select on public.duo_jobs to authenticated;
grant all on public.duo_jobs to service_role;
drop policy if exists "the two of you" on public.duo_jobs;
create policy "the two of you" on public.duo_jobs for select to authenticated
  using (couple_id = (select duo.my_couple()));
drop trigger if exists duo_tell on public.duo_jobs;
create trigger duo_tell after insert or update or delete on public.duo_jobs
  for each row execute function duo.tell();

-- Changes one job. p holds only what changes: title, who, day, done, gone.
-- p_say is the job's name in the other one's language, for the notification.
create or replace function duo.job_put(p_id text, p jsonb, p_say text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); me smallint; j public.duo_jobs; was public.duo_jobs; fresh boolean; say jsonb;
begin
  select seat into me from public.duo_members where user_id = auth.uid();
  perform 1 from public.duo_couples where id = c for update; -- one change at a time, so the limit holds
  select * into was from public.duo_jobs where couple_id = c and id = p_id;
  fresh := was.id is null;
  if fresh and (select count(*) from public.duo_jobs where couple_id = c) >= 200 then raise exception 'too_many'; end if;
  if fresh and p_id like 'j-%' and coalesce(trim(p ->> 'title'), '') = '' then raise exception 'bad_input'; end if;
  insert into public.duo_jobs (couple_id, id, made_by) values (c, p_id, me) on conflict do nothing;
  update public.duo_jobs set
    title = case when p_id like 'j-%' then coalesce(nullif(left(trim(p ->> 'title'), 80), ''), title) end,
    who = case when p ? 'who' then p ->> 'who' else who end,
    day = case when p ? 'day' then (p ->> 'day')::date else day end,
    done_at = case when p -> 'done' = 'true'::jsonb then coalesce(done_at, now()) when p ? 'done' then null else done_at end,
    done_by = case when p -> 'done' = 'true'::jsonb then coalesce(done_by, me) when p ? 'done' then null else done_by end,
    gone_at = case when p -> 'gone' = 'true'::jsonb then coalesce(gone_at, now()) when p ? 'gone' then null else gone_at end,
    at = now()
  where couple_id = c and id = p_id returning * into j;
  if coalesce(trim(p_say), '') = '' or j.gone_at is not null then return; end if;
  say := jsonb_build_object('job', left(trim(p_say), 80));
  if j.done_at is not null then
    if was.done_at is null then perform duo.ping('job_done', null, say); end if;
  elsif j.who is not null and j.who <> me::text and (fresh or was.who is distinct from j.who) then
    perform duo.ping('job_new', null, say || jsonb_build_object('both', j.who = 'both'));
  end if;
end $$;

-- Brings in the list one phone kept for itself, once. A ready-made job is the same job on both phones.
-- An own job with the same words as one of the other's becomes one job for both, on the earlier day.
create or replace function duo.jobs_bring(p_done text[], p_own jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); me smallint; o jsonb; k text; same text; d date; done boolean;
begin
  select seat into me from public.duo_members where user_id = auth.uid();
  perform 1 from public.duo_couples where id = c for update;
  foreach k in array coalesce(p_done, '{}') loop
    continue when k !~ '^[A-Za-z]{1,30}$';
    insert into public.duo_jobs (couple_id, id, made_by, done_at, done_by) values (c, k, me, now(), me)
      on conflict (couple_id, id) do update set done_at = coalesce(public.duo_jobs.done_at, now()), done_by = coalesce(public.duo_jobs.done_by, me);
  end loop;
  for o in select * from jsonb_array_elements(coalesce(p_own, '[]'::jsonb)) limit 60 loop
    k := left(trim(o ->> 'title'), 80);
    continue when coalesce(k, '') = '' or coalesce(o ->> 'id', '') !~ '^[A-Za-z0-9-]{1,50}$' or coalesce(o ->> 'day', '') !~ '^\d{4}-\d{2}-\d{2}$';
    d := (o ->> 'day')::date;
    done := o -> 'done' = 'true'::jsonb;
    select id into same from public.duo_jobs
      where couple_id = c and title is not null and made_by is distinct from me and gone_at is null and duo.plain(title) = duo.plain(k) limit 1;
    if same is not null then
      update public.duo_jobs set who = 'both', day = least(day, d),
        done_at = case when done then coalesce(done_at, now()) else done_at end,
        done_by = case when done then coalesce(done_by, me) else done_by end
      where couple_id = c and id = same;
    elsif (select count(*) from public.duo_jobs where couple_id = c) < 200 then
      insert into public.duo_jobs (couple_id, id, title, who, day, made_by, done_at, done_by)
        values (c, 'j-' || me || '-' || (o ->> 'id'), k, me::text, d, me, case when done then now() end, case when done then me end)
        on conflict do nothing;
    end if;
  end loop;
end $$;

create or replace function public.duo_job_put(p_id text, p jsonb, p_say text default null) returns void language sql security invoker set search_path = '' as $$ select duo.job_put(p_id, p, p_say) $$;
create or replace function public.duo_jobs_bring(p_done text[], p_own jsonb) returns void language sql security invoker set search_path = '' as $$ select duo.jobs_bring(p_done, p_own) $$;
revoke all on function duo.job_put(text, jsonb, text), duo.jobs_bring(text[], jsonb), public.duo_job_put(text, jsonb, text), public.duo_jobs_bring(text[], jsonb) from public, anon;
grant execute on function duo.job_put(text, jsonb, text), duo.jobs_bring(text[], jsonb), public.duo_job_put(text, jsonb, text), public.duo_jobs_bring(text[], jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
