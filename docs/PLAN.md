# Life — plan

A tiny, calm habit and health tracker. Built for one person, one thumb, and a
wedding in March 2027.

**Design rule zero:** if logging something takes more than one tap, it's a bug.

---

## 1. Principles

| Principle | What it means in the app |
|---|---|
| Starting is tiny | Opens straight to **Today**. No onboarding, no login wall. Two habits, pre-filled. |
| One tap to log | Habits, water, supplements: one tap each. Weight: one sheet, pre-filled with last value, ± buttons. |
| Never miss twice | Missing a day is normal and gets a kind note. Two days in a row is flagged *gently*. No red Xs, no shame. |
| Works offline | Every write goes to the phone first (IndexedDB), then syncs to Supabase when online. |
| Not overwhelming | 4 tabs. Supplements are hidden until you switch them on. |

## 2. Screens

Bottom tab bar, 5 tabs (Workout joined in v2), thumb-reachable. Everything else is a bottom sheet.

1. **Today** (`/`)
   - Wedding countdown card (days left, % of the journey done, kg lost so far).
   - "One tiny thing" nudge: the next unchecked habit, big.
   - Habit list: big rows, tap to check/uncheck. Each shows streak + never-miss-twice state.
   - Water counter: big **+1** button, ring toward the daily goal, small undo.
   - Supplements checklist (only when enabled in Settings).
   - Quick "Log weight" button → weight sheet.
2. **History** (`/history`)
   - Calendar heatmap (month by month), colour = share of habits done that day.
   - Filter chips: All habits / a single habit.
   - Per-habit stats: current streak, best streak, never-miss-twice chain, last 30 days %.
3. **Weight** (`/weight`)
   - Line chart: daily weigh-ins + 7-day average (the honest line), optional goal line.
   - Change since start, BMI, list of entries (tap to edit/delete).
4. **Settings** (`/settings`)
   - Habits: add (with one-tap suggestions), rename, reorder, archive.
   - Supplements: on/off + manage list (whey, creatine pre-made).
   - Water: unit (glass/bottle), size in ml, daily goal.
   - Wedding date, start weight, goal weight, height.
   - Theme: system / light / dark.
   - Backup & sync: sign in with an emailed 6-digit code, sync status, "sync now".

Sheets (not routes): *Log weight*, *Add / edit habit*.

## 3. Data model

All "day" values are **local calendar dates in `Asia/Baghdad`** stored as
`date` (`YYYY-MM-DD`). A log belongs to the day you lived it, not to a UTC
timestamp. Timezone lives in settings, so it can move if you do.

Every synced table has:

- `user_id uuid default auth.uid()` + Row Level Security (`user_id = auth.uid()`).
- `updated_at timestamptz` — set by the client when the row changed.
- `server_updated_at timestamptz` — set by a trigger on every write; the pull cursor.

### v1 tables

```
settings            one row per user
  user_id              uuid PK
  wedding_date         date        default 2027-03-27
  journey_start        date        first day you used the app (progress bar start)
  height_cm            numeric     default 177
  start_weight_kg      numeric     default 105
  goal_weight_kg       numeric     null
  water_goal           int         default 8
  water_unit           text        'glass' | 'bottle'
  water_unit_ml        int         default 250
  supplements_enabled  bool        default false
  timezone             text        default 'Asia/Baghdad'

habits
  user_id, id          PK          (id is client-generated, so offline creation works)
  name                 text
  emoji                text
  kind                 text        'habit' | 'supplement'
  sort_order           int
  start_day            date        days before this are never "misses"
  archived             bool

habit_logs          one row per habit per day
  user_id, habit_id, day  PK      FK (user_id, habit_id) -> habits
  done                 bool        unchecking = done:false (syncs cleanly; no deletes)

water_logs          one counter per day
  user_id, day         PK
  count                int
  goal                 int         snapshot of the goal that day (history stays honest)

weight_logs         one weigh-in per day (re-logging the same day overwrites)
  user_id, day         PK
  weight_kg            numeric(5,2)
  deleted              bool        soft delete, so deletes sync too
```

**Supplements are habits** with `kind = 'supplement'`. Same one-tap logging,
same streaks, zero extra code paths. They're shown in their own section and only
when `supplements_enabled` is on.

**Seeded habits use fixed UUIDs**, so the phone and a laptop don't each create
their own "water bottle" habit and then sync into duplicates. (That's why the
habits key is `(user_id, id)`: fixed ids are only unique per person.)

### v2: built

- **Mood** (`mood_logs`, 1–5, one tap), **sleep** (`sleep_logs`, hours for the
  night ending that morning), **meals** (`meal_logs`, breakfast/lunch/dinner ×
  healthy/ok/bad). Each can be hidden from Today in Settings.
- **History**: weekly summary (Sat–Fri) and a mood & habits card (two aligned
  strips on one time axis, plus "mood on days you did X vs didn't").
- **Backup**: export/restore a JSON file; restore keeps the newer copy of every row.
- Schema: `supabase/migrations/20261209000000_checkins.sql`.
- **Workout log** (`/workout`): one-tap machine setup from suggestions, then
  tap a machine → sheet prefilled with last time's weight × reps (or minutes
  for cardio) → "Add set". Rest timer (90 s, +30 s, skip, vibrates), a gentle
  "try +2.5 kg?" once every set of the last session hit 12+ reps, a per-machine
  progress sparkline, and a "new best" banner. A day with any set is a
  workout day: no start/stop ceremony. Schema:
  `supabase/migrations/20261210000000_workouts.sql`.

  ```
  machines      (user_id, id) PK, name, emoji, kind ('strength'|'cardio'), sort_order, archived
  workout_sets  (user_id, id) PK, day, machine_id → machines, at, reps, weight_kg (0 = bodyweight), minutes, deleted
  ```

  There is deliberately no `workouts` table: grouping sets by day *is* the
  session, so there's nothing to forget to "finish".
- **Further upgrades**: streak milestone + "all done" toasts; a wedding-day
  weight estimate from the last 4 weeks of 7-day averages (shown only when the
  trend is genuinely down, capped at the goal weight); workouts and week-vs-week
  weight in the weekly summary; workouts in the mood comparison and day detail.
- **Waist tape** (`waist_logs`): one measurement a day on the Weight screen,
  same soft-delete sync as a weigh-in. The scale wobbles; the tape is the
  slower number. Once a week is enough. It shows up in the week summary only
  after you have measured. Schema: `supabase/migrations/20261215000000_waist.sql`.

### Schedules and reminders (built locally)

Each habit can have a time and a schedule: every day, every N days, or certain
weekdays. Off days are not misses. The phone pings at that time while Life is
open and notifications are allowed. A server push (Vercel Cron + Web Push) is
still the piece that rings the phone when the app is fully closed.

### Galaxy Watch (built)

An Android app (Capacitor shell around the live site) reads Health Connect, which
Samsung Health fills from the watch: sleep, exercise sessions, steps, resting
heart rate and weight, read-only. Imports land in the existing tables (sleep,
sets on cardio machines, the after-pill walk habit, weights); steps and resting
heart rate stay on the phone in `meta`. No schema change. Imported workout sets
get a UUID derived from the Health Connect record id, so re-imports never
duplicate. The watch fills gaps only; anything typed, edited or cleared wins.

### v2: still to build

Every v2 log is also keyed by `(user_id, day)` or a client UUID, uses the same
`updated_at` / `server_updated_at` columns, and plugs into the same sync loop by
adding one entry to the table registry. No schema changes to v1 needed.

```
reminders           id, habit_id null, time_local 'HH:MM', days_of_week int[], enabled
push_subscriptions  id, endpoint, p256dh, auth, user_agent
```

- **Web Push while the app is closed:** a Vercel Cron (or Supabase scheduled
  function) every 15 min sends to `push_subscriptions`. iOS needs the PWA
  installed (16.4+). Times and which days already live on each habit.

## 4. Offline + sync

```
 tap ──► IndexedDB (Dexie) ──► UI updates instantly (live queries)
              │  row marked dirty=1
              ▼
         sync loop (on start, on reconnect, after writes, every 60 s)
           1. pull: rows where server_updated_at > cursor ──► IndexedDB
                    (unless this device has a newer unpushed edit)
           2. push: upsert dirty rows ──► Supabase ──► mark clean
```

- The phone is the source of truth for the UI. Supabase is the backup and the
  bridge between devices.
- Conflicts: newest `updated_at` wins, per row. Seeded defaults are stamped
  1970, so a brand-new phone never overwrites your real settings. For one
  person, that's the right amount of cleverness.
- Signed out? Everything still works locally. Signing in later uploads it all.
- The service worker caches the app shell + JS so it opens with no signal.

## 5. Auth

Supabase email **6-digit code** (not a magic link). On iPhone, magic links open
in Safari, not in the installed PWA, so the session would end up in the wrong
place. A code you type into the app keeps you signed in where you actually use it.

After you create your account, turn off new sign-ups in Supabase
(Authentication → Sign In / Providers → "Allow new users to sign up"). RLS
already keeps strangers out of your rows; this keeps them out of the building.

## 6. Build steps

1. Plan + schema (this file, `supabase/migrations/`).
2. Local data layer: Dexie DB, Baghdad dates, streak logic, tests.
3. Screens: Today, History, Weight, Settings.
4. Supabase auth + sync, PWA manifest, icons, service worker.
5. Deploy to Vercel.
