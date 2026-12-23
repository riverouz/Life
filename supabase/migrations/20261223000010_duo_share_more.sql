-- The log shares everything it takes, so me_set knows more switches: food (meal photos go under the
-- lid by themselves), drinks, waist, stand and energy. "asked" says this person has answered the question.
-- Nothing else changes: private until turned on, and turning one off still takes back the days shown.
--
-- To go back, run the me_set in 20261223000000_duo.sql again. It only differs in this list:
--   ('steps','sleep','water','workout','mood','weight','habits')

create or replace function duo.me_set(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid := duo.need_couple(); k text; s jsonb;
begin
  if p ? 'wedding_on' then
    update public.duo_couples set wedding_on = (p ->> 'wedding_on')::date where id = c;
  end if;
  update public.duo_members set
    name = coalesce(nullif(trim(p ->> 'name'), ''), name),
    role = coalesce(p ->> 'role', role),
    lang = coalesce(p ->> 'lang', lang)
  where user_id = auth.uid();
  if p ? 'share' then
    select coalesce(jsonb_object_agg(e.key, true), '{}'::jsonb) into s
      from jsonb_each(p -> 'share') e
      where e.value = 'true'::jsonb and e.key in ('steps','sleep','water','workout','mood','weight','habits',
        'food','drinks','waist','stand','energy','asked');
    update public.duo_members set share = s where user_id = auth.uid();
    -- Turning something off takes back the days already shared.
    update public.duo_days d set data = coalesce(
      (select jsonb_object_agg(e.key, e.value) from jsonb_each(d.data) e where s ? e.key), '{}'::jsonb)
      where d.user_id = auth.uid();
  end if;
end $$;
