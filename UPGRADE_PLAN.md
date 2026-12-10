# Life — upgrade plan

A study of the app as it is on 10 December 2026, and the plan to take it up a level before the wedding on 27 March 2027. No implementation in this document. Approve it, then Phase 1 starts.

The person using it is one thumb, a long desk day, Baghdad time, English or Arabic, often with no signal. Height 177 cm, start weight 105 kg. The phone is the book. Supabase only mirrors it.

---

## How to read this

Each proposal has to pass four tests:

1. **One tap.** Logging gets shorter or stays the same. No new confirm dialog, no extra sheet on the common path.
2. **No shame.** A miss is a shrug. Two misses are a quiet sentence. Never a red X, a broken-chain badge, or a score that looks like a grade.
3. **The phone is the book.** Dexie stays the source of truth. No `UPDATE`/`DELETE` of historical weights, waists, sets, or habit logs. Sync stays newest-`updatedAt`-wins (`src/lib/sync.ts`).
4. **Arabic is the same app.** If a screen only feels finished in English, it is not finished. Every Arabic string is Modern Standard Arabic (الفصحى): warm, short, and free of dialect. Digits stay Western (`0-9`). Phase 1 does not rewrite the dictionary. Phases 3–8 rewrite any Arabic they touch, including keys that are still colloquial today.

### Approved adjustments

These override the sentences they replace.

| Moment | English | Arabic |
| --- | --- | --- |
| Week just started | The week just started. | بدأ الأسبوع للتو. |
| Welcome back | Welcome back. Today counts again. | أهلاً بعودتك. اليوم يُحسب. |
| Missed once | Yesterday slipped. Today is new. | فات الأمس. اليوم بداية جديدة. |
| Missed twice | A couple of days off. One tap starts again. | فاتت بضعة أيام. ضغطة واحدة تعيدك. |
| Any set counts | Any set counts as a gym day. | أي جولة تُحسب كيوم تمرين. |

**NextBar (Phase 3).** Hide it completely when every item for the day is done. While it is visible, `TodoList` adds bottom padding equal to the bar’s height so the last row never sits behind it. When the bar is hidden, that padding goes away.

**Workout tiles (Phase 5).** The corner control calls `stopPropagation()` so it opens the sheet and never also calls `addSet`. Every one-tap set uses the existing 6-second undo toast.

**Dark band (Phase 1).** `.band` gets a subtle bottom and edge hairline in dark mode so `#0c221e` does not blend into the paper `#0e1211`.

---

## 1. Audit

### 1.1 Stack and constraints

| Layer | What it actually is | What that forces |
| --- | --- | --- |
| App | Next.js 16.5 App Router, React 19, Turbopack. Five routes: `src/app/page.tsx`, `history`, `workout`, `weight`, `settings`. Each page is a thin client screen. | No native navigation stack. Tab changes are route changes. `PageEnter` fakes a slide. |
| Style | Tailwind v4, tokens in `src/app/globals.css`. No component kit. | Every new look is a token or a class. Do not add a UI library. |
| Motion | CSS only. `--motion-press` 90ms, `--motion-confirm` 220ms, `--motion-travel` 320ms, `--ease-settle`. Reduced motion kills animation in one `@media` block. | Do not add Framer Motion. It would pull the main thread and the bundle for springs we can express in CSS `linear()`. |
| Gestures | Pointer events on the weight chart. Pull-to-refresh. No swipe-to-complete. | A new swipe must be worth a tap it replaces. Most of them are not. |
| Haptics | `navigator.vibrate` in `src/lib/haptics.ts`. Four names: tick, tap, confirm, done. | iPhone PWA ignores vibrate. The color and the motion have to carry the tap there. Android Chrome and the Capacitor app can buzz. |
| Local book | Dexie, `src/lib/db.ts`, schema version 6. Tables: settings, habits, habitLogs, water, weights, waists, moods, meals, sleep, machines, sets, notes, stands, meta. Soft-delete via `deleted` on weights, waists, sets. `dirty: 0 \| 1`. | Visual work does not bump the schema. A new column would need a Dexie version, a Supabase migration, a sync spec, and `upgrade.test.ts`. |
| Sync | `src/lib/sync.ts`. Pull then push. Newest `updatedAt` wins. `src/lib/syncStatus.ts` is an in-memory store. Account UI is `AccountSection`. | Status can be shown anywhere. Do not invent a second sync engine. |
| Language | Hand-rolled dictionary `src/lib/i18n.ts`. `t()`, `displayName()` for starter names only. `LOCALE_SCRIPT` sets `lang` and `dir` before paint. Dates use `ar-IQ-u-nu-latn` so Arabic still shows Western digits. Week starts Saturday (`WEEK_START = 6` in `Heatmap.tsx`). | Do not adopt next-intl. Finish the dictionary. User-typed names stay as typed. |
| Fonts | No webfont. English: `ui-rounded` / SF Pro. Figures: `ui-sans-serif` + `tabular-nums`. Arabic: `"SF Arabic", "Geeza Pro", "Noto Naskh Arabic", …`. | Naskh is a book face. It is the wrong fallback for buttons. Do not block first paint on a font download. |
| Shell | PWA (`public/sw.js`, manifest). Capacitor Android with Health Connect (`src/lib/healthBridge.ts`). | Cold start must paint Today before Dexie finishes. The service worker must keep serving the last good shell offline. |

There is no animation library, no gesture library, and no design-token file beyond `globals.css`. That is a strength. Keep it.

### 1.2 What already works and must survive

- **Open on Today.** `/` is the board. No login wall. Sign-in lives at the bottom of Settings.
- **One tap for the daily list.** Habit tick, water +, stand + are one press (`TodayScreen` → `TodoList`). Undo is one slot for 6 seconds (`src/lib/undo.ts`), not a confirm.
- **The wedding is the point of the day.** `CountdownCard` is the only full-bleed dark band (`.banner.banner-bleed`). The number is days until 27 March 2027. The projection in `projectWeight` refuses to forecast a gain (`perWeek <= -0.1` or it returns null). That refusal is the philosophy. Keep it.
- **Anti-shame math.** `habitStats` in `src/lib/streaks.ts`: a missed due day ends the count; an off-schedule day and an away day do not. Today is never counted as a miss before it is over. Meals use warm, not red, for “not great” (`TodaySheets.tsx`).
- **The honest line.** `withAverage` in `src/lib/weightTrend.ts` is a trailing 7-calendar-day mean. The chart already draws that mean in cedar and the raw weigh-ins as smaller dots (`WeightChart.tsx`).
- **Gym without a session timer.** A day with any set counts (`workoutDays`). `prefill` remembers the last set. Rest is optional and skippable (`restTimer.ts`). “Log it again” copies the last session.
- **Away days.** `dayIsAway` skips streak breaks. The return day counts again.
- **RTL that already flips.** `dir` on `<html>`, dock pill sign in `BottomNav.tsx`, knob, page-forward vs page-back in `PageEnter.tsx`, banner gradient origin, sheet hero, late-row inset. Uppercase kickers are turned off in Arabic (`globals.css`).
- **Reduced motion.** One media query. Every new animation must be listed there.

### 1.3 Where it still feels like a kit, not an instrument

These are structural, not padding.

**1. Cedar became wallpaper.**  
`.banner`, `.page-hero`, and `.sheet-hero` are the same green gradient (`#1e7a64` → `#123f36`). The dock pill, the selected day, the selected chip, the “on” settings cards, and the checkboxes are the same green again. Today’s wedding band was supposed to be the one dark object. After the last rounds, every tab and every sheet wears it. The eye has nowhere to land.

**2. The next tap is not in the thumb.**  
`TodoList` marks the first row of the current part of day with `.row-next`, but that row sits under the wedding band, inside a card, often below the fold (sleep, weight, then the walk). The thumb rests on the dock. The law is one tap, and the tap is a stretch.

**3. “Streak: 0” is a grade.**  
`statusLine` maps both `missed-once` and `missed-twice` to `streak.zero`: English “Streak: 0”, Arabic “السلسلة: 0”. The only difference is color (`warm` vs `rose` in `TodayScreen`). Rose `#b04a6c` is a pink alarm. The copy is a scoreboard. The math can stay strict. The words and the color cannot say “you failed.”

**4. Saturday morning is a 0%.**  
`WeekCard` and the History header print a giant percentage. On the first day of a week that starts Saturday, that number is 0. It reads as a mark, not as “the week just started.”

**5. The selected calendar day erases the truth.**  
`Heatmap.tsx` paints the selected day solid `bg-accent` and clears the heat color. You can no longer see whether that day was empty or full. Today is selected by default, so the most important cell hides its own score.

**6. The scale page leads with the salty morning.**  
`WeightScreen` puts the latest kilogram in the green header (`latest.kg`) and again as a tile. The 7-day average is a caption on the row (`wt.avg`) and a thin line in the chart. The philosophy says the average is the hero. The layout says the opposite.

**7. The chart is an English SVG.**  
`WeightChart.tsx` hardcodes “Weigh-in”, “7-day average”, “Touch to read”, and “Goal {n}”. `ml-auto` is physical. Y-axis labels use `textAnchor="end"` on the left. Scrubbing uses `clientX`, which is correct, but there is no detent, no snap, and no release state. One point looks like a bug, not a start.

**8. Logging a set is a form.**  
A machine tile opens `SetSheet`. Then you confirm Add. That is two taps for the common case, “same weight as last time,” even though `prefill()` already knows the numbers. The hint text inside `prefill` is English baked into `src/lib/workouts.ts`.

**9. Arabic is a shell.**  
The dictionary is large and the layout flips. These surfaces are still English when `lang === "ar"`:

- `WeightChart.tsx` legend and goal label
- `SetSheet.tsx`: “Last time”, “First time…”, “Save correction”, “Minutes per session”, “Top weight per session”, “best”
- `MachineSheet.tsx`: “Edit machine”, “Add a machine”
- `WorkoutScreen.tsx`: gym setup copy, “My gym”, “Recent workouts”, “Same as last time”, rest pill “Rest / Go / Skip”, aria labels “Fewer gym days”
- `HistoryScreen.tsx`: `describeDay` (“Mood”, “Habits”, “Slept”, “Worked out”, “Nothing logged”), “Forgot to log?”, month buttons
- `HabitSheet.tsx`: “Time”, “Every day”, “Every few days”, “Certain days”, “Empty means no ping”
- `SettingsScreen.tsx` `ReminderPermission`: “Allow reminders” and the permission sentences
- `WeekCard.tsx` `weightDelta`: `"± 0.0 kg"`
- `celebrate.ts` `STREAK_LINES` including “A whole week! 🔥” (English tests lock some of these; Arabic already has `cheer.*`)

**10. RTL cracks that are not the dictionary.**

- Physical CSS: `text-right` and `text-left` (`SettingsScreen` number field, `SetSheet`, `Toaster`), `ml-auto` (`WeightChart`), `mr-2` (`SetSheet`), `pl-4 pr-2` (rest pill in `WorkoutScreen`).
- Month chevrons: `HistoryScreen` uses `chevronLeft` for previous and `chevronRight` for next. In RTL the buttons swap sides with flex, but the arrows do not. Previous sits on the right and still points left.
- `.flip-rtl` exists and is unused by those chevrons.
- Sheen on `.journey-fill::after` and `.banner-fill` always travels left to right. There is no RTL keyframe.
- Chart time axis is left-to-right. That one should stay (see the RTL decision below). The legend and the goal label should not.
- Dock labels are 11px. Arabic at 11px is a blur.

**11. Cold start is a skeleton.**  
`TodayScreen` renders three grey blocks until `useToday`, settings, habits, and logs resolve. That is an honest loading state and it is also a blank app. The wedding date and the greeting do not need IndexedDB. They can paint from a tiny cache.

**12. Motion does not finish the gesture.**  
A tick sets a class, waits 700ms (`LINGER_MS`), then the row jumps into Done. There is no shared layout transition. Sheets slide on a fixed 320ms curve and cannot be dragged. The water control is a plus button; nothing fills. Completing the day toasts “🎉” and stops. Fine, and also the moment the app could feel made.

**13. Settings is one long hallway.**  
Language, habits, supplements, four show-cards, reminders, away, stands, gym, water, goals, theme, watch, backup, account, archive. All `.lift` cards with the same title style. Time Away, the thing that protects a streak on a trip, looks like the water-unit row.

**14. Haptics are a comment.**  
`haptics.ts` says iPhone ignores vibrate. Nothing else was designed to replace it. `done` is a 200-100-200 pattern that, on Android, feels like an alarm. That is the wrong instrument for “you finished the list.”

---

## 2. The direction

**Name: Paper and cedar.**

A warm paper notebook with one dark object: the wedding band on Today. Cedar green is ink, used when something is on or done. It is not a background for headers, sheets, chips, and the dock all at once.

Why this and not a new “fitness” look: the app is a private countdown, not a gym brand. Glass, neon, streaks-on-fire, and black dashboards all pull toward shame or performance. Paper is calm at 1am. Cedar is the color of “done” and of the average line. The wedding band is the only place the room goes dark, so the date still has weight.

What we stop doing: putting the green gradient on History, Workout, Weight, Settings, and every sheet. Those headers return to ink on paper. Sheets keep a grab handle and a calm top, not a second poster.

What we keep: the paper background, the rounded checks, the dock, Saturday-first weeks, Western digits in Arabic, the 7-day math, the away rule, undo, and the refusal to forecast weight gain.

---

## 3. Visual identity and tokens

All of this lands in `:root` and `[data-theme="dark"]` inside `src/app/globals.css`, then `@theme inline`. Components stop inventing hex.

### 3.1 Color

Light:

| Token | Hex | Use |
| --- | --- | --- |
| `--paper` | `#f3f0e8` | Page. Replaces `--bg`. |
| `--card` | `#fbf8f2` | Cards. Not pure white. Pure white is why the stack looks like a kit on warm paper. |
| `--sunken` | `#e7e1d4` | Fields, off chips, emoji wells. |
| `--line` | `#ddd6c8` | Hairlines. |
| `--ink` | `#1c2421` | Text. |
| `--ink-2` | `#5c675f` | Secondary. |
| `--ink-3` | `#6e756f` | Meta. Must stay ≥ 4.5:1 on paper and on card. |
| `--cedar` | `#1f6b58` | Done, on, the average line, the dock pill. Replaces `--accent`. |
| `--cedar-ink` | `#f4faf7` | Text on cedar. |
| `--cedar-soft` | `#e3f0ea` | Soft fills. |
| `--clay` | `#8a5a2a` | The two-miss mention, and form errors. Replaces `--rose` for judgment. |
| `--clay-soft` | `#f6ecdf` | The one-miss shrug. Replaces `--warm-soft`. |
| `--clay-ink` | `#8a5a2a` | One-miss text. Same family, no second hue. |

One miss and two misses share a clay family. Two misses is the ink, one miss is the soft wash. No rose. Input errors (“between 20 and 400 kg”) use clay too, so the app has no alarm red.

Dark, for OLED:

| Token | Hex | Note |
| --- | --- | --- |
| `--paper` | `#0e1211` | Not pure black. Pure black plus a green glow blooms. |
| `--card` | `#171c1a` | |
| `--sunken` | `#222a27` | |
| `--line` | `#313b37` | |
| `--ink` | `#eef2f0` | |
| `--cedar` | `#8fd0bf` | Dusty, not the current `#4cc0a2` neon. |
| `--cedar-ink` | `#08211b` | |
| `--cedar-soft` | `#1a3330` | |
| `--clay` | `#e0b57a` | Readable on paper, never red. |
| `--clay-soft` | `#2c2418` | |

Heatmap stays one cedar ramp (`--heat-0` … `--heat-4`). Selected state is a ring, not a new color (see History).

The wedding band is not a tokenized gradient used three times. It is one class, `.band`, used only by `CountdownCard`:

```css
background:
  radial-gradient(90% 140% at 100% 0%, rgb(255 255 255 / 0.16), transparent 46%),
  linear-gradient(168deg, #1b5c4d 0%, #102e28 70%);
```

Dark mode darkens it slightly (`#143f36` → `#0c221e`). It does not get brighter. Night time should feel quieter, not like a second theme of the same poster.

### 3.2 Type

Do not load a font on the first paint. A webfont would delay Today, which breaks the zero-splash law.

Roles:

| Role | English | Arabic | Size / line |
| --- | --- | --- | --- |
| Display figures | `.figure`: system sans, `tabular-nums`, lining figures, tracking −0.03em | Same stack, same Western digits. Do not put the countdown in Naskh. | 44px / 1.0 for the wedding count and the 7-day kg. 34px if the Arabic headline wraps. |
| Page title | system rounded, 28px / 1.1, ink, not white-on-green | system Arabic UI face, 26px / 1.25. No `uppercase`, no letter-spacing. | |
| Body | 17px / 1.35 | 17px / 1.5. Never 11px. | |
| Meta | 13px / 1.3, `--ink-2` | 14px / 1.45 | |
| Dock | 12px | 12px, labels already short (اليوم، السجل، التمرين، الوزن، الإعدادات) | |

Arabic stack, in order:

`"SF Arabic", "SF Pro AR", "Geeza Pro", "Noto Sans Arabic", "Segoe UI", Tahoma, sans-serif`

Remove `"Noto Naskh Arabic"` from the UI stack. Naskh’s contrast and long descenders make buttons look like a printed book. If we later load Noto Sans Arabic, it is `font-display: optional`, injected only after `lang=ar` is known, and the app must look finished when the download fails.

Figures never use the Arabic text face. `src/lib/dates.ts` already asks for `ar-IQ-u-nu-latn`. Keep that for every number: kg, cm, reps, days, percentages.

### 3.3 Space, radius, depth

4px grid. Page inset stays 16px (`px-4` on `<main>`). Stack gap on Today becomes 12px so the next tap clears the wedding band.

Radius:

| Token | Value | Use |
| --- | --- | --- |
| `--r-control` | 12px | Buttons, fields, emoji wells |
| `--r-row` | 16px | Habit rows, entries |
| `--r-card` | 22px | Cards |
| `--r-sheet` | 28px | Sheet top |
| pill | 999px | Dock, chips, checks |

Elevation, only four:

| Level | Shadow (light) | Use |
| --- | --- | --- |
| 0 | none | Paper, done rows |
| 1 | `0 1px 0 rgb(255 255 255 / 0.7) inset, 0 8px 20px rgb(28 36 33 / 0.05)` | Ordinary cards |
| 2 | `0 12px 28px rgb(28 36 33 / 0.10)` | The next-tap bar, the open sheet |
| 3 | existing dock blur | The dock only |

Dark shadows are black at 32% and 45%, no white inset. The wedding band keeps its own shadow and is not part of this scale.

`.page-hero` and `.sheet-hero` are retired as green posters. Page titles become a `PageHeader` on paper: kicker in `--ink-3`, title in `--ink`, optional figure on the end (History week share, Workout `done/goal`, Weight **average**). Sheets keep `.sheet-grab`, a paper header, and the close button in `--sunken` rather than white-on-green.

---

## 4. Motion, gesture, haptics

### 4.1 Physics

Stay on CSS. Add one easing vocabulary next to the durations in `:root`:

| Name | Duration | Curve | Use |
| --- | --- | --- | --- |
| tap | 140ms | `cubic-bezier(0.2, 0, 0, 1)` | Press scale 0.97. Already the idea of `.press`. |
| settle | 220ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Color, check draw, chip. |
| travel | 380ms | `linear(0, 0.16, 0.5, 0.84, 1.02, 1)` | Sheet, tab slide, next-bar swap. The `linear()` list is a spring with a little overshoot and no JS. |
| celebrate | 520ms | same spring, larger | Check burst, water surface, day-complete. |

Anything that must be interrupted (chart scrub, dragging a sheet down) uses pointer events and WAAPI, not a keyframe that has to finish. Do not add a gesture library for one sheet.

Sheets: keep `<dialog>` in `ui.tsx` (focus trap, Esc, backdrop). Add a downward drag on `.sheet-grab` that follows the finger and dismisses past 30% of the height. A tap on the backdrop still closes. Reduced motion: no follow, instant close, as today.

Tab slide: keep `PageEnter`. Forward means “toward Settings” in LTR and “toward Today” in RTL, which the sign flip already does. Do not add shared-element transitions between tabs. The routes do not share a node identity, and a fake shared element would lie.

Row completion: when a habit flips to done, it stays 220ms (color + check), then its height animates to 0 with `grid-template-rows: 1fr → 0fr` over 380ms if “show done” is off. Replace the hard 700ms timer jump in `TodoList`. If “show done” is on, it simply restyles and stays. No layout library.

Every new animation is added to the `prefers-reduced-motion: reduce` list at the bottom of `globals.css`.

### 4.2 Haptic map

`vibrate()` grows three patterns. The visual twin is required, because iPhone will not buzz.

| Moment | Name | Android pattern | What the eye does if there is no buzz |
| --- | --- | --- | --- |
| Water −, stand −, stepper | `tick` | 8ms | The figure ticks (`.figure-tick` already). |
| Habit tick, water +, stand + | `tap` | 12ms | Check draw + cedar fill. |
| Set logged, weight saved | `confirm` | 16ms | The new row is already there. No modal. |
| Whole list done | `done` | `[12, 40, 18]` | The ring pulses once. Not a 200ms alarm. |
| Chart scrub crosses a weigh-in | `tick` | 6ms | The hairline snaps and the readout changes. |
| Two-miss row | none | silent | Clay text only. A buzz here would be a scold. |

On the Capacitor build only, `src/lib/haptics.ts` may call `@capacitor/haptics` when `isNativeApp()` is true, with the same five meanings. The PWA path stays `navigator.vibrate` and does not pretend otherwise. One new dependency, native-only, never imported by the web first paint. If the import is awkward with the current web bundle, skip the plugin and keep vibrate. The visual twin is the real design.

### 4.3 Signature interactions

**Water, without a new gesture.**  
The + button stays one tap. Beside the count, a 28px well fills from the bottom by `count / goal`, cedar on `--sunken`, 220ms. At the goal it rests full. It does not splash, bounce, or ask for a drag. Minus lowers it. This is the existing counter’s face, in `TodoList`’s counter row and in the next-tap bar.

**The check.**  
Keep the stroke draw (`.check-draw`) and the small burst. Do not add confetti. The ring in the wedding band (`DayRing`) is the celebration when the list hits full: one `water-pulse`, then still.

**Next tap arriving.**  
When the current next row completes, the following row moves into the thumb bar with the travel spring. One row, not a carousel.

**Chart detent.**  
Scrubbing snaps the hairline to the nearest day. Crossing a day updates the readout above the plot (already the rule: the finger must not cover the number). No magnifier, no tooltip card.

---

## 5. Tab by tab

### 5.1 Today

Files: `src/components/today/TodayScreen.tsx`, `TodoList.tsx`, `CountdownCard.tsx`, `DayRing.tsx`, `SaturdayCard.tsx`, new `src/components/today/NextBar.tsx`.

**The band.**  
`CountdownCard` stays the only dark surface. Order, top to bottom, unchanged in meaning:

1. Greeting and the date, from `greetingKey` and `formatDay`.
2. The ring: done/total. It is a count, not a grade. “0/10” at 7pm is the work left, said by the ring, not by a red arc.
3. “Until the wedding” and the day count. At 7 days, 3 days, 1 day, and the morning of 27 March 2027 the kicker changes and the number stays. Copy lives in `i18n.ts` (`wedding.weekOut`, `wedding.soon`, already `wedding.tomorrow`, `wedding.today`). No extra illustration, no fireworks component.
4. The thin journey fill and one quiet line: day number, or percent, and the kilograms down if there are any. A gain already says “it’s okay, keep going” (`wedding.gained`). Keep that sentence. Do not color it clay.

**The next tap, in the thumb.**  
`NextBar` is `position: fixed` just above the dock (the `.above-dock` slot). It renders the same object `TodoList` currently flags as `featured`: the first open row of the current part of day.

- Habit: one tap toggles, same `toggle` in `TodayScreen`.
- Water or stands: the bar shows − and +, same handlers. The number and the fill sit in the bar.
- Sleep, weight, meals, mood, note: one tap opens the existing sheet. No second confirm.
- Workout on a gym day: one tap goes to `/workout`. “Log it again” stays a second button only when a previous session exists, as `side` does now.

The row is removed from the scrolling list so it is not on screen twice. The list keeps the other open rows and the done pile. Parts of the day (morning / day / evening) stay. The “Now” pill stays on the group that matches `partNow`.

When every item is done, `NextBar` unmounts. It does not show an “all done” strip. While the bar is on screen, `TodoList` adds bottom padding equal to the bar’s height so the last row clears it. That padding is removed with the bar.

Why a bar and not a bigger row: a bigger row still scrolls away. The thumb does not.

**Optional modules.**  
Mood, sleep, meals, notes, stands already obey settings flags in `checklist()` (`src/lib/todo.ts`). Keep that. When a flag flips, the row mounts or unmounts with the height spring so the list does not jump. Do not add a new “customize Today” sheet. Settings already has the four cards.

**Time of day, quietly.**  
`hourIn` already drives the greeting and `isEvening`. Extend that into the band only:

| Hour in `settings.timezone` | Band | Greeting (already) |
| --- | --- | --- |
| 5–11 | current cedar band | morning |
| 12–16 | same band, highlight sits lower (gradient origin 40% instead of 0%) | afternoon |
| 17–21 | band darkened 8% | evening |
| 22–4 | band darkened 16%, kicker is the existing “Still up?” | late |

No illustration swap. No “you should sleep” lecture. The late copy that already exists is enough.

**Saturday.**  
`SaturdayCard` stays a single sentence about the week that just ended (`src/lib/saturday.ts`). It appears only when `weekday === 6`. It sits under the band and above the list. It does not become a report.

**Away.**  
The away card stays one sentence plus “I’m back”. Returning (clearing `awayFrom` / `awayUntil`) gets a toast, not a sheet: English “Welcome back. Today counts again.” Arabic “أهلاً بعودتك. اليوم يُحسب.” One line, 3 seconds, the existing toaster.

**Empty.**  
No habits: the line `habits.empty` stays, and the next bar says the same sentence as a button that routes to Settings. One tap, no coach.

### 5.2 History

Files: `HistoryScreen.tsx`, `Heatmap.tsx`, `WeekCard.tsx`, `MoodHabitsCard.tsx`, `src/lib/streaks.ts` (`statusLine` only), `i18n.ts`.

**The week is a comparison, not a grade.**  
Replace the giant `0%` hero with two lines and one bar:

- “This week · 4 of 9 habits” (already `week.habits`).
- “Last week was 6 of 9” or “Last week was the same”, from the existing `week.up` / `week.same` / `week.fresh` keys.
- One cedar bar for this week’s share. Last week is the sentence, not a second scoreboard.

On Saturday before anything is logged, the line is “The week just started.” Arabic: “بدأ الأسبوع للتو.” Do not print 0%.

The six tiles (water, mood, sleep, meals, workouts, weight) stay. A dash is an empty tile, not a failure. Weight keeps week-average versus week-average (`weightDelta`). Move the `"± 0.0 kg"` string into `i18n.ts`.

**The calendar tells the truth while you hold a day.**  
Selected day: 2px cedar ring and a slight scale (`.heat-on` already scales). The heat fill stays. Today that is not selected keeps a quieter ring. Future days stay disabled. This is a class change in `Heatmap.tsx`, not a new component.

Month chevrons: in RTL, previous uses `chevronRight` and next uses `chevronLeft`, or both icons get `.flip-rtl`. Previous is always on the inline-start side. Add `aria-label` keys `hist.prev` and `hist.next`.

**The day list.**  
Habit rows are already cards. Keep them. The English paragraph from `describeDay` moves into `i18n.ts` (`hist.mood`, `hist.slept`, `hist.worked`, `hist.nothing`, `hist.fix`). “Forgot to log? Tap to fix it.” is already the right tone. Translate it. Do not add a confirm.

**Streaks, said without a zero.**  
`statusLine` splits the two miss states:

| Status | English | Arabic |
| --- | --- | --- |
| missed-once | “Yesterday slipped. Today is new.” | “فات الأمس. اليوم بداية جديدة.” |
| missed-twice | “A couple of days off. One tap starts again.” | “فاتت بضعة أيام. ضغطة واحدة تعيدك.” |

`streak.zero` is removed. No flame, no badge, no “broken”. The row’s subtext uses `--clay` for two misses and `--clay-soft` ink for one. The streak number in History’s three tiles can still show 0, because that screen is a record, not a nudge. The nudge lives on Today, and it does not say “0”.

**Mood and habits.**  
`MoodHabitsCard` stays a quiet comparison that appears only after enough moods exist. Do not add a chart library. Do not color a bad mood red. The existing copy (“which habits go with your better days”) is the right claim. Translate the leftover English around it in the same pass.

**Milestones.**  
`reachedMilestones` and the History list stay. They are a record of showing up, sorted newest first. They are not pushed onto Today except the toast that already fires from `celebrationFor`. Drop 🔥 and 🏆 from any new string. Existing English celebration lines that tests lock (“A whole week! 🔥”, “Every habit done today. Look at you go.”) stay exactly, unless we change the tests in the same commit. Arabic `cheer.*` can lose the fire when those strings are touched.

### 5.3 Workout

Files: `WorkoutScreen.tsx`, `SetSheet.tsx`, `MachineSheet.tsx`, `RestRing.tsx`, `src/lib/workouts.ts` (strings only), `i18n.ts`. Actions stay `addSet` / `repeatSession`.

**One tap after the first time.**  
`prefill()` already returns the last weight, reps, or minutes.

- First session on a machine: the tile opens the sheet, as now. You have to choose a weight once.
- After that: the tile’s main target calls `addSet` with the prefill and starts the rest timer. The row on the tile updates to “✓ 3 sets today” without a sheet. A small “change” affordance (the existing edit path) opens `SetSheet` when the number should move. That control is a 44px target on the corner, not the whole card. It calls `stopPropagation()` so the corner tap never also logs a set.
- The progress hint (“try 22.5 kg?”) stays a chip on the tile, one tap to accept. The hint strings move from `workouts.ts` into `i18n.ts`. The step math (1 kg under 10, 2.5 kg otherwise, `REPS_TO_PROGRESS`) does not change.

This removes a tap on the path that happens every set, and keeps the sheet for the path that needs a decision.

**Any set counts, said once.**  
Under the week dots, one quiet line: “Any set counts as a gym day.” Arabic: “أي جولة تُحسب كيوم تمرين.” Not a badge on the day.

**Week dots.**  
Keep the Sat-first row and the dim rest days. Today is a cedar ring, not a filled disc, unless a set was logged. A logged day is a filled disc. Do not fill today just because it is today. That mix-up is how the Today week strip currently paints “today” and “done” with the same green.

**Rest.**  
The pill stays skippable. Translate “Rest”, “Go”, “Skip”. It must not cover the next-tap bar on Today; it only exists on Workout, in `.above-dock`.

**Machines and recent days.**  
The grid of tiles stays. Empty gym keeps “tap each one you own” and moves that sentence into `i18n.ts`. Recent workouts stay cards. “Log it again” on Today stays.

**PR.**  
`isRecordToday` stays false on the first session. The line “New best” is a sentence in the sheet, not a medal on the tile. The small “PR” chip can stay; it is a fact about the set, not a rank.

### 5.4 Weight

Files: `WeightScreen.tsx`, `WeightChart.tsx`, `WeightSheet.tsx`. Math stays in `weightTrend.ts`. Do not retune the 7-day window or the projection floor.

**The hero is the average.**  
The header figure becomes the latest 7-day average, labeled “7-day” / “٧ أيام”. The raw weigh-in is the secondary line: “This morning 105.0”. If there is only one weigh-in, the header shows that kilogram and the caption is the existing `waist.one` idea applied to weight: “One weigh-in. The line starts after a few mornings.” (`wt.more` already says this under the chart. Move it up so it is the first thing you read.)

Tiles under the header, same four ideas, quieter:

- Since start, from `startWeightKg`. Down is cedar. Flat is ink. Up is clay, with no exclamation.
- To goal, only if `goalWeightKg` is set. “Goal reached” stays a sentence, not a badge shower.
- BMI, small, because it is a context number not a daily score.
- Waist, only if `showWaist` and a log exists.

**The chart.**  

- Average stroke 3.5px, cedar, round caps. This is the line you see from arm’s length.
- Daily dots 2.5px, `--ink-3` at 45% opacity. On scrub, the active dot becomes ink and the average dot becomes cedar, as now.
- Goal is a hairline in `--ink-3`, label `wt.goalLine` (“Goal 85”), not the English literal.
- Legend uses `wt.weighIn`, `wt.avgLegend`, `wt.touch`. `ml-auto` becomes `ms-auto`.
- Range chips stay 1 month / 3 months / all. 3 months remains the default. The selected chip is cedar ink on a soft cedar fill, not a solid disc competing with the line.
- Scrub: pointer math stays in `clientX` (physical pixels). Snap to the nearest point. On release, the hairline remains for 1.2s then fades, so you can read it after lifting the thumb. A mouse leave still clears immediately.
- RTL decision: **the plot stays left-to-right in both languages.** Time moves to the right, the same way the calendar grid lays days out. Y labels stay on the left of the plot. What flips is the legend row, the readout sentence, and the page around the chart. Do not mirror the path. Mirroring a time axis makes “before the wedding” run backwards and fights the Western digits.

**Waist.**  
`WaistChart` keeps its own scale and its own color (clay, not cedar, so it cannot be mistaken for kilograms). It stays a separate card under the weight chart. The weigh-in sheet keeps the optional waist field. Empty waist is not an error.

**Entries.**  
The card list stays. Each row shows the morning kilogram in ink and the average in `--ink-3`. Tapping still opens the sheet to fix that day. Delete stays inside the sheet, labeled, never a swipe-to-destroy. Swipe-to-delete is a second way to lose a number and it breaks the one-tap-is-for-logging rule.

**Projection.**  
The wedding sentence stays an estimate with “A guess, not a promise.” It appears only when `projectWeight` returns a value, which is only when the trend is down. Do not add an uphill forecast.

### 5.5 Settings

Files: `SettingsScreen.tsx`, `HabitSheet.tsx`, `AccountSection.tsx`, `BackupSection.tsx`, `WatchSection.tsx`, `i18n.ts`.

Group the hallway into four stacks. Same controls, new order, headings that say what the group is for. No new settings.

1. **Language.** The two big buttons stay. They already call `applyLocale` before `updateSettings`, so the flip is instant. Keep that order.
2. **Today.** Habits, supplements, the four show-cards, reminders, stand ping. The show-cards stay (they are the right control). Reminders copy moves into `i18n.ts`, including the permission button.
3. **Body.** Gym days, water, wedding date, weights, height, waist toggle, theme. Theme stays a three-way segmented control (system / light / dark) and still applies before paint via `THEME_SCRIPT`.
4. **The book.** Time Away, backup, account, archive.

**Time Away, as a sentence.**  
Not a labeled date row lost in the middle. One card:

“Days before you are back do not break a streak.”  
A single date field, “Back on”.  
If a date is set, the card fills `--cedar-soft` and the sentence becomes “Back on {date}. These days do not count as misses.”  
Clearing the date is clearing the field, or “I’m back” on Today. No wizard.

**Sync, one quiet line.**  
`useSyncState` already knows phase, email, and `pendingCount`. Put one line at the top of the book group:

- Signed out: “On this phone only.”
- Syncing: “Saving…”
- Offline with a pending count: “On this phone. {n} waiting to sync.”
- Idle: “Saved {when}.”
- Error: the existing `sync.error` in clay, plus the button that is already there.

Do not add a sync animation that loops forever. Do not move sign-in up to Today.

**Habit sheet.**  
Translate frequency, time, and the empty-means-no-ping line. The selected frequency chip is cedar. Weekday toggles stay Sat-first (`GymDays` already is). No new schedule types.

---

## 6. The quiet extras

These are the ones worth doing because they fit the book. Anything not listed here waits.

**Returning from away.** Toast, already specified. The heatmap treats those days as not eligible (already). Do not stamp them with an airplane icon. A gap in the heat is enough; the away card explained it.

**The week the wedding is close.**  
Only the band kicker changes. At 30 days: “A month to go.” At 7: “This week.” At 1: the existing “Tomorrow!” At 0: “Today’s the day.” After: “Married.” Arabic in the same keys. The list underneath does not change. Habits do not stop mattering on the wedding day; the app does not throw a modal.

**Two misses, the exact voice.**  
See the History table. The row does not shake, badge, or sort itself to the top as a punishment. It stays in its time-of-day place. Clay is the only signal.

**Cold start.**  
On every successful `updateSettings` and on boot after Dexie reads, write a paint cache to `localStorage` key `life-paint`: `{ weddingDate, journeyStart, language, theme }`. A script next to `THEME_SCRIPT` / `LOCALE_SCRIPT` does not render the list (it cannot). What it does: `TodayScreen`’s skeleton is replaced by a static band (date, greeting from the clock, wedding count from the cache) while hooks are `undefined`. When Dexie returns, the real `CountdownCard` replaces it. If the cache is missing, the skeleton stays. The cache is not read by sync and not written to Supabase. If it disagrees with Dexie, Dexie wins on the next frame.

**Optimistic ticks.**  
Habit, water, and stand already update Dexie and the hook re-renders. Keep that. Do not add a React Query layer. The next bar must update in the same turn as the tap, which it will if it reads the same hook result.

**Empty gym, empty scale, empty history.**  
One sentence each, already mostly written (`wt.none`, the gym setup line, “Nothing tracked yet on this day”). Translate the ones that are still inline English. No illustration set.

---

## 7. Arabic and RTL checklist

Decisions, so the pass does not relitigate them:

| Thing | Decision |
| --- | --- |
| Time charts and the calendar grid | Stay left-to-right. Time moves right. Western digits. |
| Page slide, dock pill, toggle knob | Already flipped. Keep. |
| Chevrons for previous / next | Flip. Previous points toward inline-start. |
| Check, plus, minus, close, trash, sun, gear, scale, dumbbell, cloud | Do not flip. They are not directional. |
| `chevronLeft` / `chevronRight` | Directional. Flip with `.flip-rtl` or swap by `dir`. |
| Emoji | Never flip. |
| Progress fill | Grows from inline-start. In RTL that is the right edge. Correct. |
| Sheen on the fill | Add a RTL keyframe that travels toward inline-end. Reduced motion already kills it. |
| `ml-` `mr-` `pl-` `pr-` `text-left` `text-right` `ml-auto` | Replace with logical properties (`ms`, `me`, `ps`, `pe`, `text-start`, `text-end`, `ms-auto`) in the files listed in the audit. |
| Mixed email in the account line | Keep `dir="ltr"` on the email span. Already there. |
| Numbers inside Arabic sentences | Western digits via the locale. The dictionary must not embed Arabic-Indic digits. |
| User-typed habit and machine names | `displayName` only translates the known starter list. Do not run names through a translator. |
| Dock | 12px minimum. Pill math in `BottomNav` stays. |
| Sheets | Grab handle is centered. Close button stays on inline-end (`justify-between` already does this). |
| Toaster and undo | `text-start`. They slide from the top; vertical motion does not flip. |

A manual pass in Arabic, on a 390px wide viewport, for all five tabs, one sheet, the chart scrub, and the dock. Then the same in dark. Screenshot is not enough: toggle a habit, add water, change language back to English, and confirm the direction flips without a reload (`applyLocale` already does this).

---

## 8. What this plan refuses

- A sixth tab, a dashboard, or a “weekly report” page.
- Streak flames, leagues, badges, share cards, or a public profile.
- A red, a shake, or a notification that says the streak broke.
- A confirm dialog before a tick, a glass of water, a set, or a weigh-in.
- Swipe-to-delete on history.
- Framer Motion, a chart library, a new state library, or next-intl.
- A webfont on the critical path.
- A login wall, a splash screen, or a coach that talks first.
- A Dexie version bump or a Supabase migration for visual work.
- Rewriting `withAverage`, `projectWeight`, `habitStats`, or sync conflict rules.
- Forecasting weight gain.
- Treating the paint cache as data.

---

## 9. Phases

Each phase is shippable on its own and leaves the app calmer than it found it. Do not start a phase by restyling every file “a bit.”

### Phase 1 — Ink, paper, and one dark band

**Why first:** until the green wallpaper is gone, every later layout fights the same poster.

**Create:** none.

**Modify:**

- `src/app/globals.css` — tokens in §3, `.band` only for the wedding card, retire `.page-hero` / `.sheet-hero` green, clay replaces rose for status, elevation scale, Arabic font stack, dock label 12px.
- `src/components/ui.tsx` — `PageHeader` and `Sheet` use paper.
- `src/components/today/CountdownCard.tsx` — uses `.band`. Time-of-day darkening can wait for Phase 4 if it slows this phase; the class hook should exist.
- Screens that use `PageHeader`: History, Workout, Weight, Settings. They inherit the paper header. No copy change yet.

**Dependencies:** none.

**Do not touch:** Dexie, sync, `todo.ts`, chart math.

**Done when:**

- Today’s band is the only dark green surface. The other four tabs open on paper with an ink title.
- Sheets open with a paper header and the grab handle.
- Light and dark both keep 4.5:1 on `--ink-3` over paper and card.
- Reduced motion still kills the sheen and the page slide.
- English and Arabic: titles do not overflow the header on a 390px screen. Arabic titles are not uppercase.
- In dark mode, `.band` has a bottom and edge hairline so `#0c221e` does not blend into `#0e1211`.
- Existing tests pass. No new schema.

### Phase 2 — Motion and haptics vocabulary

**Why:** later phases animate rows and the sheet. They need one curve, not five new ones.

**Modify:**

- `src/app/globals.css` — the four curves in §4.1, RTL sheen, reduced-motion list updated.
- `src/components/ui.tsx` — sheet drag-to-dismiss.
- `src/lib/haptics.ts` — `done` pattern shortened; comments name the visual twin.
- `src/components/today/TodoList.tsx` — row height collapse instead of the hard 700ms jump. Only when done rows are hidden.

**Dependencies:** none. Capacitor Haptics is optional and only if it stays off the web graph. Default is to skip it.

**Done when:**

- A habit tick still takes one tap and still undoes.
- Hiding done rows animates height. Showing them does not remove the row.
- Dragging a sheet down closes it; Esc and the backdrop still close it.
- `prefers-reduced-motion` disables the drag follow and the height animation.
- iPhone gets the visual twin with no JS error from `navigator.vibrate` being missing.

### Phase 3 — Today’s thumb, and the words for a miss

**Why:** this is the structural leap on the screen that opens.

**Create:** `src/components/today/NextBar.tsx`.

**Modify:**

- `TodayScreen.tsx` — passes the featured item to `NextBar`.
- `TodoList.tsx` — does not also render that item.
- `src/lib/streaks.ts` — `statusLine` splits one miss and two misses.
- `src/lib/i18n.ts` — new keys. Remove `streak.zero` only when nothing references it.
- `TodayScreen.tsx` tone map — both miss states use clay, two misses stronger.
- Water fill inside the counter row and the next bar. Same plus and minus handlers.

**Dependencies:** none.

**Done when:**

- The first open action of the current part of day sits above the dock and is reachable without scrolling, on a 390×844 screen, with the band expanded.
- Tapping it performs the same action as the old row (toggle, +1 water, open the same sheet).
- The action is not duplicated in the list.
- When the day is finished, `NextBar` is gone and the list’s extra bottom padding is gone with it.
- While the bar is visible, the last row is not hidden behind it.
- A one-miss row does not say “0”. A two-miss row does not say “0” and is not red.
- Undo still restores a tick, a glass, and a stand.
- Arabic: the bar is on the same edge, the fill grows from inline-start, the new sentences fit on two lines.

### Phase 4 — The scale tells the truth

**Why:** the average is already computed and already drawn. The page still worships the raw number.

**Modify:**

- `WeightScreen.tsx` — header shows the average; tiles and entries demote the raw kilogram; empty and one-point copy.
- `WeightChart.tsx` — stroke weights, opacity, snap scrub, i18n legend, logical CSS, goal label.
- `i18n.ts` — `wt.avgLegend`, `wt.weighIn`, `wt.goalLine`, `wt.one`, `wt.weekJust` if needed. Reuse `wt.touch`, `wt.more`.

**Do not modify:** `weightTrend.ts` behavior. Tests in `weightTrend.test.ts` stay green without edits unless a string assertion exists (it should not).

**Done when:**

- With two or more weigh-ins, the largest number on the page is the 7-day average.
- Daily dots are visibly quieter than the line in both themes.
- Scrubbing snaps between days and the readout stays above the finger.
- Arabic shows translated legend and goal text. The line still starts on the left.
- Logging today’s weight is still one tap from the button into the existing sheet, then Save. No new step.
- Delete remains inside the sheet.

### Phase 5 — The gym, one tap for the next set

**Why:** `prefill` already knows the number. The sheet is in the way.

**Modify:**

- `WorkoutScreen.tsx` — tile tap calls `addSet` when a previous set exists; a corner control opens the sheet; first-time tile still opens the sheet.
- `SetSheet.tsx`, `MachineSheet.tsx`, rest pill — strings to `i18n.ts`.
- `src/lib/workouts.ts` — hint text becomes keys or a small structured hint the UI translates. Step sizes unchanged.
- `i18n.ts`.

**Done when:**

- After one logged set, the next set on that machine is one tap and appears in “today” without the sheet.
- Changing the weight is still possible, in the sheet, and still starts from the prefill.
- The first-ever set still asks for a number. No silent 20 kg log.
- Rest timer still starts and still skips.
- A day with one set still counts toward `weekGym`.
- Arabic: setup copy, rest pill, and hints are translated.
- Undo for a repeated session still deletes the new set ids (`TodayScreen` already does this for “Log it again”). Every one-tap `addSet` offers that same 6-second undo toast.
- The corner control calls `stopPropagation()`. A tap there opens the sheet and does not log a set.

### Phase 6 — History without a grade

**Modify:**

- `WeekCard.tsx` — sentence plus one bar; Saturday-empty copy; weight delta translated.
- `Heatmap.tsx` — selection ring preserves heat.
- `HistoryScreen.tsx` — `describeDay` and aria labels through `i18n.ts`; chevrons flip in RTL.
- `MoodHabitsCard.tsx` — leftover English only, if any remains.

**Done when:**

- A brand-new week does not show a giant 0%.
- Selecting today still shows how full that day was.
- Previous month points the right way in Arabic.
- Toggling a past habit still writes a log and still undoes nothing unexpected (history toggles are intentional edits; they do not need a new confirm).
- Heat colors unchanged for the same done/eligible fraction (`level()` stays).

### Phase 7 — Settings as four rooms, RTL sweep, paint cache

**Modify:**

- `SettingsScreen.tsx` — reorder into the four groups; Time Away card; reminder strings.
- `HabitSheet.tsx` — translated schedule controls; logical CSS on the number field.
- `AccountSection.tsx` — the one-line status at the top of the book group. Sign-in flow unchanged.
- `src/lib/paintCache.ts` (new) and `TodayScreen.tsx` — first-frame band from `life-paint`.
- `src/app/layout.tsx` — only if the paint script must sit beside `THEME_SCRIPT`. Prefer reading the cache inside the client screen so the root layout stays a server component.
- Leftover physical CSS from the audit list.

**Done when:**

- Language still flips the whole app without a reload, before the settings write returns.
- Time Away still sets `awayFrom` / `awayUntil` with the same rules (return day counts, empty date clears).
- Sync still pulls then pushes. The new line matches `useSyncState` and does not trigger extra syncs.
- Cold load with a filled cache paints the wedding count before the list skeleton finishes. Cold load with an empty cache still shows the skeleton, not a crash.
- The cache is absent from backup JSON and from Supabase rows. Check `src/lib/backup.ts` and `sync.ts` do not grow a table.
- A full Arabic walk of all five tabs finds no English on the primary surfaces listed in §1.3.9, and no clipped dock label.

### Phase 8 — The last quiet layer

Only after 1–7 are in the hands of the person using it.

**Modify:**

- `CountdownCard.tsx` — hour darkening and the 30/7/1/0 kicker lines.
- `TodayScreen.tsx` — welcome-back toast when away is cleared.
- `i18n.ts` — those strings, both languages.
- `celebrate.ts` — only if we are ready to update `celebrate.test.ts` in the same commit. Otherwise leave the locked English lines alone.

**Done when:**

- Late night is a darker band, same layout, same taps.
- Clearing away shows one toast and does not write a fake habit log.
- The wedding morning changes the kicker and does not block the list.
- Reduced motion: the band does not animate the darkening.

---

## 10. Verification, every phase

On a 390×844 viewport, light and dark, English and Arabic:

1. Open `/`. The wedding band is visible without a login.
2. Count taps for: tick a habit, add water, log the next set on a known machine, open the weigh-in. None of those common paths may grow a tap versus this plan’s rule for that phase.
3. Turn the phone language to Arabic in Settings and walk all five tabs. `document.documentElement.dir` is `rtl`. Numbers are Western digits.
4. Toggle airplane mode. Tick a habit. It stays after reload. That is Dexie, and it must keep working.
5. `prefers-reduced-motion: reduce` leaves every control usable and still.
6. `npm test` stays green. If a phase changes a locked celebration string, the test changes in that commit and the English sentence is a choice, not an accident.
7. No new Dexie version unless a later, separate product change needs data. This plan does not.

Browser check is not a screenshot of the happy state. It is the tap, the other tab that reads the same log, the empty week, and the Arabic flip.

---

## 11. The bet

The app already has the right bones: one book, one thumb, a wedding date, a 7-day line, and a streak rule that knows the difference between a miss and a day off. The last months made every surface a green card. The upgrade is to take that green back until it means “done,” put the next tap under the thumb, let the average be the number you remember, and make Arabic the same instrument rather than a translated shell.

Paper. One dark band. Cedar for done. Clay for “a couple of days off.” Then stop.
