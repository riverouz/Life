# Handoff (overnight build, stopped by request)

Read `NOTES.md` too. AGENTS.md warns this Next.js (16) has breaking changes: check `node_modules/next/dist/docs/` before touching framework APIs.

## Architecture
- Next.js 16 App Router, TS, Tailwind 4 (tokens in `src/app/globals.css`), Dexie 4 local-first, optional Supabase sync. Live: https://life-habits.vercel.app. Android shell: Capacitor (see `android/`, `app-version.json`, `.github/workflows/android.yml`).
- Every write: local first, `dirty:1`, `poke()` (`src/lib/actions.ts`). Sync engine = list of `Spec`s in `src/lib/sync.ts` (keyed user_id+id, `server_updated_at` cursor). `optional` specs are skipped while their remote table is missing.
- New features store data in the generic `entries` table (`src/lib/entries.ts`: `putEntry`, `removeEntry`, `useEntries(kind)`); fixed ids give one-per-day records (e.g. `energy-<day>`, `gratitude-<day>`). Preferences are the single entry `prefs` (`src/lib/prefs.ts`, `usePrefs`, `updatePrefs`). Device-only `photos` table exists in Dexie (v7) but has no UI yet.
- Backup/import: `src/lib/backup.ts` TABLES list (includes `entries`; photos ride along as base64 in `photos`).
- i18n: `src/lib/i18n.ts` COPY; every key needs `en` and Iraqi `ar`. Weeks start Saturday (`weekStartOf`).
- Pure, tested logic: `journey.ts` (phases, milestones, weight plan), `mascot.ts` (falcon moods, lines, `falconReact` bus), `care.ts` (sleep score, bedtime, caffeine, fasting, stretches, grooming), `breathe.ts`, `report.ts`.
- UI: `components/today/HomeHero.tsx` + `MilestoneOverlay.tsx`, `components/mascot/Falcon.tsx`, `components/care/*` (Care tab), `components/Reminders.tsx` (pings).

## Conventions
- No Prettier (it reformats whole files). Commit trailers: `Co-Authored-By` and `Claude-Session` lines like earlier commits.
- Work on branch `ccr-816edba5-dldo9w`; push `git push origin ccr-816edba5-dldo9w:main` after `git fetch origin main` (Cursor also pushes to main).
- Vercel git integration does not auto-deploy: `npx vercel deploy --prod --yes --token placeholdertoken --scope riverouzs-projects`, then verify with Playwright (curl hits a bot checkpoint).
- Tests: `npx vitest run` (119 pass). Pre-existing eslint `set-state-in-effect` errors in 4 files are not new.
- Never commit secrets; the signing keystore lives only in gitignored `android-signing/`.

## Done tonight (all live)
Redesign tokens/fonts/cards; nav = Today, Progress, Workout, Body, Care (+ gear to Settings); falcon mascot with reactions and groom outfit in final week; home hero with countdown, journey bar, weight pace and weekly target; milestones 100/50/30/7/1/0 with confetti; Care tab: water bottle, supplement shelf, sleep score + wind-down, mood journal with tags + chart, cravings timer, breathing, tea/coffee with cutoff, stretch break, energy, gratitude, weekly report (Today on Fridays + Care), water/bedtime reminders.

## Needs the owner
- Apply `supabase/migrations/20261216000000_entries.sql` to project `inzpmviywztnhuvmxbor` (MCP tools here only saw another project). Until then entries stay local.
- New APK for native haptics (`@capacitor/haptics`) and any widget; `app-version.json` still 6 (bump to 7 to show the in-app "update ready" card). GitHub Actions signing secrets are still missing.

## Next, in order
1. The owner wants a much bolder visual redesign ("dramatic, premium, depth, strong color identity, falcon front and center"). Current look is tokens + tinted tiles only. History, Weight, Workout and Settings still use flat cards; Settings is a long flat list that needs grouping.
2. Daily-use leftovers: progress photos with before/after (use `photos` table, resized JPEG), body measurements, meal photos, Ramadan/travel/quiet/final-week switches in Settings (prefs fields exist, no UI or effects on the todo list yet), fasting UI, portion guide + lighter Iraqi dishes, grooming (logic in `care.ts`), wedding-day timeline, letter to future me (unlock wedding morning), month calendar by completion, steps display.
3. Badges/"nest" for the falcon, year-in-review after the wedding, Android home-screen widget.
