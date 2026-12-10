-- App language. Arabic turns the phone's layout right to left.

alter table public.settings
  add column if not exists language text not null default 'en';

alter table public.settings
  drop constraint if exists settings_language_check;
alter table public.settings
  add constraint settings_language_check check (language in ('en', 'ar'));
