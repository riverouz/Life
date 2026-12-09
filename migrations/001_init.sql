create table profiles (
  owner text primary key,
  preferred_name text not null default '',
  height_cm numeric,
  start_weight_kg numeric,
  start_weight_on date,
  goal_weight_kg numeric,
  wedding_on date,
  desk_hours numeric,
  fuel_on boolean not null default false,
  meals_on boolean not null default false,
  sleep_on boolean not null default false,
  gym_on boolean not null default false,
  created_at timestamptz not null default now()
);

create table checkins (
  owner text not null,
  habit_slug text not null,
  day date not null,
  done boolean not null,
  primary key (owner, habit_slug, day)
);

create index checkins_owner_day on checkins (owner, day);

create table weights (
  owner text not null,
  day date not null,
  kg numeric not null,
  primary key (owner, day)
);

create table fuel_logs (
  owner text not null,
  day date not null,
  protein boolean not null default false,
  creatine boolean not null default false,
  swap_done boolean not null default false,
  primary key (owner, day)
);

create table sleep_logs (
  owner text not null,
  day date not null,
  hours numeric,
  screens_down boolean not null default false,
  lights_low boolean not null default false,
  bedtime_kept boolean not null default false,
  note text not null default '',
  primary key (owner, day)
);

create table machines (
  id text primary key,
  owner text not null,
  name text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index machines_owner on machines (owner, created_at);

create table workouts (
  id text primary key,
  owner text not null,
  day date not null,
  label text not null,
  minutes integer not null,
  note text not null default ''
);

create index workouts_owner_day on workouts (owner, day);

create table journal (
  owner text not null,
  day date not null,
  body text not null default '',
  primary key (owner, day)
);
