-- Some kinds are written in two words (mealName), and the first rule only took small letters.
alter table public.entries add constraint entries_kind_ok check (kind ~ '^[A-Za-z][A-Za-z0-9_-]{0,31}$');
alter table public.entries drop constraint if exists entries_kind_check;
