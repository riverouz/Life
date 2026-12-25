-- «البحر» and «بحر» are the same word, and so are "the moon" and "moon": two new doors in front of duo.guess and
-- duo.seal that look past the article (and a plural s) before the word goes on to the function that always kept it.
-- Only adds functions. No table, row or existing function is touched. Safe to run twice.
-- To go back: nothing to undo; phones that don't call them carry on with duo_guess and duo_seal.

-- What is left of a word without its article, its marks and an English plural.
create or replace function duo.word_core(p text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(string_agg(case when w ~ '^[a-z]{2,}[^s]s$' then left(w, -1) else regexp_replace(w, '^ال(?=..)', '') end, '' order by i), '')
  from (select i, duo.plain(x) w from regexp_split_to_table(trim(p), '\s+') with ordinality t(x, i)) y
  where w <> '' and w not in ('a', 'an', 'the')
$$;
create or replace function duo.same_word(a text, b text) returns boolean
language sql immutable set search_path = '' as $$
  select duo.plain(a) <> '' and (duo.plain(a) = duo.plain(b) or (duo.word_core(a) <> '' and duo.word_core(a) = duo.word_core(b)))
$$;

create or replace function duo.guess_near(p_game uuid, p_round integer, p_body text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); hit text;
begin
  select x into hit from public.duo_seals s, unnest(string_to_array(s.body, '|')) x
    where s.game_id = p_game and s.couple_id = c and s.round = p_round and s.user_id <> auth.uid() and duo.same_word(x, p_body) limit 1;
  return duo.guess(p_game, p_round, coalesce(hit, p_body), false);
end $$;

create or replace function duo.seal_near(p_game uuid, p_round integer, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); k text; hit text;
begin
  -- Locked first, so two phones in the same second still see each other's word.
  select kind into k from public.duo_games where id = p_game and couple_id = c and over_at is null for update;
  if k = 'meld' then
    select body into hit from public.duo_seals where game_id = p_game and round = p_round and user_id <> auth.uid() and duo.same_word(body, p_body);
  end if;
  perform duo.seal(p_game, p_round, coalesce(hit, p_body));
end $$;

create or replace function public.duo_guess_near(p_game uuid, p_round integer, p_body text) returns boolean language sql security invoker set search_path = '' as $$ select duo.guess_near(p_game, p_round, p_body) $$;
create or replace function public.duo_seal_near(p_game uuid, p_round integer, p_body text) returns void language sql security invoker set search_path = '' as $$ select duo.seal_near(p_game, p_round, p_body) $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig, p.proname nm from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'duo' and p.proname in ('word_core', 'same_word', 'guess_near', 'seal_near'))
              or (n.nspname = 'public' and p.proname in ('duo_guess_near', 'duo_seal_near')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.nm not in ('word_core', 'same_word') then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
notify pgrst, 'reload schema';
