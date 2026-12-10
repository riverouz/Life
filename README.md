# Life

A tiny, calm habit & health tracker PWA. One tap to log. Never miss twice.

- **Plan, data model, screens, v2 design:** [`docs/PLAN.md`](docs/PLAN.md)
- **Database schema:** [`supabase/migrations/`](supabase/migrations)

Stack: Next.js 16 (App Router) · TypeScript · Tailwind 4 · Dexie (IndexedDB, offline-first) · Supabase (auth + backup/sync).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # streaks, local actions, sync engine
npm run build      # production build (service worker only runs in production)
```

The app works fully **without** Supabase: everything is stored on the device.
Supabase adds backup and multi-device sync.

## Turn on sync (Supabase), once

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor** → run each file in `supabase/migrations/` in order
   (or `supabase db push` with the CLI).
3. **Authentication → Emails → Magic Link template**: make the email show the
   code by including `{{ .Token }}`, e.g. `Your Life code: <b>{{ .Token }}</b>`.
   The app signs in with a 6-digit code, not a link, because on iPhone a link
   opens in Safari instead of the installed app.
4. **Project Settings → API**: copy the URL and the publishable (anon) key into
   `.env.local` (see `.env.example`).
5. Sign in once from **Settings → Backup & sync**, then switch off
   **Authentication → Sign In / Providers → Allow new users to sign up** so nobody else can.

## Deploy (Vercel)

1. Import the repo in Vercel (framework: Next.js, no extra config).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as environment variables.
3. Deploy, open the URL on your phone:
   - **iPhone:** Safari → Share → *Add to Home Screen*.
   - **Android:** Chrome → menu → *Install app*.

## How it's put together

```
src/
  app/                  routes: / (Today), /history, /weight, /workout, /settings, manifest
  components/           screens + UI (bottom sheets, heatmap, weight chart)
  lib/
    db.ts               Dexie schema: the local source of truth
    actions.ts          every write (local first, marks rows dirty)
    streaks.ts          streaks + "never miss twice" (pure, tested)
    dates.ts            calendar days in Asia/Baghdad
    sync.ts             pull-then-push sync with Supabase, newest edit wins
    insights.ts         weekly summary + mood-vs-habits (pure, tested)
    backup.ts           export / restore JSON, newest row wins
    workouts.ts         set summaries, prefill + "try +2.5 kg" hint (pure, tested)
    weightTrend.ts      7-day average, waist tape, wedding-day estimate (pure, tested)
    celebrate.ts        streak milestones (pure, tested); toast.ts shows them
    restTimer.ts        rest timer that survives closing the sheet
public/sw.js            service worker: app opens and logs with no signal
```
