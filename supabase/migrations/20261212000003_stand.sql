-- How often the phone asks you to stand up. 0 means off.
-- Adds a column only.

alter table public.settings
  add column if not exists stand_every_min int not null default 0;

alter table public.settings
  drop constraint if exists settings_stand_every_min_check;
alter table public.settings
  add constraint settings_stand_every_min_check check (stand_every_min in (0, 45, 60, 90));
