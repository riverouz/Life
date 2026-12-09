-- Times and how often, plus the reminders switch.
-- Safe to run after 20261208000000_init.sql. Adds columns only.

alter table public.habits
  add column remind_at text,
  add column frequency text not null default 'daily',
  add column every_n int not null default 1,
  add column days text not null default '0123456';

alter table public.habits
  drop constraint if exists habits_frequency_check;
alter table public.habits
  add constraint habits_frequency_check check (frequency in ('daily', 'interval', 'days'));

alter table public.habits
  drop constraint if exists habits_every_n_check;
alter table public.habits
  add constraint habits_every_n_check check (every_n between 1 and 30);

alter table public.settings
  add column reminders_enabled boolean not null default true;
