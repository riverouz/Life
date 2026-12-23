-- One flexible table for everything newer than the core book: body measurements,
-- the mood journal, drinks, cravings, gratitude lines, the letter to future me,
-- preferences and so on. `kind` names what a row is; `data` holds its record.
-- Owner-only, same shape and sync cursor as the other tables.

create table if not exists public.entries (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id                 text not null check (char_length(id) between 1 and 80),
  kind               text not null check (kind ~ '^[A-Za-z][A-Za-z0-9_-]{0,31}$'),
  day                date,
  data               jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 32768),
  deleted            boolean not null default false,
  updated_at         timestamptz not null default now(),
  server_updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'entries_touch') then
    create trigger entries_touch before insert or update on public.entries
      for each row execute function public.touch_server_updated_at();
  end if;
end $$;

create index if not exists entries_pull_idx on public.entries (user_id, server_updated_at);
create index if not exists entries_kind_day_idx on public.entries (user_id, kind, day);

alter table public.entries enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'entries' and policyname = 'own rows') then
    create policy "own rows" on public.entries for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;
