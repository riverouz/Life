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

## Android app (Galaxy Watch → Samsung Health → Life)

The Android app is a thin [Capacitor](https://capacitorjs.com) shell that opens
the live site, plus one native piece: read access to **Health Connect**, where
Samsung Health shares what your Galaxy Watch records. Site deploys reach the app
by themselves; a new APK is only needed when the shell changes (a new Health
Connect permission, a plugin, a Capacitor upgrade).

**One-time setup on GitHub** (so every build is signed with the same key; without
it Android won't install an update over the old app):

1. Repo → Settings → Secrets and variables → Actions → *New repository secret*:
   - `ANDROID_KEYSTORE_BASE64`: the contents of `ANDROID_KEYSTORE_BASE64.txt`
   - `ANDROID_KEYSTORE_PASSWORD`: the contents of `ANDROID_KEYSTORE_PASSWORD.txt`
2. Keep `life-release.jks` and its password somewhere safe (a password manager).
   Lose it and the next update means uninstalling, which wipes the app's local data.

After that, a push to `main` that changes `app-version.json` builds a signed APK
and publishes it under **Releases** (`.github/workflows/android.yml`). Without the
secrets the workflow only checks that it compiles.

**On the phone, once:**

1. Install the APK from the latest release (allow "Install unknown apps" for your browser).
2. Move your data across by signing in: the app keeps its own storage, separate
   from Chrome. Sign in first in Chrome (Settings → Backup & sync → email → 6-digit
   code) so your data goes up, then the same way in the app so it comes down.
   From then on both stay in step.
3. Samsung Health → ⋮ → Settings → **Health Connect**: let Samsung Health share
   sleep, exercise, steps, heart rate and weight.
4. Life → Settings → **Galaxy Watch** → *Connect*, and allow the five items.

**What it does with the data** (`src/lib/health.ts`, tested):

- **Sleep** → last night's hours (asleep time, awake stages left out).
- **Watch workouts** → a timed set on the matching machine (a treadmill run joins
  your Treadmill; walks, runs and rides get their own tile).
- **A walk after the 12 PM pill** (a walking workout, or 600+ steps in one hour,
  within 4 hours of the habit's time) → ticks that habit.
- **Weight** from a Samsung scale → the weight log.
- **Steps** and **resting heart rate** → shown on Today, kept on the phone only.

It reads when the app opens or comes back (at most every 10 minutes), looking
back 30 days the first time. It only fills empty days: anything you typed,
changed or cleared stays as you left it, and it never writes to Samsung Health.

**Updates:** the app tells you itself. The shell appends `LifeAndroid/<version>`
to its user agent; when that's lower than `app-version.json`, Today shows a "New
app version ready" card linking to the latest release (sign in to GitHub on the
phone, since the repo is private). To ship a native change: bump the number in
`app-version.json` in the same commit; the build publishes it, the site asks for it.

**Building by hand:** Node 24, JDK 21, Android SDK 37, then
`npx cap sync android && cd android && ./gradlew assembleRelease` with
`LIFE_KEYSTORE_PATH` and `LIFE_KEYSTORE_PASSWORD` set.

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
    health.ts           Health Connect records → sleep, sets, walk tick (pure, tested)
    healthImport.ts     writes an import without overwriting you (tested)
    healthBridge.ts     the only file that talks to Health Connect (Android app only)
public/sw.js            service worker: app opens and logs with no signal
android/, native/www/   the Capacitor shell; capacitor.config.ts points it at the live site
```
