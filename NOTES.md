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

## The two characters (Dec 23)
- They are flat drawings and stay that way: he turned down a 3D version. `BeanShape` in `components/us/Bean.tsx` is the drawing; `components/us/pea/draw.ts` repeats it line for line on a canvas so it can bend. Change a shape in both.
- `pea/`: `pea.ts` (one character: `LOOKS`, gestures `MOVES`, springs, touch), `shows.ts` (`Solo`, and `Duet` for the two together), `stage.ts` (one clock for the page; pauses off screen, slows down at rest, never paints when switched off, where the drawing itself shows), `moments.ts` (turns changes in the store into something they act out, and passes pokes live between the phones).
- `left`/`right` and `faces` on `Duo` are screen sides, so swap them for Arabic.
- His phone has animations turned off, so the characters ignore `prefers-reduced-motion`; `lib/peas.ts` (Settings, "The two characters move", kept on the phone) is their only switch. Mark anything that belongs to them with `u-live`: the reduce-motion rules skip it.
- `app/motion.css` holds how the screens move and nothing about how they look. Only transform and opacity, about a third of a second at most.

## The log (Dec 23)
- Everything is entered on one screen: the plus in the bar, `components/us/log/Log.tsx`, opened with `openLog(at?, day?)` from `lib/log.ts`. Me, the full day, reminders, the widget and links only show numbers and lead there. Never add a second form for something the log takes; a new number is one more `Num`.
- `Num` (`log/Stepper.tsx`): big minus and plus, hold to run, saved at once. A number that isn't logged yet is the last one, shown faintly; tapping it keeps it. One Undo takes back the whole run of taps (`undoable`).
- Rare things (tape, workout, journal, other drinks, craving, feast, body photos) sit at its foot (`log/More.tsx`). Plan's gym tab sets up machines and shows past sessions; sets are entered in the log.
- A meal is a photo (`lib/plates.ts`): kept on the phone and, when `share.food` is on, sent under the lid after the six seconds Undo has. With no signal it goes at the next open. A photo alone counts as a logged meal (`useMealsLogged`).
- Sharing: `SHARE_KEYS` and `dayOf` in `lib/duo/share.ts`, numbers only, from the day this phone first shared (`life-share-since`). `share.asked` means the person has answered `AskShare`. Journal text, body photos and earlier days never leave.
- The database accepts only the switches named in `duo.me_set` (last changed in `20261223000010_duo_share_more.sql`), so a new one needs a migration too.

## The wedding list and voice messages (Dec 23)
- One list for both. The sixteen ready-made jobs stay in `lib/checklist.ts`; table `duo_jobs` holds only what the two changed about them, and jobs of their own (id `j-...`). `lib/jobs.ts` turns either that or one phone's own list into the same `Job[]`, and every screen reads it through `useJobs()`. `putJob` writes (it waits for a signal like the chat does). Job names are nouns, so they fit whoever the job belongs to.
- `who` is a seat (0, 1) or both, never an account, so moving to a new phone changes nothing.
- Each phone's own list comes in once per pair (`bringJobs`, marked in the entry as `brought`); the same words on both phones make one job for both. `keepJobs` puts it back on unpairing. Haircuts, beard and fittings never leave the phone.
- A voice message is a post of kind `voice` with its file path in `photo`, in the same private bucket, so the read rule, unsending and the daily tidy cover it. `lib/duo/voice.ts` records and plays, `us/Voice.tsx` is the button, the bar and the bubble. Android build 16 is the first that may ask for the microphone.
- Tabs stay in memory when you leave them: an effect's cleanup must also put its state back.
- `20261223000020_duo_jobs.sql` has to be in the database BEFORE a site that reads `duo_jobs` goes live, or every phone looks offline.

## The album and the garden (Dec 23)
- Garden: `lib/duo/garden.ts` works out one spot per day from the first flower to the wedding, so both phones draw the same one; `components/us/Garden.tsx` draws it in the scene, behind the characters. A flower is a day in `duo_blooms`, which either phone can read only once both have said "I logged" (`lib/duo/bloom.ts`, never what; what the watch filled in doesn't count).
- Album: `lib/duo/album.ts` gathers opened plates, opened answers and drawings whose word is out, straight from what both may read. Nothing sealed, no journal, no body photos. Chat photos only while both have said yes. Overlays `album` and `week` in `components/us/Album.tsx`, styles in `app/album.css`.
- On Friday and Saturday the album's tile on home turns into the week for two. The one-person `WeekStory` then no longer opens by itself, it stays in Progress.
- `store.ts` reads `duo_blooms`, so migration `20261223000030` has to be in place before this goes live.
- A flower opens its day (`components/us/Day.tsx`, overlay `day`): a tap on the scene finds the nearest head (`flowerAt`), and one of the two characters always gets the tap first. A day without a flower shows a sprout and never says who didn't log.
- Kinds of flowers come from the server (`duo_garden()`): kebab, same answer, a finished game, plates, in that order, and only from what is already open to both. Kebab goes by the dish's name; `tellDishes()` sends my name for my plate along with it, only while my meals are shared.
- Lines and hearts are `duo_marks`, one row per seat and day. Chat photos are `duo_album` (who said yes) and `duo_album_out` (taken out; they stay in the chat).
- The wedding book: `lib/duo/book.ts` lays out and draws A5 pages on a canvas, `lib/pdf.ts` writes the file by hand, `lib/saveFile.ts` hands it over. The Android app needs `LifeWidget.shareFile({name, mime, data, first, last})`, base64 in pieces; without it the book can be read in the app but not saved.
- All of this needs migration `20261223000031` in place first: a missing table stops every refresh.

## The screens (Dec 23)
- Order of the stylesheets matters: `us.css`, `log.css`, `album.css`, `screens.css`, `inner.css`, `motion.css`, the later ones named below, and `feel.css` last. Prefixes in `screens.css`: `n-` home, `b-` the two of them in bars, `l-` log, `p-` Me, progress and plan, `g-` games.
- Home follows the day: `lib/duo/now.ts` picks what leads (sleep, the plate, the question); `us/Now.tsx` draws it. The sky has four parts of the day.
- `us/Both.tsx`: her bars in yellow, his in blue, mirrored. Weight and waist are plain numbers, never a race.
- Log: what is done before it opens is small, and nothing moves under a finger. `lib/logUse.ts` keeps what is used most in reach.
- Me: `us/me/` (week of dots from `lib/weekGrid.ts`, the weight road, the nights). Plan opens on five areas (`care/PlanHub.tsx`).
- Games: `games/Table.tsx` seats them across a table, and the half whose turn it is lights up. Draw, same word and tug have stages of their own in `boards.tsx`.
- `rooms.css` (after `screens.css`): `y-` the games list, `d-` the duel, `r-` the goals road (`lib/duo/road.ts` measures it), `s-` settings, `c-` what the two did inside the chat.
- Night: indigo surfaces, violet for her, blue for him. No brown or brick; yellow is for things that shine.
- He uses large text (1.5x) and has animations off: every state must read from a still picture at 384 px.

## Moving around, messages, updates (Dec 23)
- Back: `lib/back.ts`. `useBackClose` registers every open screen; back closes the newest, then a main tab leads home, any other page to the one before it, and only home leaves Life. From build 16 the shell asks `window.__lifeBack()` (`MainActivity.java`) and the site tells it through the `LifeBack` plugin whether there's anything to do; the page history then holds pages only. A new overlay must use `Over`, `Pan`, `Sheet` or `useBackClose`; stages inside one pass `step`.
- Anything typed and not sent uses `useDraft` (`lib/drafts.ts`), so leaving never loses it.
- `components/Nav.tsx` keeps the place (page, scroll, open screen, `lib/place.ts`) for an hour, for when Android closes Life or an update reloads it.
- Updates: `scripts/version.mjs` stamps `sw.js` with the commit on Vercel, `lib/updates.ts` looks for a new one and moves to it when Life is hidden, between two pages, or left alone. The service worker serves pages and the pieces Next asks for from its own version first.
- Without a signal: `later()` in `duo/store.ts` queues a server call and shows it at once; chat posts wait in the same outbox. Games still need the server for each move.
- Pushes: `useAskOnce` brings Android's question by itself; a refusal leads the button to Android's settings (build 16). `us/News.tsx` shows a message that arrives while another screen is open. `duo-push` names the landing spot (`?go=`), `DuoSync` opens it after closing what was open.
- The shell's `LifeWidget.shareFile` takes a PDF in base64 pieces. The microphone is allowed for Life's own site; Android asks at the first recording.
- Plugins reached through `Capacitor.Plugins` return a handle, not a promise, from `addListener` until Capacitor's library loads: use `listen` (`lib/shell.ts`).
- `e2e/` plays the real shell on an Android emulator in GitHub Actions ("On a phone", started by hand only since Dec 26, to save minutes; so is "Reminders on a phone", and "Android app" builds by itself only on main). It uses one kept pair of test accounts, because the server allows 12 new phones a day.

## The big moments (Dec 23)
Styles in `src/app/moments.css` (prefixes: h- hill, t- plates, e- envelopes and the pile, f- game end).
- The hill: `lib/duo/build.ts` says what stands on the hill by days left (from 100 days: poles, wire, a bulb every second day, chairs, cake, gifts, guests). `us/Wedding.tsx` draws it, `pea/crowd.ts` moves the guests. The guests' canvas sits in its own div, because `canvas[data-on] + svg` hides the drawing after it.
- Opening from a tap: `lib/grow.ts`. `Alive` remembers the last press, `Over` (in `us/parts.tsx`) opens from its card (`[data-card]`, else the pressed element) with `clip-path`, and the two characters travel from the card to the screen (`[data-pea]`). It follows Life's own switch for the characters, not the phone's setting. A screen opened by anything but a press keeps the CSS way in.
- Plates: `us/Plates.tsx`, `pea/thieves.ts`. Lids come off once per plate and phone (`lib/duo/lifted.ts`).
- The question: `us/Question.tsx` (envelopes, the pile of old answers).
- Game end: `us/games/End.tsx`, `pea/ending.ts`. It shows 1.25 s after the last move; the round button goes back to the board.
- Shows for the pair extend `Duet`: pass one to `Duo` with `as`, tell it things with `tune` and `cue`.

## More fun together (Dec 24)
- **Peas that meet** (`lib/duo/meet.ts`, `us/Meet.tsx`, `pea/meet.ts`): live event `pea` with kinds hand/clap/hug/let, nothing stored. Presence is dropped while Life is hidden, so "here" means in front of someone. On other tabs `News` shows the hand or hug, and the Home tab wears the partner's face.
- **Good night** (`lib/duo/night.ts`, `us/night/`): `duo_nights`, one row per evening and seat. The note's words are never granted; `duo_night_open` turns it into a chat post with `meta.night` once it is 3 hours old. Awake = first look after 3 hours without Life from 4 AM on, or noon (`inFront`, `wokeUp`; DuoSync opens it).
- **Cake for a job** (`lib/duo/cake.ts`, `us/cake/`): same seed for both, one try each (kept on the phone while it's half done), theirs hidden until both are in. `duo.cake_score` and `cakeScore` must stay the same sum. The loser becomes the job's `who`; level is both. Not for the suit or the dress.
- **Nothing left hanging** (`lib/duo/waiting.ts`): the bubble on Home shows what waited longest. Cron `life-duo-nudge` eats plates left alone for 12 hours (`eaten_at`; the photo stays in the album) and sends one push a day at most, two per thing, inside the hours from `duo_nudge_set`. The phones tell the server whose turn it is with `duo_waits`, because the rules of the games live in the app. Switch: Settings > Alerts > What waits for you.
- **Who knows who** (`lib/duo/know.ts`, `us/games/Know.tsx`): `duo_quizzes`, shown among the games by `quizGames` as kind `know`, so an older Life never meets a game it can't draw. The order of `BANK` decides what was asked: only add at the end, six at a time.
- Arabic counts (`countWords` in `lib/i18n.ts`, also behind `say`): one and two are words without a digit ("بعد يومين"), 3 to 10 plural, 11 to 99 accusative. A new noun goes in `AR_TRIPLES`, what describes it in `AR_ADJ`. Large numbers use `bigCount` or `numberShows`, labels `unitFor`.
- Styles in `src/app/together.css`. Going live: migration `20261224000000_duo_more_fun.sql`, then the `duo-push` function, then main.

## How it answers a finger (Dec 24)
Styles in `src/app/feel.css` (last stylesheet, prefix f-). Android build 17.
- **Switches** (`lib/feel.ts`, Settings > You > Touch, kept on the phone): moves, buzz (both on), clicks (off). Movement follows this switch and not the phone's own setting, like the characters: `html[data-moves]`, set before first paint. In code ask `holdStill()`. Without it everything stands still. Endless decoration still stops with the phone's setting.
- **Presses** (`lib/touch.ts`): one listener sinks whatever is pressed by the same few pixels, small or large, and springs it back. So no `:active { transform: scale }` in the stylesheets. A finger that scrolls away lets go without a buzz. `data-firm` on an element opts out.
- **Buzzes** (`lib/haptics.ts`): kinds, never milliseconds: tick, tap, on, off, edge, confirm, done, warn. A small one never cuts off a big one. A button that says nothing gets one from `touch.ts`. Android 17 plays them with `FeelPlugin.java`, older builds and browsers with short pulses. `lib/clicks.ts` has a sound for each.
- **Panels** (`lib/pull.ts`): `Pan` and `Sheet` are pulled down or thrown away. A finger in something scrolled, a slider, a canvas or `[data-no-pull]` keeps it. A panel closed by a choice leaves a copy that slides out.
- **Chat**: push a message towards the end of the line to reply (`lib/useSwipe.ts`).
- **Tabs** (`lib/tabs.ts`): the mark in the bar slides, and a page comes in from the side its tab is on.
- Small ones: `Roll` (numbers that turn over), `burst` (goal reached, habit ticked, job done), `useSeen` (bars grow when you get to them), pull to refresh with a character at the top edge, undo with the time left.

## The inner rooms (Dec 24)
Sheets, gym, body, food, calm, wedding tools and the day page in the shapes of the main screens. Styles in `src/app/inner.css` (just before `motion.css`, prefix i-).
- **It hangs off shared parts** (`.card`, `.bg-sunken`, `.icon-tile`, `.card-title`, `.i-btn`, inputs, `aria-pressed`, `role="switch"`), so a card needs no style of its own. Parts inside `.u` are left alone, except the older cards on the day page.
- **What lies on what**: a page is paper, a card on it mist, what stands on the card paper. In a sheet the sheet is the card: paper, with mist boxes, and `Card` has no edge. No thin borders, no gradients, no shadows. What is chosen is dark (light at night).
- **Gym**: `workout/Kit.tsx` draws the machines by their emoji (an unknown one shows the emoji). `workout/Rest.tsx` is the rest between sets: the pill empties, +30s, skip, and the last three seconds tick. It stands in the set sheet, or on top of the page once that is closed. A new best bursts.
- **Breathing and cravings** have one of the two characters in them. In, out and hold buzz differently, so it works with closed eyes.
- **Large text**: test with `text-size-adjust: 150%` on `<html>`, which is what his phone does (`--tz` reads 1.5). A bigger root font size also grows every box and shows faults he does not have.

## The chat, second round (Dec 24)
`components/us/Chat.tsx` is the page; its parts are in `components/us/chat/` (Line, Menu, Plus, Room, Event). What needs thinking and no screen is in `lib/duo/chat.ts`, with tests. Styles in `src/app/chat.css`, prefix c-, just before `feel.css`.
- **Database**: `20261224000010_duo_chat.sql` adds `duo_members.read_at` and `duo_read`, `duo_edit`, `duo_keep`. Life also runs without it: then there are no read marks, and edit and keep don't go through.
- **Read**: the other's small character stands at the last of my messages they have seen; a tick means sent. It is told only while the chat is on the screen. Both see it, there is no switch.
- **Edit** (`meta.edited`): own text, for a day, not night notes. The draft being written waits untouched. **Keep** (`meta.kept`): either of the two, for both. **Unsend** takes two taps.
- **The room** (tap the name or the glass): search in everything ever said (Arabic letters are folded: أ/ا, ة/ه, ى/ي), what was kept, all photos. A tap goes to the message, loading back if needed.
- **The end of the page is the newest message**: the writing line is sticky and last in the page, so scrolling to the end is always right, whatever its height.
- **Photos** wait in a tray (up to 10) with one line for the first. `meta.w/h` keeps their place while they load.
- **Who is who**: the pair in the database says who is the bride. `DuoSync` keeps `prefs.role` the same, so a new phone or a restore can't give her half his app.
- **Her colours**: `--accent` is her yellow for surfaces and lines, always with ink on it. `--accent-text` is for words, and is ink for her in the light. Never darken the yellow for text: that's brown. `--p-mine` is "my colour" in a chart.

## Further on together (Dec 24)
Asked for: votes, messages for later, life after the wedding, the honeymoon, clothes, habits, a better opening. **A guest list and a budget were turned down: don't build them.** Styles in `src/app/onward.css`, just before `feel.css`.
- **Database**: `20261224000020_duo_onward.sql`: `duo_members.wear`, `duo_votes`, `duo_letters`, `duo_things`, the trip on `duo_couples`, cron `life-duo-letters` (every five minutes). Life also runs without it. Going live: migration, then the `duo-push` function (`dress`, `vote_*` have words and a place to land), then main.
- **Clothes** (`lib/duo/wear.ts`, `onward/Wardrobe.tsx`): a piece is a few flat paths in the character's own coordinates, drawn by both `BeanShape` and `pea/draw.ts`. Pieces open with flowers in the garden, a month before the wedding, or once the trip has dates. Either of the two can dress either one. An id is only ever added: the database keeps it. The Android widget draws them without clothes.
- **Quick votes** (`lib/duo/vote.ts`): their pick is hidden until both are in; the database decides that, not the screen. When the two differ the peas settle it from the vote's id, the same on both phones.
- **Messages for later** (`lib/duo/letters.ts`): only the writer can read what waits. Sent by the cron as an ordinary chat post with `meta.later`; no time means 7 in the morning of the wedding.
- **Lists** (`lib/duo/things.ts`): the home, the suitcase and the bookings are one table, `list` tells them apart.
- **After the wedding**: the count turns to days married, `marks.ts` says which days are marked and what of the house stands behind the arch (first piece on day 8, last on day 365).
- **The day's small thing** (`lib/duo/mission.ts`): from the couple's id and the day, nothing stored; it is done when what it asks for is there.
- **Habits** (`us/habits/Habits.tsx`, `lib/habitMonth.ts`, `lib/habitIdeas.ts`): the one place to add, change, sort and rest a habit; the plan, the log and Me lead there, and it opens without a pair. Past days are ticked right in the month: the one exception to "what is entered goes in the log". `trueStart` moves a habit's start back over filled days, never across a gap. An idea is stored under its English name so it reads right in both languages. There is no delete, only rest.
- **The opening** (`us/Hello.tsx`, `HELLO_SCRIPT`): once per start and only to Home, in the colour of the phone's own launch screen. The script takes it away after 2.6 s whatever happens.

## Habits and health first (Dec 25)
Asked for: the app more about habits and health, with better tracking. Styles in `src/app/health.css`, just before `feel.css`, prefix v-. Nothing here needs the database.
- **The day on Home** (`us/health/HomeDay.tsx`): three rings and a pile of the day's open habits, first in the sheet. `inTurn` in `health/data.ts` decides who is on top: due by the clock, then no hour, then still ahead, then what ticks itself. The row of faces picks one. What wasn't ticked yesterday stands under it until 4 PM and opens the log on yesterday.
- **Me is the health page** (last tab, the pulse): rings with the character, `Board` (habits as tiles that fill), `Tiles` (every number with its last seven days), then the week, Journey and Plan, the app last. What Home's shelf already has isn't repeated here.
- **Rings**: habits, steps (last night on a phone with no watch) and water. What they tell isn't among the tiles.
- **A page for each number** (`us/health/Stat.tsx`, overlay `stat`): the sums are in `lib/stats.ts`, with tests. What grows until midnight leaves today out of averages. Weight and waist show where they stand, never better or worse. "Better on days with" needs five days of each kind, half the usual spread, and odds of about 1 in 100; it says two things went together, not why.
- **Looks**: `LOOK` in `health/data.ts` gives every number one icon and one colour everywhere. `told` writes it.
- **Ticks itself** (`lib/auto.ts` pure, `lib/autoRun.ts`, `health/AutoTicks.tsx`): kept in the preferences under `auto` by habit id. A hand always wins; its own tick is taken back when the number falls. It looks at today and the two days before, because a watch tells late. Such a habit is left out of the older rules by name in `healthImport.ts`.
- **Runs** everywhere on these screens come from `statsOf` (it uses `trueStart`), so two screens can't disagree.

## Evenings, a habit for two, the week as a story (Dec 25)
Asked for: the day closed in one go, habits kept together, a weekly story, reminders ticked from the notification, one health page. Styles in `src/app/rhythm.css`, just before `feel.css`: k- evening and things to do, q- a habit for two, m- the story, z- Plan's food and calm.
- **Closing the day** (`us/evening/Evening.tsx`, sums in `lib/evening.ts`): from 19:30 to 4 in the morning, which still belongs to the day before. Pages: what is open, the mood, tomorrow, the end. Which pages there are is settled when it opens. The entry `evening` marks the day as closed, and then neither the door on Home nor the reminder asks again.
- **What comes first** (`prefs.first`: a habit or a thing to do, with the days it holds for): picked in the evening for tomorrow, or at the end of the story for the week. `inTurn` puts it on top of the pile.
- **A habit for two** (`lib/duo/habits.ts`, `us/habits/Two.tsx`, `20261225000010_duo_habits.sql`): an ordinary habit on each phone under the same id. `keepShared` (called from `DuoSync`) carries ticks both ways and only what differs. Nothing of it leaves a phone before the other one said yes, and nothing about any other habit ever does. Resting it ends the sharing, unpairing too. Pings: `habit_ask`, `habit_yes`, and `habit_half` once a day at most.
- **Things to do once** (kind `task`, `lib/tasks.ts`) lie in the same pile as the habits, but the ring counts habits only. Written in the evening or on the health page, where a day, an hour or "every Monday" in the line is understood (`lib/brainDump.ts`).
- **The week's story** (`us/story/Story.tsx`, sums in `lib/weekStory.ts`): Saturday to Friday, told from Friday to Sunday on Home and any day on the health page. A page needs three days noted; fewer than two pages is no story.
- **Done on a reminder** works for habits and for things to do, on the installed app (build 12 and later) and in a browser. It waits in a queue that `QuickLaunch` applies.
- **Later on a reminder** (Android build 18, `LifeReminders.java`): beside Done on habits and things to do. It comes back after `LATER_MIN` (`lib/nativeReminders.ts`, an hour; changing it needs no new app file). If that ends in their night it comes at bedtime, or in the morning when bedtime is less than ten minutes away or past. What was put off lives in its own list on the phone, so a new hand-over (`schedule`) keeps it. `open` in that hand-over names every reminder still without an answer: what isn't in it is dropped from the list and from the shade, so never hand over before all lists are read. Checks: `RemindersTest.java` with every Android build, and `scripts/phone-reminders.mjs` on an emulator ("Reminders on a phone").
- **The day page is gone.** `/day` leads to `/me`. What only a few days a year have to say (Ramadan, the new year, heavy days, the wedding day) is `us/me/Moments.tsx`, one at a time. The countdown widget is told from Home.
- **Plan's food and calm** are pages (`care/FoodPage.tsx`, `care/CalmPage.tsx`), not lists of cards. The weekly challenge, wind-down mode and the final-week switch did nothing any more and are gone.
- **Words**: `i18n.ts` holds only what is used. Keys built at run time need their beginning in the code (`t(`dish.${id}`)`).
## The chat and the games, third round (Dec 25)
No change to the database. Styles: the end of `chat.css`, and `src/app/games.css` (prefix x-, right after it).
- **Ahead of the server** (`lib/duo/live.ts`): a text, a sticker, a heart and a move go straight to the other phone over the live line and are marked `live`. The server's own row takes their place; one it never had is gone after 12 seconds. `live` rows are never told as read. Files and drawings don't travel that way. A phone on an older Life doesn't know these events and waits for the server as before.
- **Doing** (`here.doing`): `typing` may carry `photo` or `voice`. Their message ends the typing at once.
- **Rows** (`rowsOf` in `chat.ts`): photos sent in one go are one row, up to four shown. Every photo keeps its own id, reactions and menu. `chat/Viewer.tsx` shows one at a time with the rest to either side.
- **Two taps** on a message put a heart on it, so one tap waits 240 ms before it opens the menu. Holding is still at once.
- **Reactions with an emoji** were kept but never drawn until this round.
- **Their aim** (`games/their.ts`, `useTheir`): the column, the first card, the letters being guessed, "my word is in". It belongs to one step of one game. **Faces** (`games/Throw.tsx`) fly only while both sit in the same game. Nothing of this is stored.
- **Drawing** (`games/Draw.tsx`): hints are moves (`{ round, hint, of }`) sent quietly; an older Life skips them. The lines live in a ref while a finger draws, because a quick finger is ahead of the screen. A round that ended is shown once per phone (`lifted.ts`, `draw-<game>-<round>`), all six at the end.
- **Closing a game**: whichever phone sees by the rules that a game is finished while the server doesn't know tells it (`Play.tsx`). A drawing game never closed by itself before.
- **The board never moves** with the turn: `Table` keeps the line's place.

## Faster, and fewer bugs (Dec 25)
- **Dates**: `Intl.DateTimeFormat` is costly to make on a phone. Take one from `dateFormat(locale, opts)` (`lib/dates.ts`), which keeps them. A day out of a timestamp is `localDay(iso)`, never `iso.slice(0, 10)`: until 3 AM in Baghdad that is still yesterday.
- **Duo store**: `asBefore` hands back the old rows when nothing changed, so a refresh that brings nothing new draws nothing. Keep rows immutable. The first read on the live channel isn't repeated.
- **Nothing on `<html>` per scroll or per pause**: an attribute there restyles the whole page. `MotionCalm` marks only what loops, with `data-paused`.
- **The characters nap**: at rest the stage waits with a timer until the next change instead of asking for every frame. It measures nothing while the page comes up.
- **Chat**: the last 24 lines are drawn first, the rest a moment later; `Line` is a `memo` with its own comparison (`same`), so a new thing a line shows must go in there.
- **Going back** (`lib/back.ts`): a step back takes a moment, and a tab tapped in it used to be lost. `afterStep` runs a thing once the step has landed; `Nav` clicks again by itself.
- **Around midnight**: `mealNow(today, hour)` in `duo/rules.ts` says which day and meal a photo belongs to. Never put `today` next to `slotNow` by hand.
- **Signing out**: only `leaveOnPurpose()` (the button) lets `Boot` empty the phone. A sign-in that the server ends leaves everything where it is.
- **Each character its own pace** (`pea/stage.ts`, `gapOf`): a face in a list or a sticker is always busy feeling something, so it never sets the pace for the others. While the page scrolls the small ones wait.
- **Phones with animations off** (his): the safety net sets `transition-duration: 0s`. A tiny duration made every style change on every element an animation of its own. So never wait for `transitionend`; use a timer.
- **Loops**: an endless animation on something inside an `<svg>` redraws the picture at every frame. Put it on the whole `<svg>` sheet instead (`StarSheets`).
- **The chat's end**: a ResizeObserver keeps the newest message above the bar when something grows (`resting`). The bar grows back 120 ms after the keyboard is left, so a tap on a message lands on it.
- **Reading the phone's store**: whole tables with `toArray()`, never `.each()` (a cursor asks row by row: 2 s on a slow phone). What several places want goes through `kept` in `lib/hooks.ts`, one question for the whole app. `warmDay` asks for Home's first card while Life starts.
- **Pages over a tab** live in `OverPages.tsx`, a file of its own that `Overlays` fetches after Home. Add new ones there.
- **First screenful first** (`useBelow` in `parts.tsx`): Home and the health page draw what fits the screen, and what lies under it two frames later. Put new sections of those pages inside the `below` part.
- **Narrow phones**: look at 320 px too. Under 360 px the countdown makes room for the hanger.

## What the numbers are for (Dec 25)
Asked for: better health tracking, more about habits and health. Styles in `src/app/learn.css`, just before `feel.css`, prefix hh-. Nothing here needs the database.
- **A run** (`lib/run.ts`, used by `streaks.ts` and `runOfTwo`): one missed day in seven is forgiven, once there was a run of three. It isn't counted and doesn't end the run; two in a row, or a second one within the week, do. `spares` says which days, and the calendars draw them as a ring. Never count a run any other way.
- **A hard habit** (`lib/ease.ts`, `health/Ease.tsx`): kept less than half of four weeks. The health page offers the three weekdays it goes best on, a rest, or to leave it; asked once a month (`ease-<id>-<month>` in `prefs.seen`).
- **What goes together** (`findings` in `lib/stats.ts`, `health/Together.tsx`, overlay `links`): the same sums as "Better on days with", over everything at once and so asked to be surer (`SURE_OF_ALL`). Two bars and two numbers; it never says why. A habit is never explained by a habit.
- **Goals of one's own** (`prefs.goals`, `health/Aim.tsx`): steps and sleep live there, water, weight and stand-ups stay in the settings. Read them with `useGoals`, never a number in the code.
- **Putting a number right** (`health/Fix.tsx`): a tap on a bar holds that day; Edit leads to the log on it, Delete takes it out with Undo. What only the watch writes has neither.
- **When the night was** (`lib/bedTimes.ts`, `health/BedTimes.tsx`): the import keeps `bed` beside `wake`, so nights read before this have none until the watch is read again (30 days).
- **The month in pictures** (`lib/monthStory.ts`, `story/Month.tsx`, overlay `month`): on Home for the first five days of a month, before the week's story; from the health page and the journey's calendar at any time. Distances in `PLACES` are the longer way there, so "farther than" is never said too early.
- **The shared habit on Home** (`habits/TwoStrip.tsx`) stands under the pile, and is left out of the pile.
- **A screen of several pages** passes `turn` to `Over`: back then turns a page. Doing that in `onClose` leaves the screen shrunk away and still there.

## A shape for each thing (Dec 25)
Asked for: better visuals, movement and layout. Styles in `src/app/look.css`, just before `feel.css`, prefix lk-.
- **Habits** (`health/Board.tsx`): round buttons in a ring of their own last seven days. Three to a row, and `rowOf` never leaves one alone on a row. Nothing changes its place when it's ticked, and what was done earlier stays in the grid. The last tick sends a wave through all of them.
- **The body** (`health/Tiles.tsx`): no equal tiles. The nights lie on one clock (`lib/nights.ts`: with fewer than three known hours they only stand as long as they were), the weight is a slope to the card's edge, moods are me on steps, the resting heart beats at its own pace six times. `RIDES` says which number sits on another one's card. A new number gets the small card with bars or a line until it has a shape.
- **A card with more than one tap** is a `div[data-card]` with `.lk-cover` over it for the number itself and `.lk-ride` above that. Everything else in it lets the finger through.
- **The small rings** (`health/Peek.tsx`) come down at the top edge once the big ones are scrolled away, on Home and on the health page.
- **Home's deck** (`Deck` in `Home.tsx`): what takes both of them today, pushed sideways. The clothes are only on the hanger in the picture, not in the shelf or on the health page as well.
- **What follows a finger** (the picture staying behind the sheet, the card leaning in) is `animation-timeline`, so no script runs while scrolling; an older WebView simply shows it at rest. In Arabic the inline view timeline runs from right to left, so the leading edge is `exit`. All of it follows the app's own movement switch (`data-moves`), not the phone's.

## Progress and Plan, each thing in its own place (Dec 25)
Also in `src/app/look.css`.
- **Tabs** (`us/me/Page.tsx`) share one bar with a mark that slides; up to five short words fit at 320 px.
- **Medals** (`us/me/Shelf.tsx`): won ones on boards, the three closest with how far along, the rest small. A tap opens what it takes. `HUES` gives a new badge its colour. The weekly challenge is gone, so its two show only for those who have them.
- **The way to the wedding** (`us/me/Way.tsx`): the road is still `lib/flight.ts`; both characters stand on today.
- **Reports**: `ToolList` with `grid` takes `pic`, `tone` and `note`. With `groups` it lays small rows under headings (Plan > Wedding, `WEDDING` in `CareScreen.tsx`); an id in no group is not shown.
- **Charts of weight and waist** run the way the page reads: `X` in `WeightChart.tsx` turns a place in the plot into one on the screen.
- **An entrance never keeps its last frame** (`backwards`, not `both`): a held `transform` traps whatever is fixed inside it, so a `Pan` opened from there sat low and shaded half the page.
- **Tables are read once** (`shared` in `lib/hooks.ts`): `useHabits`, `useDoneDays`, `useWeights`, `useCheckins`, `useEntries(kind)` and the like hand every caller the same object, so never sort or change what they return. `useSeries` and `useFindings` keep their last answers with `keepLast`.

## Second pass over the earlier upgrades (Dec 25)
Asked for: "keep upgrading the whole app including things you upgraded already". Fewer taps and one screen instead of three.
- **The log** (`us/log/Log.tsx`): water, tea and coffee in one row, habits as tiles two to a row (`Ticks.tsx`, the whole tile is the button), food, mood, then sleep and weight. The order is frozen while it's open so nothing moves under a finger. Sleep and weight have a ruler (`Ruler` in `Stepper.tsx`): it saves once, when the finger lifts, with one undo.
- **Food without a photo** shows as a row too, and the meal of the hour has "No photo" and "Skipped". `lib/dishNames.ts` gives one-tap names: their own usual ones first, then Iraqi dishes for that meal.
- **Plates**: "Hide it" puts a lid on my own plate as well; a tap peeks. The photo I just took stays on screen from the phone, so there is no empty plate while it uploads.
- **Question**: "Talk about it" opens the chat as a reply to the opened answers. Leaving an overlay for a page always goes through `leaveSheet`.
- **Duel**: shows the last seven days of both for what's picked; "Same again" repeats the last one in a tap.
- **Wedding list**: the next job is a card (done, a week later, or play for it), then one month at a time.
- **Album**: the newest day in full, the best days, then each month as a calendar (`Months.tsx`). Small copies of photos are made on the phone, two at a time (`duo/thumbs.ts`), and live in the same cache as the photos; a cache named `life-*` would be thrown out by the service worker.
- **Friday**: one door only. The story of the week ends in the week for two; the album's tile takes that name only after the story was told (`tellId` in `weekStory.ts`).
- **Goals** (`GoalCard.tsx`, `lib/duo/fill.ts`): a goal in kilometres, steps or workouts offers what the watch saw since it began, less what I've put in, as one button on Home and on the road. What was typed counts as part of it, so nothing is added twice, and nothing goes to the other one without a tap.
- **Votes and letters** (`onward/`): ready questions fill a vote in a tap (`lib/duo/voteIdeas.ts`, another one first each day, never one asked before), and a letter offers three openings while it's empty. Both screens grow with the phone's height.
- An empty field with `dir="auto"` follows the page's side in Arabic (rule in `us.css`), so a hint never stands at the wrong end.
- **A running duel**: a tap on a day shows that day's numbers up in the ring.
- **Settings**: the switches for touch are tiles, and the account form is folded until it's wanted.

## Say it for me, and answering over a game (Dec 25)
Asked for: better games. One of them had to work when the two are never online together.
- **The game** (kind `lines`, `lib/duo/lines.ts`, `us/games/Lines.tsx`): one story of four scenes. Each writes, alone, what the *other one* says in every scene (a ready line or own words, and a face). Nobody sees a line until both are in; then the story plays and stays under "Your stories". Afterwards each stamps the lines that sound like them. Nobody wins.
- **Stories** (`lib/duo/stories.ts`): a line goes out by its number, so the order inside a scene never changes and new stories go at the end. Every line has to work in either mouth and after any other line. Arabic is formal, with its own form where the one spoken to is a woman.
- **Pictures** (`us/games/scenes.tsx`): 360 by 250, the two stand on 232. `FRONT` props are drawn over them; in a car they sit lower.
- **Kept** in `duo_quizzes`, told apart by `kind`, with `n` below zero (`20261225000020_duo_lines.sql`). `duo_quizzes()` hands out "Who knows who" alone, so an older Life never sees a story. `in_at` stays empty for a story, because `duo.nudge` would name the wrong game: a gentle reminder for it needs a new `duo.nudge`.
- **Loaded when opened**: the game, its stories and `lines.css` are a piece of their own, fetched ahead by `lib/updates.ts` so it opens without a signal. Keep them out of anything Life starts with. His part goes through `later()`, so it can be written without a signal too.
- **Answering over a game** (`us/chat/Answer.tsx`, opened by `News.tsx`): at a game a tap on the banner opens a box over it instead of the chat. It shares the chat's half-written words. Their words in it lead to the chat.

## The older games once more (Dec 25)
Asked for: better games. Styles at the end of `src/app/games.css`.
- **Draw and guess**: the words are in `duo/games/drawWords.ts`, three heaps, loaded with the pencil. One of each is offered and none the two already drew. A word goes to the server as `english|arabic|other names`, sixty letters at most. The drawing carries `b`, the lengths and first two letters in both languages; the guesser gets the first letter after two wrong guesses. A drawing from an older Life has no `b`.
- **An article is no mistake**: `guess_near` and `seal_near` (`20261225000030_duo_near_words.sql`) take «البحر» for «بحر». They stand in front of `duo.guess` and `duo.seal`, which are untouched. `bare()` in `words.ts` is the same idea on the phone, used to turn away a word that was already said.
- **Same word** begins with a theme (`themes.ts`, by the game's seed). Its end shows the road there and the fewest tries so far.
- **Tug of war**: two heaves of a second and a half a round, at the same moments on both phones (`heavesOf`), in which a tap counts twice. The extra goes along as `x` and counts only when both sent one, so an older Life never sees another winner.
- **Dots and boxes**: a line waits 1.8 s before it counts; another tap moves it, a second tap sends it. One that closes a box goes at once. Leaving counts it.
- **Pairs**: ten of thirty pictures by seed (`pictures.ts`, `us/games/cards.tsx`); games dealt before `SINCE` keep the first ten. The first card is kept as a draft, so leaving is no way to peek. What is shown for a moment hangs on the move's number, not on the object: a move arrives twice (live and from the server), and a timer cleared by the second one left two cards up for good.
- **Who knows who**: a second heap of 48 (`knowBank.ts`), asked once the first has been round. **Say it for me**: stories go round ten at a time (`HEAP`). In both, never mix new ones into the old: a round is told apart only by its number.
- **The week's race** (`duo/race.ts`): games with a winner from Saturday on, and a prize the winner gets from the other one. Shown at the end of a game. Nothing is kept.
- **Watch it again**: back at the board after the end, the round button plays four in a row, dots or pairs from the first move (`tape` in `Play.tsx`).
- Dots and boxes has a quick board: the 4 by 4 corner of the same 5 by 5 board, so an older Life plays along. The first line says so (`q: 1`). A line outside the corner can only come from an older Life and opens the whole board again.

## Food, mood, calm, nights and supplements (Dec 25)
Asked for: health tracking, more focus on habits and health. Lived as a week by each of the two first. Styles in `src/app/daily.css` (prefix dd-, after `learn.css`).
- **The table** (`lib/table.ts`, `us/food/Table.tsx`, overlay `table`): a week of plates by meal, what came most often, when meals are. It shows what was there and never marks it: no good, no bad, no amounts. A photo without a name asks "What was this?", with the usual dishes as chips. The month's story has a page for it (`food`).
- **What a mood was about** (`lib/why.ts`, entries of kind `why`, one a day): asked in the space of the five faces once one is picked, so nothing below moves, and on the evening's mood page. It stays on this phone: never among what the other one sees. The mood's page counts reasons on good and hard days from four noted days on, and says no more than that.
- **Calm** (`lib/calm.ts`, overlay `calm`, `go` begins at once): breathing, body scan and worry box all count as minutes (`calm` in `stats.ts`). Left early, half a minute counts as one. A reminder or shortcut `?open=breathe` opens it over whatever is there.
- **A night by hand** (entries of kind `nightAt`): its two ends stand before the watch's, and only while the hours of that night still match (`nightHolds`), so changing the hours alone lets go of them. "Asleep by" is the wake-up time less the goal somebody set.
- **Supplements** of the same hour are one card on Home (`boxed`, ids start with `box:`), one tap for all. The shelf (`us/health/Shelf.tsx`, overlay `shelf`) says until when a tub lasts (`lastsUntil`). Life gives no doses.
- **A habit can tick itself** from calm (`calm`) or from a meal marked healthy (`meal`).
- **Two months side by side** on a shared habit's page (`habits/TwoMonths.tsx`); the pencil on mine opens the big month where days are ticked.
- **Taken is applied** (`QuickLaunch.tsx`): reading the queue of taps made on notifications empties it. The effect runs twice at a start (the language arrives), and what the first run had taken used to be dropped: 20 of 48 in a test, now none. Never return early between taking and applying.
- **At night** warm colours thinned out turn to mud, so mood, food and drinks lie on blue there and only the marks have the colour. **Big numbers** use proportional figures; `u-live` keeps the even ones.

## The day itself, looking back (Dec 25)
Built beside the rounds above and brought together with them: what they already had (a habit for two, Home's shelf, the clothes' icons) stayed theirs. Styles in `src/app/onward.css`, prefixes td- (the day), nm- (numbers), th- (back then).
- **Database**: `20261225000040_duo_the_day.sql`: a time on `duo_things` and the list `day`, `duo_numbers`, cron `life-duo-day` (every five minutes). Life also runs without it. Going live: migration, then the `duo-push` function (`day_next` has words and a place to land), then main.
- **The wedding day** (`lib/duo/day.ts`, `onward/TheDay.tsx`): one plan on both phones, from five in the morning to five the next, so what comes after midnight comes last. Each step is told 15 minutes before, to the one it is for or to both. "Running late" moves only what is still ahead. `DuoSync` brings what a phone had in `prefs.timeline` into the shared plan once, then keeps my part of it there, so the older reminders and cards still work: change the plan only through `duo_things`.
- **On Home** (`onward/DayCard.tsx`): a line among the wedding things for the last two months. Only on the day itself does it stand above the habits. The plan and the numbers are otherwise reached from the health page, "The two of you".
- **Matching clothes** (`need: "two"`) open after seven days on which both did a habit they share (`bothDays` in `lib/duo/habits.ts`).
- **Back then and numbers** (`lib/duo/then.ts`, `onward/ThenCard.tsx`, `onward/Numbers.tsx`): the card looks for a year first, then half a year, a hundred days, a month, once a day; a tap opens the chat there (`askJump`). The numbers are counted on the server and the last answer is kept on the phone.
- **Several changes in one go**: `later()` takes a function for what is shown meanwhile. Give it one whenever a list is changed in a loop, or each change forgets the others.
- **`w-` is taken twice**: the wardrobe and the first minutes both use it. `w-room` meant both, and for a while the clothes began a whole screen too low. Look a class up in `src/app` before naming one.

## Stamps, the Friday duel, one week (Dec 26)
Asked for: a finished goal earns something, a duel offered on Fridays, the week in one place, a new look for "A month ago". Styles in `src/app/stamps.css` (after `daily.css`): st- stamps, dw- the duel on Home, wk- the week, ag- a month ago. Nothing here needs the database.
- **Stamps** (`lib/duo/stamps.ts`, `us/Stamp.tsx`): nothing is stored. A goal with a `done_at` is a stamp, so goals reached before this have one too. The picture goes by the ready goal (`lookOfGoal`); one of their own gets the flag in one of three colours. The characters on a stamp wear nothing, so it never changes with the wardrobe.
- **Where they are**: a row at the top of the album, where a goal under way is a faint stamp that takes on colour from the foot up; on the day it was reached (`AlbumDay.stamps`), in the month's calendar, in the chat, and on Home (`StampCall`) for three days or until this phone looked at it (`stampId` in `prefs.seen`). Removing a finished goal now lives on its stamp.
- **The goals page** holds roads only. When the last step is taken while it is open, the two arrive first and the stamp comes down after 1.5 s. `show({ k: "goal", id })` opens one road or one stamp.
- **The Friday duel** (`lib/duo/offer.ts`, `us/DuelCard.tsx`): worked out from what both can see, so both phones offer the same. Friday and Saturday, and it always counts from Friday: a duel closes on its ninth day, so without Saturday every second week would go without. `offerId` in `prefs.seen` is a "not this week". The same card takes a yes or no to a duel the other one asked for.
- **The week** (`us/me/WeekCard.tsx`) is shown in Progress only, with a step back to earlier weeks. `weekShare` leaves an unfinished today out, like the month does. The health page keeps one number on the door to Progress.
- **Before the preferences are read** `usePrefs` gives defaults and everything looks unseen: a card on Home that hangs on `prefs.seen` waits for `usePrefsRead`.

## Left for later
- Prayer-time anchors (skipped on purpose).

## Plan
Everything in the overnight list is done (see above). Only the two items under "Left for later" remain.
- Sleep from the watch: a sleep of 3h+ counts as a night even if it ends after 3 PM (up to 8 PM); short ones after 3 PM stay naps. Re-reads every 3 min at most, and every 5 min while Life stays open. The sleep sheet on Today now says why last night is missing (not connected, sleep not allowed, Health Connect has nothing, or only older nights) with one button to fix or read again. Permissions are rechecked on every read (`checkAuthorization`), and `sleepSeen` in healthBridge keeps what the last sleep read found. Web only, no new APK.

## Speed, first paint and fewer words (Dec 11 noon)
- No `backdrop-filter` anywhere: blurred glass behind every card re-rendered on each scroll frame (about 10 fps on his Samsung). Glass surfaces use a more opaque fill instead. Keep it that way.
- The body aurora is a fixed `body::before` layer, not `background-attachment: fixed`. No `mix-blend-mode` on full-screen overlays (NightTint). No `filter` inside keyframes, no endless filter or box-shadow animations, no layout properties (margin, height) in loops.
- First paint is dark before CSS: inline `FIRST_PAINT_CSS` and `colorScheme: "dark"` in `app/layout.tsx`. The Android shell was already dark (`life_bg`, Capacitor `backgroundColor`).
- Less text: static explanatory `sub` lines on CardTitle/PageHeader and most hint paragraphs are gone; habit rows only show a streak (`🔥 n`); the hero lost its weeks line, next-milestone line, pace hint and motto. Add new text only when it carries a number or a decision.

## Design direction: clean product UI (Dec 12, current)
The owner rejected the game-like, cinematic and "living sky" looks. Their references are polished product apps (a cloud storage app, AgroPulse, Zenvest): light, organized, white cards with soft deep shadows, coloured icon chips, segmented rings, thin bars, an illustrated hero, short labels with grey sub-text. Keep to this.
- Styles: `src/app/clean.css` (after globals.css): light tokens by default, navy dark theme in Settings (theme key `theme-v2`, so everyone opened light once). Tones: water, sleep, food, mood, body, move, mind (`--c-*`), `--ring-off` for unlit ring segments.
- Today (`components/today/clean/`): `TodayTop` (avatar, date + Hijri, greeting, share, gear), `WeddingHero` (flat SVG garden wedding by time of day in `HeroArt.tsx`, countdown with unit tap and hold for the poster, Saqr on the lawn with `id="saqr"` reacting to FALCON_EVENT, journey bar), `ProgressCard` (SegRing), `QuickActions` (water +, sleep, weight, mood open the existing sheets), `TaskList` (rows with chips, ticks, counters). The old `TodoList.tsx` only supplies the `TodoItem` type now.
- `SegRing.tsx`: segmented ring, one hue or `parts` split by colour (`partHues`). Progress uses it in `history/StatsCard.tsx` with category bars.
- `PageHeader` in `ui.tsx`: big title, grey sub, optional white figure card with a coloured chip per scene.
- Rules kept: animate transform/opacity only, no blur/backdrop-filter, reduced motion respected, no new routes (sw.js PAGES), bump sw.js VERSION on big visual changes.
- Removed: cinema.css, TitleSequence, LogFlash, HomeHero.

## Sample phones (Dec 25)
`/lab.html?p=him,ar,light,1.5,/play&p=her,ar,light,1.5,/chat` shows Life on phones side by side, on the live site, for looking at a screen without a real pair.
- Each `p`: who (him, her, new), language, light or dark, text size, page, then width, height and flags (`still`: movement off; `next`: `html[data-next]`, for a screen that isn't out yet). `&fresh` empties the pair, `&alone=him` has one of them waiting, `&hello` plays the opening. A new phone pairs with KQTR-4827; `new2` is hers, so `p=new…&p=new2…` can pair with each other.
- `&do=1~الشهر` taps the button that says so on phone 1, in order, and `!type words`, `!scroll px`, `!wait ms` do the rest. The page's title reads Done at the end.
- `&wed=3` puts the wedding that many days away, `&plan` gives the day a plan that is on now, `&then` puts words from a year ago in the chat.
- `&set={"games":[{"kind":"dots","seed":3,"first":0,"moves":[[0,{"l":3}]],"seals":[[0,0,"tea"]]}],"strips":[…]}` puts games just as far as they are wanted; seats (0 him, 1 her) stand for people. Shorter: `&scene=draw` (or pick, draw2, dots, dots4, dots5, pairs, found, tug, meld, won, wall, road) and `&story=12,13` (with the flag `read` they wait in the list).
- `public/lab.js` is both the page and a small stand-in for the server: two made-up people, in memory, talking to each other live. The real server is never asked, and a frame keeps its book in databases of its own (`lab0-life`; two windows at once each need their own `&as=x`).
- The only hook in Life is `LAB_SCRIPT` in `<head>`, which does nothing outside such a frame. `next.config.ts` lets only `?lab` pages be framed, and only by Life's own site.

## Play, month, chat and the first minutes (Dec 25)
Styles in `fresh.css`: `pl-` Play, `mm-` the month, `c-` the chat, `w-` the first minutes.
- **Play** is `Arena.tsx`: `Race` (this week's wins as steps, with the week's prize), `Deck` (a card for every game that is on, in the colour of whose turn it is), `Shelf` (the others).
- **Month** is `MonthTab.tsx` with `lib/monthLook.ts`: a disc fills as far as the day did; one habit alone shows its runs as bands.
- **Chat**: `byDay` makes a section of each day, `DayMark` stays in sight only while the messages move (`data-going`, a scroll-state query), and `timed` says the time once, 40 quiet minutes after a message or at the end. Every message's time is in its menu.
- **The keyboard** (`lib/keyboard.ts`): the WebView on both phones (139 and newer) can take the keyboard off the page's height twice while it opens (Capacitor's padding, and its own) and then give half back. Worked out from the versions and from Chromium's notes on insets, played through in a browser, never seen on a real phone. Life took such a jump for a keyboard put away, dropped the focus, and the keyboard closed again. Never act on a `visualViewport` height that is still changing, and never blur a box on a resize.
- **First minutes** are `First.tsx`: one hill for all the steps, and `Met` for the moment both phones are in. `Two` shows it only when the phase turns to paired while Life is open.

## Full Upgrades (Phases 0–7, Dec 25)
- **Database migration (`supabase/migrations/20261226000000_life_upgrades.sql`)**: Apply before deploying the new games/RPCs (client falls back gracefully when absent). Extends `duo_games.kind` CHECK (`wave`, `corpse`, `wordlock`, `hearts`, `snap`, `flip`) and `duo_things.list` CHECK (`dates`, `jar`, `stakes`), and adds RPCs `duo_active_moves()`, `duo_game_tallies()`, `duo_posts_around(p_id, p_half)`, `duo_game_forfeit(p_game)`, `duo_pin(p_id, p_on)`, and `duo_checklist_toggle(p_id, p_index)`. All 6 are mocked in `public/lab.js`.
- **Service Worker & Android**: Bumped `public/sw.js` `VERSION` to `v112` (relaxed `isPlace()` for up to 3 safe query params; `PAGES` unchanged). Bumped `app-version.json` to Android Build `19` with Quick Settings `+1 water` tile (`LifeQuickTileService.java`) and inline chat notification reply (`QuickReplyReceiver.java`, `UsPushService.java`).
- **Hardening & speed (Phases 0–1)**: Durable outbox (`failed` flag, Retry/Remove, `outboxInfo()`), `Promise.allSettled` pulls, parallel Health Connect & sync, LRU blob URL eviction, `audio/mp4`-first voice recorder, Ramadan/daytime sleep stage retention, `localDay()` fixes, zero active `backdrop-filter`.
- **UI, Health & Coach (Phases 2–3)**: AMOLED Midnight theme, 320ms radial dock quick-log (`QuickRadial.tsx`), universal local `Spotlight` search, bilingual `QuickBar` natural-language logger, plate/1RM/RPE workout sheets & saved routines, daytime nap chips, manual vitals (365-day series), Before/After photo slider, eating window, 7-day experiment card, Readiness badge, daily Coach pill, and offline PDF Health Report export.
- **Chat 4.0 & Arcade (Phases 4–5)**: Floating cross-tab `VoiceBar`, record pause & waveform scrub, Pinned bar, Whisper lid, inline Doodle/Checklist/ETA, Room 2.0 tabs + Jump to Date, Pop-Out Connect Four, `3×3` Blitz Dots, Draw eraser/confirm/send-to-chat, Road send-to-chat, micro-taunts, custom weekly stakes, Co-op sync bar, All-time rivalry tallies, forfeit, and 6 new flat 2D games (`wave`, `corpse`, `wordlock`, `hearts`, `snap`, `flip`).
- **Our World, Vault & Safety (Phases 6–7)**: Cozy 2D `PeaHome` room, live heartbeat `PulsePad`, `LoveJar`, `Spinner`, `Couch`, `OurDates`, pentatonic water chimes, 3-layer WebAudio sleep mixer in `Calm.tsx`, AES-GCM-256 `.life.enc` vault + offline HTML archive export, optional PIN `AppLock`, in-app `Diagnostics`, and `schemaGate.test.ts`.

## Tactile Paper-Craft Studio & Input Hub (Phases 8–13, Dec 26)
- **Additive Studio Layer (`src/app/studio.css`, prefix `st-`)**: Loaded after `upgrades.css` and before `feel.css`. Zero active `backdrop-filter`, zero layout properties in keyframes. Introduces 4-tier paper surfaces, domain color tints & solid bottom press lips (`--st-lip`), time-of-day atmosphere tokens, container-query fluid `clamp()` figures, and Light/Dark/AMOLED support.
- **Display Density & Springs (`src/lib/theme.ts`, `src/lib/springs.ts`, `You.tsx`)**: Added `compact` / `cozy` / `large` density selector (`life-density`), pre-paint `data-density` script support, 3-tier calibrated spring curves, and tactile `[data-paper]` press-down physics in `src/lib/touch.ts`.
- **Input-First Home (`CompactHero.tsx`, `InputHub.tsx`, `TogetherShowcase.tsx`, `StudioArt.tsx`)**: Compact reactive sky banner (countdown, Readiness pill, Spotlight, outfits, View Transition expand/collapse to full `Scene`, scroll-driven sticky mini-ribbon). Inline `InputHub` bento (bilingual QuickBar + optional voice dictation + Daily Flow Combo, animated `WaterVessel`, dual-mode Deck swipe-to-tick / Grid habits, 2×2 Meals/Sleep/Mood-Energy/Body-Workout bento, expandable More tray) wired to live Pea reactions (`src/lib/inputReaction.ts`). Curated secondary `TogetherShowcase` snap rail + illustrated flat 2D `Our World` grid + collapsible goals/extras.
- **Harmonization & Gates (`Dock.tsx`, `QuickRadial.tsx`, `Me.tsx`, `lab.js`, `studio.test.ts`, SW `v113`)**: Dock 2.0 with adaptive labels + true 5-petal hold-drag-release arc gesture (`pickArcPetal`), Insights Studio quick pills on `/me`, `&density=` / `&studio=expand` sample phone flags in `public/lab.js`, unit & policy gates in `studio.test.ts` + `schemaGate.test.ts`, and SW bumped to `v113`.

## Reply from a notification (Dec 26, Android build 20)
- `duo-push` puts a week-long reply pass (`token.ts`, signed with the service key) in chat pushes; `QuickReplyReceiver` posts it to `duo-reply`, which calls `duo_reply_as` (service role only). With no signal the reply waits in QuickStore under the same id and a notification says so. Migration `20261226000010` first, then both functions, then main.

## Wave 3: Paper-Craft Everywhere, Synced World & Input Hub 2.0 (Phases 14–19, Dec 26)
- **Input Hub 2.0 & Spotlight (`quickParse.ts`, `InputHub.tsx`, `Spotlight.tsx`, `Home.tsx`, `Me.tsx`)**: Bilingual EN/Iraqi-AR `tea`, `coffee`, `nap`, and isolated `todo`/`task` quick-parse; full multi-action batch undo; tap-to-pour `WaterVessel` with `waterBehind` pace pill; contextual routine chip; Habit Studio progress bar + bidirectional swipe (right = complete, left = skip); inline 4-dish meal quick-drawer; Arabic `fold()` search + all 14 games + live Quick-Log inside `Spotlight`; real `longestOpenStreak` wired into `pickCoachTip`.
- **Synced Our World & Pet Art (`worldSync.ts`, `StudioArt.tsx`, `PeaHome.tsx`, `LoveJar.tsx`, `OurDates.tsx`, `Spinner.tsx`, `Couch.tsx`)**: Zero new migrations — `LoveJar`, `OurDates`, and weekly Arcade stakes sync via existing `duo_things` (`"jar"`, `"dates"`, `"stakes"`) with `localStorage` fallback. Interactive time-of-day `PeaHome` (lamp toggle, steamy tea, flat 2D `CatPetArt`/`BirdPetArt`/`BunnyPetArt` tap reactions), JarArt shake + filter + Send to chat, milestone countdown hero card, deterministic `nextSpinAngle` wheel + timer cleanup + chat share, and Couch Pause/Resume + ±10s seek + multi-reaction queue inside a `TicketArt` card.
- **Arcade Studio, Chat Plus & Cross-App Polish (`arcade.ts`, `Play.tsx`, `Arena.tsx`, games, `Plus.tsx`, `chatExtras.ts`, `Line.tsx`, `Me.tsx`, `PlanHub.tsx`, `studio.css`, SW `v114`)**: Single-row `All / Your turn / Versus / Co-op` filter tabs + `Co-op`/`1v1` badges; Corpse seam dots fix + 4 ink swatches + Send to chat; WordLock 6-row grid + used-letter tracker; Wave precision wedges + `-5`/`+5` controls; Hearts randomize button; Snap/Flip Paper-Craft polish; categorized 3-group Chat Plus tray, 6-color/3-width Doodle brush (`DoodleStroke.w`), ETA optional note; Personal Rhythm strip on `/me` (duplicate PDF row removed), PlanHub Paper-Craft tiles, smooth `details::details-content` disclosure, scroll-driven `.pl-shelf > button` rise, accessible `:focus-visible` outlines, `wave3.test.ts`, extended `schemaGate.test.ts`, and SW bumped to `v114`.

## Wave 4: Unified Quick-Log, Calm Audio Studio, Barbell/Body & Social Capture (Phases 20–25, Dec 26)
- **Upstream Sync & Unified Quick-Log (`quickParse.ts`, `applyQuickActions.ts`, `InputHub.tsx`, `Log.tsx`, `Spotlight.tsx`)**: Cleanly merged upstream `origin/main` (`6db326f`, Android build 20 quick-reply + `Life-20` APK). Extended bilingual Quick-Log with `calm` and `meal` parsing (preserving task-prefix isolation) and unified all 12 action types with batch undo via `applyQuickActions.ts`; fixed `Log.tsx` `weekday(day)` and multi-glass water chip undo/chime/burst.
- **Input Hub 3.0 (`InputHub.tsx`, `studio.css`)**: Personalized `dishPicks` + `dishArt` quick-drawer, carried Sleep tap-to-confirm + live nap pill, inline Mood `Why` strip, live workout sets badge, and QuickBar focus prompt chips.
- **Calm Audio Studio 2.0 (`sounds.ts`, `Calm.tsx`, `VoiceBar.tsx`, `studio.css`)**: Added 4 bilingual `MIXER_PRESETS` and `useSyncExternalStore`-backed `mixerState`/`onMixer` store, live ticking countdown, RTL-aware custom `<input type="range">` sliders and native `<progress>` playback bar (separate WebKit/Firefox pseudo-elements), crisp SVG play/pause glyphs, and floating cross-tab Sleep Mixer pill.
- **Barbell/Body, Social Capture & Gates (`StudioArt.tsx`, `SetSheet.tsx`, `WorkoutScreen.tsx`, `WeightScreen.tsx`, `worldSync.ts`, `arcade.ts`, `Room.tsx`, `Menu.tsx`, `End.tsx`, `Diagnostics.tsx`, `wave4.test.ts`, SW `v115`)**: Added flat 2D Olympic `BarbellArt` visualizer, persisted RPE badges + `Warmup 50%`/`+2.5` buttons, native workout `<progress>` + 7-day volume KPI, `projectWeight` pace strip; `Room` async `localDay`/`loadBackTo` date jump + author search filters + tab counts; `Menu` `localDay` save filename + one-tap Save to Love Jar; `End` synced custom weekly stakes + Share-to-chat button; `Diagnostics` SW cache version, Dexie row counts & Check update; `wave4.test.ts`, 12 more files in `schemaGate.test.ts`, and SW bumped to `v115`.

## Wave 5: Journey & Plan Studios, Rivalry Scorecard, Live World & Quick-Log 4.0 (Dec 27)
- **Timezone, Stability, Coach & Quick-Log 4.0 (`LoveJar.tsx`, `Votes.tsx`, `duo/habits.ts`, `pea/thieves.ts`, `quickParse.ts`, `applyQuickActions.ts`, `coach.ts`, `Home.tsx`)**: Replaced remaining UTC `.slice(0, 10)` calls with `localDay()`; eliminated consecutive-catch RNG flakiness in `Thieves`; added isolated bilingual `journal`/`note` prefix parsing and `stand` parsing with batch undo; persisted per-day Coach dismissal in `localStorage` (`coachDismissKey`) with 1-tap `+1 water` and `Wind down` actions.
- **Input Hub 4.0, Live World & QuickRadial 2.0 (`InputHub.tsx`, `useTick.ts`, `worldSync.ts`, `TogetherShowcase.tsx`, `QuickRadial.tsx`)**: Added inline Today/Yesterday switcher bound to `activeDay` (keeping Android widget updates scoped to real `today`), inline Stand-ups chip inside the Body tile, QuickBar `note:` hint chip, `worldSummary()` live counters on `Our Home` / `Love Jar` / `Our Dates` tiles, and live water/mood petal readouts plus `Escape` key dismiss on `QuickRadial`.
- **Journey, Plan, Table & Shelf Studios (`journeySummary.ts`, `HistoryScreen.tsx`, `journal.ts`, `JournalPanel.tsx`, `CalmPage.tsx`, `FoodPage.tsx`, `Shelf.tsx`, `Table.tsx`)**: Added 30-day Executive Summary Strip (`computeJourneySummary`) and mood-filtered Paper-Craft `JournalPanel` with `Write today` CTA; deferred `CalmPage` clock reads to `useEffect` and added multi-stem Sleep Mixer presets; added 1-tap Iraqi dish logging on `FoodPage`, due-today progress + batch `Take due today` undo on `Shelf`, and active-days count + Paper-Craft surfaces on `Table`.
- **Arcade Scorecard, Boards, Live ETA & Gates (`arcade.ts`, `Arena.tsx`, `boards.tsx`, `Line.tsx`, `Pulse.tsx`, `wave5.test.ts`, `schemaGate.test.ts`, SW `v116`)**: Added `summarizeRivalry()` Scorecard 2.0 with dual-tone win bars, `best_meld` pill, 1-tap launch and Share-to-chat; upgraded `FourBoard` toggle to `.st-seg`, added live `PairsBoard` score strip and `MeldBoard` theme reminder pill; added active-only 30s live ETA countdown + native `<progress>` checklist bar in `Line.tsx`; upgraded `PulsePad` with `PulseArt`, tap-burst badge, incoming toast, and timer cleanup; added `wave5.test.ts`, static `useState(() => Date.now())` guard in `schemaGate.test.ts`, and bumped SW to `v116`.

## Wave 6: Command Palette 2.0, Evening & Coach Sync, Zero Blocking Confirms & Reports Studio (Phases 32–37, Dec 27)
- **Shared Coach & `/me` Tasks Studio 2.0 (`CoachBanner.tsx`, `Home.tsx`, `Me.tsx`, `Tasks.tsx`)**: Extracted persisted, cross-view event-synced `CoachBanner` (`life:coach-dismiss`) with 1-tap `+1 water` / `Wind down` actions and Dismiss across both Home and `/me`; upgraded `Tasks.tsx` with `st-paper` card, live `done/total` pill, batch `Clear done` with Undo, and quick-fill `tomorrow 9am` / `every Monday` chips.
- **Spotlight Command Palette 2.0 & Log QuickBar Parity (`spotlight.ts`, `Spotlight.tsx`, `Log.tsx`)**: Added category filter chips (`All / Places / Habits / Games / Tasks / Journal / Stats`), 7 Studio doors (`Calm & Sleep Mixer`, `Food Table`, `Supplement Shelf`, `Close the Day`, `Time Letters`, `Our Votes`, `Our Numbers`), and IME-safe `ArrowUp`/`ArrowDown`/`Enter` keyboard execution; aligned `Log.tsx` `QuickBar` with stand/note hints and idle 1-tap prompt chips.
- **Zero Blocking Confirms & Couple Moments (`Draw.tsx`, `AccountSection.tsx`, `Know.tsx`, `Lines.tsx`, `worldSync.ts`, `Menu.tsx`, `Question.tsx`, `Evening.tsx`, `Duel.tsx`)**: Replaced remaining native `confirm()` calls with non-blocking two-tap inline confirmation (`Draw.tsx` give-up) and inline alert confirmation (`AccountSection.tsx` sign-out); added sent/toast feedback on `Draw.tsx` `Reveal`, Share-to-chat on `Know.tsx` & `Duel.tsx`, and labeled Story Card button on `Lines.tsx`; exported `LOVE_JAR_STORAGE_KEY`/`prependJarNote` for deduped Love Jar capture from Chat `Menu` and opened `Question` answers; deferred `Evening.tsx` clock read to `useEffect`, added 1-line `End` gratitude save + Sleep Mixer launch.
- **Stat Inspector, Reports & Permanent Gates (`stats.ts`, `Stat.tsx`, `WeeklyReport.tsx`, `Cards.tsx`, `studio.css`, `wave6.test.ts`, `schemaGate.test.ts`, SW `v117`)**: Added `slotRangeSpread()` range pill, `aria-pressed` Compare chips, and `st-paper` surfaces on `Stat.tsx`; harmonized `WeeklyReport` and `care/Cards.tsx` with `st-paper` + paired Chat share button; added `wave6.test.ts`, permanent static guards banning `confirm()` and `useState(() => ... new Date())` in `schemaGate.test.ts`, and bumped SW to `v117`.

## Wave 7: Home Tab Layout 2.0 Redesign (Dec 27)
- **Preserve this clean Home architecture in future waves**:
  - **Horizon Studio Header (`CompactHero.tsx`)**: Replaced the tall `176px` empty-sky banner with a sleek ~76px header (`st-horizon`) featuring a tappable couple avatar medallion, live countdown / unread message line + readiness score, Search, Outfits, and full-hill Expand button.
  - **2-Lens Switcher (`Home.tsx`, `homeLayout.ts`)**: Replaced the endless vertical scroll wall with a crisp `[ Today's Log | Together & World ]` segmented lens (`st-home-lens`, `?lens=together`) with live habit progress and waiting-count badges.
  - **Spacious Full-Width InputHub (`InputHub.tsx`)**: Replaced the cramped `2×2` bento with: (1) Command Row (`QuickBar`, `Yesterday`, `Undo`, `Flow`), (2) Habits Studio Card with readable 2-column checklist (`st-hab-list2`) as default + Deck toggle, (3) Unified `Water & Cups` card combining water + tea + coffee, (4) Full-width `Mood & Energy` strip (`size={34}` Peas + `Why` chips), (5) Smart **Tabbed Domain Dock** (`Meals | Sleep | Body & Gym`, defaulting via `pickDefaultDomainTab`), (6) horizontal Quick Tools strip, and (7) slim Partner Peek card linking into `Together`.
  - **Structured Couple Bento (`TogetherShowcase.tsx`, `studio.css`, `wave7.test.ts`, SW `v118`)**: Replaced the overflowing `82%` horizontal rail with a full-width Featured Moment + Duel stack above a balanced 2-column Couple Rituals grid (`st-couple-grid`), illustrated `Our World` grid, Shelf, and folded extras; added `wave7.test.ts`, registered `homeLayout.ts` in `schemaGate.test.ts`, and bumped SW to `v118`.

## Waves 8–11: Together Rituals, Search/Filters, Multilingual Numbers & Media Studio (Dec 28)
- **Wave 8 (`Votes.tsx`, `letters.ts`, `Letters.tsx`, `Numbers.tsx`, `Habits.tsx`)**: Fixed `URL.createObjectURL` and `flip()` timer leaks in `Votes.tsx` plus 1-tap `Share decision`; fixed `ar-IQ-u-nu-latn` locale in `Letters.tsx` with `body.length/2000` counter and `formatLetterCountdown` pills; added 1-tap `Share our numbers` in `Numbers.tsx`; added Paper-Craft surfaces and cross-group `fold()` search across the `Habits.tsx` library.
- **Wave 9 (`GoalRoad.tsx`, `Jobs.tsx`)**: Replaced manual `[0-9]` Arabic-Indic digit regex in `GoalRoad.tsx` with `readNum()` (supporting Western, Arabic-Indic, Persian digits, commas, and `٫` decimals), added 3.5s auto-reset on two-tap delete confirm and 1-tap `Share goal` button; added cross-month `fold()` search and Paper-Craft surfaces to `Jobs.tsx`.
- **Wave 10 (`Things.tsx`, `day.ts`, `TheDay.tsx`)**: Added shared `.st-filter-bar` with `fold()` search and `Hide done` toggle on `House`/`Trip` lists (preserving `rawMine` counts) and Paper-Craft surfaces; exported `formatDayScheduleText()` and added `Copy schedule` + `Send to chat` actions to `TheDay.tsx`.
- **Wave 11 (`Wardrobe.tsx`, `Plates.tsx`, `Album.tsx`, `studio.css`, `wave8to11.test.ts`, `schemaGate.test.ts`, SW `v119`)**: Exported `describeWear()` and added `Show outfit` chat share + Paper-Craft surfaces in `Wardrobe.tsx`; added `Food Table` jump chip in `Plates.tsx` once meal lids lift; exported `AlbumFilter`/`filterAlbumDays()` with horizontal memory filter chips in `Album.tsx`; added `.st-filter-bar` and pressed `.st-chip-btn` styles in `studio.css`, unit tests in `wave8to11.test.ts`, 12 more files in `schemaGate.test.ts`, and bumped SW to `v119`.

## Waves 12–15: Bedtime Rituals, Correlations, Body Tape, Rest Timer & Care Studio (Dec 28)
- **Wave 12 (`Night.tsx`, `Tonight.tsx`, `BedTimes.tsx`)**: Added warm bilingual bedtime starters, char counter, and `Sleep Mixer` launch in `Night.tsx`; fixed uncleaned `Morning` auto-close timer to call `close()` with unmount cleanup and added 1-tap `Save to Love Jar`; added Paper-Craft surfaces and `[7, 7.5, 8, 8.5]` sleep-goal preset chips in `Tonight.tsx` plus `st-paper` on `BedTimes.tsx`.
- **Wave 13 (`habits/Two.tsx`, `cake/Cake.tsx`, `health/Together.tsx`)**: Added gentle 1-tap `Nudge` button on shared habits when mine is done and theirs is open; added `Share bake-off` via `formatGameShareLine` on `Cake.tsx` `Verdict`; exported `findingDeltaLabel()`, added delta badges, semantic `<progress>` bar, custom 7-day experiment input, and Paper-Craft surfaces in `Together.tsx`.
- **Wave 14 (`measures.ts`, `Measures.tsx`, `restTimer.ts`, `Rest.tsx`)**: Exported `latestMeasureLog()` fixing the oldest-date bug in `Measurements` (`subLast`), added Paper-Craft stat tiles, previous-value placeholders, and 1-tap `Fill last values` prefill in `MeasureForm`; hardened `addRest()` for negative trims and instant finish and added `-15s` control in `Rest.tsx`.
- **Wave 15 (`Breathing.tsx`, `Worry.tsx`, `Craving.tsx`, `Reframe.tsx`, `chat/Viewer.tsx`, `us/Day.tsx`, `wave12to15.test.ts`, `schemaGate.test.ts`, SW `v120`)**: Added 2m option + native `<progress>` bar in `Breathing.tsx`, `← Back` step recovery in `Worry.tsx`, water toast/haptic in `Craving.tsx`, shuffle + copy chips in `Reframe.tsx`; added RTL-aware keyboard arrows + `Save to Love Jar` caption capture in `Viewer.tsx` and keyboard day navigation + line char counter in `Day.tsx`; added `wave12to15.test.ts`, registered 16 files in `schemaGate.test.ts`, and bumped SW to `v120`.

## Waves 16–19: Tailor Fittings, Machine Studio, Story Sharing & History Polish (Dec 28)
- **Wave 16 (`Suit.tsx`, `Photos.tsx`)**: Exported `parseFittingCm()` via `readNum()` (bounds `[20, 220]`) supporting Western/Arabic-Indic/Persian digits and comma decimals, added `offerUndo` on fitting delete and `st-paper` card; added `Pick from gallery` input alongside camera capture, non-blocking two-tap inline delete confirm (3.5s auto-reset), and `st-paper` card in `ProgressPhotos`.
- **Wave 17 (`MachineSheet.tsx`, `Speech.tsx`)**: Exported `filterMachineSuggestions()` using `fold().text` with search input and `[All | Strength | Cardio]` `.st-chip-btn` filters when 4+ machines remain, `st-paper` tiles, and archive Undo; fixed stale-draft bug in `SpeechCard` `saveEdit`, added `st-paper` tiles, and upgraded `Prompter` with WakeLock, Pause/Resume, Finish, and `A-`/`A+` font-size controls.
- **Wave 18 (`Story.tsx`, `Month.tsx`)**: Exported `formatWeeklyStoryShare()`, added RTL-aware `ArrowLeft`/`ArrowRight` keyboard page navigation, paired chat highlight sharing chips, and `st-paper` surfaces across Weekly and Monthly Stories.
- **Wave 19 (`MonthTab.tsx`, `WeekGrid.tsx`, `Nights.tsx`, `Moments.tsx`, `wave16to19.test.ts`, `schemaGate.test.ts`, SW `v121`)**: Added `This month` / `Month story` and day-card `Evening log` / `Our day` quick-jump chips plus `st-paper` surfaces in `MonthTab.tsx`; aligned `Nights.tsx` reference line and fill threshold with `usePrefs().goals.sleep`; added `st-paper` to `WeekGrid.tsx` and `Moments.tsx`; added `wave16to19.test.ts`, registered 10 files in `schemaGate.test.ts`, and bumped SW to `v121`.

