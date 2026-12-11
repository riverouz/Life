# Life: working notes

## Architecture
- Next.js 16 App Router, Tailwind 4 tokens in `src/app/globals.css`, Dexie local-first, optional Supabase sync (`src/lib/sync.ts` Specs).
- Every write: local first, `dirty:1`, `poke()`. New data goes in the generic `entries` table (`src/lib/entries.ts`: `putEntry`, `removeEntry`, `useEntries(kind)`); preferences are one entry (`usePrefs`, `updatePrefs`).
- i18n: `src/lib/i18n.ts` COPY, every key needs `en` + Iraqi `ar`.
- Pure logic lives in `src/lib/*.ts` with tests: `journey.ts` (milestones, weight plan), `mascot.ts` (falcon moods/lines/bus), `care.ts` (sleep score, bedtime, caffeine, fasting), `breathe.ts`.
- UI: `components/today/HomeHero.tsx`, `components/care/*`, `components/mascot/Falcon.tsx`.

## Conventions
- No Prettier. Commit trailer: Co-Authored-By + Claude-Session line. Push: `git push origin ccr-816edba5-dldo9w:main`, then deploy `npx vercel deploy --prod --yes --token placeholdertoken --scope riverouzs-projects`.
- Run affected tests while building; full suite once before each push.
- `entries` table needs `supabase/migrations/20261216000000_entries.sql` applied remotely.

## Plan (overnight, reduced scope)
Done: redesign tokens, falcon, countdown + milestones, weight pace, water bottle, supplement shelf, sleep score, cravings.
Left tonight: mood journal (tags + chart), reminders (water/bedtime/supplements), Friday weekly report. Then stop and report.
Later: photos, measurements, modes (Ramadan/travel/final week UI), fasting UI, portions/dishes, grooming, timeline, letter, year review, badges, widget, APK bump to 7.
