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

## Where things live (after the Dec 11 overnight)
- Today: `HomeHero` (tap the big number for other units, tap Saqr to poke him, Share picture), `ChallengeCard` (weekly challenge, entries kind `challenge`), `RamadanCard` (offers Ramadan mode around Ramadan 1448 via `lib/hijri.ts`), `WhatsNew` (once, id `whatsnew-2026-12-11`).
- Care tabs (fuel/mind/sleep/groom): supplement shelf with supply (`lib/supply.ts`, kind `stock`), sleep chart, sleep sounds (`lib/sounds.ts`, WebAudio), wedding speech (`components/care/Speech.tsx`, kind `speech`), letter, timeline, grooming.
- Body tabs (weight/photos/tape): body fat (`measures.ts navyBodyFat`), suit fitting (`lib/suit.ts`, kind `suit`).
- Progress: Nest badges (`lib/badges.ts`), year in review.
- Android (app-version.json = 10, release android-10): `CountdownWidget` + `WidgetPlugin` ("LifeWidget": update, shareImage, takeLaunch), launcher shortcuts (`res/xml/shortcuts.xml`, actions `app.lifehabits.QUICK_*`, handled by `components/QuickLaunch.tsx`), night and gold icon and splash (rendered from the Falcon SVG).
- Every native change needs a bump in `app-version.json`; CI publishes `android-N` once.
- Later additions: `BedtimeNudge` + `NightTint` (`care.ts pastBedtime`, pref `nightTint`), `TomorrowCard` (`lib/tomorrow.ts`, after 6 PM), `HeavyDaysCard` (`care.ts heavyStretch`), worry box (`care/Worry.tsx`, kinds `worry` and `worry-gone` for the badge), `history/FlightPath.tsx` (`lib/flight.ts`), Ramadan tips (`tips.ts RAMADAN_TIPS`), supplement timing (`lib/suppTips.ts`), chime on all habits (`lib/chime.ts`), pref `myName` for the greeting, Hijri date on the poster (`hijri.ts hijriLabel`).
- Then: weight plateau card and kilos-as-things (`weightTrend.ts plateau`, `lostAsThing`), feast plan (`care/Food.tsx FeastCard`, kind `feast`, explains the scale for two days), New Year card for the wedding year (`journey.ts weddingYearStarting`, kind `promise`, also shown in the year review), speech pace (`speech.ts paceOf`), four more weekly challenges, gym hints and set summaries in Arabic, RTL and Iraqi wording fixes.
- After that: first-open welcome (`today/Welcome.tsx`, `prefs.seen` holds `welcome`; Settings > You can replay it), nerves card, dance practice (kind `dance`, `lib/dance.ts`, also in the weekly report), sick-day button on low moods (sets away for today), hero sky by hour (`data-sky` on the hero), Saqr flies in on the first open of the day, journal question of the day, a month ago card (`lib/onThisDay.ts`), Arabic names for starter supplements and machines everywhere, reminder notifications in the app language.
- Back button: `useBackClose` in `components/ui.tsx` pushes a history entry (`lifeSheet`) while a sheet, the poster or a milestone is open, so back closes it; links inside sheets use `SheetLink`/`leaveSheet` so the entry comes off before navigating. In the Android app this works with the default back key (no @capacitor/app needed).
- Safety nets: `app/error.tsx` and `app/not-found.tsx` (Saqr, both languages); `components/Safe.tsx` wraps each optional card on Today and Care so one broken card hides itself; `t()` falls back to English, then the key, instead of throwing; `lib/i18nCoverage.test.ts` checks every key built at run time, Western digits and no Persian letters.
- Offline: `public/sw.js` keeps every screen (test in `lib/serviceWorker.test.ts`; add new routes to `PAGES` and bump `VERSION`).
- Backups carry photos as base64 under `photos`; restore adds each photo once by id.
- Month recap on the 1st to 3rd (`today/MonthRecap.tsx`, `lastMonth` in `lib/report.ts`). Welcome asks today's weight (optional) and uses it as `startWeightKg` when there are no weigh-ins.
- Typed numbers go through `lib/num.ts` (`readNum`, `normalizeNum`), so Arabic and Persian digits and a comma or ٫ decimal work in every number field and the sign-in code.
- Settings > Day suggests a water goal from the latest weight (`lib/waterGoal.ts`, about 35 ml per kg, 2 to 4.5 L).
- `app/global-error.tsx` covers a crash in the root layout with its own inline styles.
- Hero bubble nudges (`mascot.ts heroNudge`), confetti when every row is done (`today/DayDone.tsx`, once a day), seven quick taps on Saqr for a barrel roll.
- `heroNudge` also has a summer-afternoon water line (June to September) and stays quiet about water and coffee while fasting (`prefs.ramadan` or a Ramadan date); the water row adds "N behind" from `waterGoal.ts waterBehind` (8 AM to 8 PM pace), also off while fasting.
- Units in Arabic come from i18n (`unit.kg`, `unit.cm`, `unit.min`, `unit.l`); never hard-code "kg" in a component.
- Light theme: tone colours and gold are deep enough for 4.5:1 text; `.night`, `.banner`, `.page-hero` and `.sheet-hero` stay dark in both themes, so they get the bright night gold back. `theme.ts` sets the browser bar colour from the app theme.
- Today's date line shows the Hijri day (`hijri.ts hijriShort`). A global reduce-motion rule at the end of `globals.css` stops loops and slides.

## Left for later
- Wedding prep checklist (user said later), prayer-time anchors (skipped on purpose).

## Plan
Everything in the overnight list is done (see above). Only the two items under "Left for later" remain.
- Sleep from the watch: a sleep of 3h+ counts as a night even if it ends after 3 PM (up to 8 PM); short ones after 3 PM stay naps. Re-reads every 3 min at most, and every 5 min while Life stays open. The sleep sheet on Today now says why last night is missing (not connected, sleep not allowed, Health Connect has nothing, or only older nights) with one button to fix or read again. Permissions are rechecked on every read (`checkAuthorization`), and `sleepSeen` in healthBridge keeps what the last sleep read found. Web only, no new APK.

## Speed, first paint and fewer words (Dec 11 noon)
- No `backdrop-filter` anywhere: blurred glass behind every card re-rendered on each scroll frame (about 10 fps on his Samsung). Glass surfaces use a more opaque fill instead. Keep it that way.
- The body aurora is a fixed `body::before` layer, not `background-attachment: fixed`. No `mix-blend-mode` on full-screen overlays (NightTint). No `filter` inside keyframes, no endless filter or box-shadow animations, no layout properties (margin, height) in loops.
- First paint is dark before CSS: inline `FIRST_PAINT_CSS` and `colorScheme: "dark"` in `app/layout.tsx`. The Android shell was already dark (`life_bg`, Capacitor `backgroundColor`).
- Less text: static explanatory `sub` lines on CardTitle/PageHeader and most hint paragraphs are gone; habit rows only show a streak (`🔥 n`); the hero lost its weeks line, next-milestone line, pace hint and motto. Add new text only when it carries a number or a decision.

## Design direction: a living, breathing app (Dec 11 afternoon)
The owner wants Life to feel alive and interactive, not a page to read. Keep building toward this:
- Today opens on a living sky (`HomeHero.tsx`): gradient by hour (`skyAt`), sun or moon on its arc by the real clock (`bodyAt`, checked once a minute), one star per item on today's list that lights up and joins the constellation when it's done (`constellation`), and a gold horizon glow that grows with the day's score (`--glow`). Saqr sits on the horizon (`#saqr`), leans to follow a finger dragged across the sky, and still reacts to taps (seven taps: barrel roll). Hold the big countdown number to open the live countdown poster; the share and gear buttons sit top right.
- Today's list is a deck of bold tiles (`TodoList.tsx`): the next thing up is wide, the rest two by two. Habits and supplements are held to finish (colour fills from the bottom, about 0.4 s, then a springy pop and haptic); a quick tap wobbles and, twice ever, says "Hold to finish". Water and stands fill like a glass (`counter.frac`), tap adds one, a sideways swipe takes one back. Finished items become gold coins on a shelf; hold a habit coin to undo. Keyboard and screen-reader clicks finish straight away.
- Finishing something sends a gold spark to Saqr and he reacts when it lands (`lib/spark.ts flySpark`, WAAPI, transform and opacity only).
- Performance rules for every new screen: animate only transform and opacity; at most one continuous loop on screen (Saqr's breathing), paused when the sky is off screen or the app is hidden (`data-away`); no backdrop-filter (the dock had an inline one, removed), no filter or blur; respect reduced motion (rules at the end of `globals.css`).
- Next for this direction: bring the same feel to Progress, Workout, Body and Care (bold tiles, hold or swipe in place of plain buttons, Saqr reacting), and fewer elements per screen.

## Design direction: cinema (Dec 12)
User picked "bold and cinematic". Every tab opens on a full-bleed scene: lit backdrop per tab (`data-scene`), a ghost chapter number, Saqr lit from behind, one huge condensed figure (Archivo, `--font-figure`), a short unit line. Arabic titles stay in Readex Pro.
- Styles: `src/app/cinema.css` (loaded after globals.css). Helpers: `src/lib/cinema.ts`. Components: `src/components/cinema/` (CountUp, LogFlash, TitleSequence). Scene header is `PageHeader` in `ui.tsx` (props `figure`, `unit`, `scene`, `mood`, `chapterNo`).
- Motion: opening titles once a day on Today (skipped in quiet mode, reduced motion, before onboarding; tap to skip), a curtain wipe between tabs (PageEnter), a light sweep or flare on every log (LogFlash, listens to FALCON_EVENT), lower-third toasts, a lit dock beam under the active tab, scroll parallax via `animation-timeline` inside `@supports`.
- Rules kept: transform/opacity only, no blur/backdrop-filter, reduced motion hides curtain/flash/titles. First paint is #040309.
