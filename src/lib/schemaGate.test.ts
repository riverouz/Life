import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

describe("Schema & policy gate", () => {
  it("declares all new Duo RPCs in supabase/migrations", () => {
    const dir = join(ROOT, "supabase/migrations");
    const sql = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .map((f) => readFileSync(join(dir, f), "utf8"))
      .join("\n");
    for (const fn of ["duo_active_moves", "duo_game_tallies", "duo_posts_around", "duo_game_forfeit", "duo_pin", "duo_checklist_toggle"]) {
      expect(sql, `Missing SQL function ${fn}`).toContain(fn);
    }
  });

  it("contains zero backdrop-filter rules in src/app/*.css", () => {
    const cssDir = join(ROOT, "src/app");
    for (const f of readdirSync(cssDir).filter((n) => n.endsWith(".css"))) {
      const content = readFileSync(join(cssDir, f), "utf8");
      expect(content, `Found backdrop-filter in ${f}`).not.toMatch(/backdrop-filter\s*:(?!\s*none\b)/i);
    }
  });

  it("contains zero Arabic-Indic digits or Persian letters in upgraded copy modules", () => {
    const bad = /[\u0660-\u0669\u06F0-\u06F9\u06CC\u06A9]/;
    for (const rel of [
      "src/lib/duo/copy.ts",
      "src/lib/coach.ts",
      "src/lib/quickParse.ts",
      "src/lib/duo/games/wave.ts",
      "src/lib/duo/games/snap.ts",
      "src/lib/duo/games/wordlock.ts",
      "src/components/us/art/StudioArt.tsx",
      "src/components/us/hub/CompactHero.tsx",
      "src/components/us/hub/InputHub.tsx",
      "src/components/us/hub/TogetherShowcase.tsx",
      "src/components/us/QuickRadial.tsx",
      "src/lib/duo/worldSync.ts",
      "src/lib/duo/arcade.ts",
      "src/components/us/Spotlight.tsx",
      "src/components/us/onward/PeaHome.tsx",
      "src/components/us/onward/LoveJar.tsx",
      "src/components/us/onward/OurDates.tsx",
      "src/components/us/onward/Spinner.tsx",
      "src/components/us/onward/Couch.tsx",
      "src/components/us/games/Wave.tsx",
      "src/components/us/games/Corpse.tsx",
      "src/components/us/games/WordLock.tsx",
      "src/components/us/games/Hearts.tsx",
      "src/components/us/games/Snap.tsx",
      "src/components/us/games/Flip.tsx",
      "src/components/us/chat/Plus.tsx",
      "src/lib/applyQuickActions.ts",
      "src/lib/sounds.ts",
      "src/components/us/calm/Calm.tsx",
      "src/components/us/VoiceBar.tsx",
      "src/components/us/log/Log.tsx",
      "src/components/us/chat/Room.tsx",
      "src/components/us/chat/Menu.tsx",
      "src/components/us/games/End.tsx",
      "src/components/workout/SetSheet.tsx",
      "src/components/workout/WorkoutScreen.tsx",
      "src/components/weight/WeightScreen.tsx",
      "src/components/settings/Diagnostics.tsx",
      "src/components/us/onward/Votes.tsx",
      "src/lib/duo/habits.ts",
      "src/components/us/Home.tsx",
      "src/lib/journeySummary.ts",
      "src/lib/journal.ts",
      "src/components/history/HistoryScreen.tsx",
      "src/components/history/JournalPanel.tsx",
      "src/components/care/CalmPage.tsx",
      "src/components/care/FoodPage.tsx",
      "src/components/us/health/Shelf.tsx",
      "src/components/us/food/Table.tsx",
      "src/components/us/games/Arena.tsx",
      "src/components/us/games/boards.tsx",
      "src/components/us/chat/Line.tsx",
      "src/components/us/Pulse.tsx",
      "src/components/us/health/useTick.ts",
      "src/components/us/CoachBanner.tsx",
      "src/components/us/Me.tsx",
      "src/components/us/me/Tasks.tsx",
      "src/lib/spotlight.ts",
      "src/components/us/games/Draw.tsx",
      "src/components/us/games/Know.tsx",
      "src/components/us/games/Lines.tsx",
      "src/components/settings/AccountSection.tsx",
      "src/components/us/evening/Evening.tsx",
      "src/components/us/Question.tsx",
      "src/components/us/Duel.tsx",
      "src/components/us/health/Stat.tsx",
      "src/components/care/WeeklyReport.tsx",
      "src/components/care/Cards.tsx",
      "src/lib/homeLayout.ts",
      "src/lib/duo/letters.ts",
      "src/components/us/onward/Letters.tsx",
      "src/components/us/onward/Numbers.tsx",
      "src/components/us/habits/Habits.tsx",
      "src/components/us/GoalRoad.tsx",
      "src/components/us/Jobs.tsx",
      "src/components/us/onward/Things.tsx",
      "src/lib/duo/day.ts",
      "src/components/us/onward/TheDay.tsx",
      "src/components/us/onward/Wardrobe.tsx",
      "src/components/us/Plates.tsx",
      "src/components/us/Album.tsx",
      "src/components/us/night/Night.tsx",
      "src/components/us/health/Tonight.tsx",
      "src/components/us/health/BedTimes.tsx",
      "src/components/us/habits/Two.tsx",
      "src/components/us/cake/Cake.tsx",
      "src/components/us/health/Together.tsx",
      "src/lib/measures.ts",
      "src/components/weight/Measures.tsx",
      "src/lib/restTimer.ts",
      "src/components/workout/Rest.tsx",
      "src/components/care/Breathing.tsx",
      "src/components/care/Worry.tsx",
      "src/components/care/Craving.tsx",
      "src/components/care/Reframe.tsx",
      "src/components/us/chat/Viewer.tsx",
      "src/components/us/Day.tsx",
      "src/components/weight/Suit.tsx",
      "src/components/weight/Photos.tsx",
      "src/components/workout/MachineSheet.tsx",
      "src/components/care/Speech.tsx",
      "src/components/us/story/Story.tsx",
      "src/components/us/story/Month.tsx",
      "src/components/history/MonthTab.tsx",
      "src/components/us/me/WeekGrid.tsx",
      "src/components/us/me/Nights.tsx",
      "src/components/us/me/Moments.tsx",
      "src/lib/appLock.ts",
      "src/components/AppLock.tsx",
      "src/components/settings/You.tsx",
      "src/components/settings/BackupSection.tsx",
      "src/components/us/Stamp.tsx",
      "src/components/us/chat/Answer.tsx",
      "src/components/us/me/Shelf.tsx",
      "src/components/us/me/Road.tsx",
      "src/components/us/me/WeekCard.tsx",
      "src/components/us/health/Aim.tsx",
      "src/components/us/health/Ease.tsx",
      "src/components/us/health/Fix.tsx",
      "src/components/care/CalmCheck.tsx",
      "src/components/care/Posture.tsx",
      "src/components/care/BodyScan.tsx",
      "src/components/care/Checklist.tsx",
      "src/components/care/BodyClock.tsx",
      "src/components/care/JournalSheet.tsx",
      "src/components/care/Wedding.tsx",
      "src/components/care/JourneyStory.tsx",
      "src/components/care/ShareCountdown.tsx",
      "src/components/care/Food.tsx",
      "src/components/settings/SettingsScreen.tsx",
      "src/components/settings/Alerts.tsx",
      "src/components/settings/WatchSection.tsx",
      "src/components/settings/fields.tsx",
      "src/components/history/MoodHabitsCard.tsx",
      "src/components/weight/WeightChart.tsx",
      "src/components/history/Nest.tsx",
      "src/components/us/health/Tiles.tsx",
      "src/components/us/Both.tsx",
      "src/components/today/MonthAgo.tsx",
      "src/components/us/Chat.tsx",
      "src/components/us/News.tsx",
      "src/components/us/Play.tsx",
      "src/components/us/games/Throw.tsx",
      "src/components/us/onward/HomeCards.tsx",
      "src/components/us/onward/DayCard.tsx",
      "src/components/us/habits/TwoMonths.tsx",
      "src/components/us/habits/TwoStrip.tsx",
      "src/components/us/log/Food.tsx",
      "src/components/us/log/More.tsx",
      "src/components/us/log/NightPan.tsx",
      "src/components/today/AppUpdateCard.tsx",
      "src/components/today/LettersOpen.tsx",
      "src/components/today/WeddingDay.tsx",
      "src/components/us/Meet.tsx",
      "src/components/us/Voice.tsx",
      "src/components/us/GoalCard.tsx",
      "src/components/us/DuelCard.tsx",
      "src/components/us/onward/ThenCard.tsx",
      "src/components/history/PaceCard.tsx",
      "src/components/history/WeekCard.tsx",
      "src/components/history/StatsCard.tsx",
      "src/components/us/log/Stepper.tsx",
      "src/components/us/log/Mood.tsx",
      "src/components/us/health/Whys.tsx",
      "src/components/us/log/AskShare.tsx",
      "src/components/us/Wedding.tsx",
      "src/components/us/Backup.tsx",
      "src/components/us/Book.tsx",
      "src/components/us/Months.tsx",
      "src/components/workout/PhaseCard.tsx",
      "src/components/GymDays.tsx",
      "src/components/care/Tip.tsx",
      "src/components/today/MilestoneOverlay.tsx",
      "src/components/us/me/Way.tsx",
      "src/components/us/chat/Emoji.tsx",
      "src/components/us/First.tsx",
      "src/components/us/chat/Event.tsx",
      "src/components/us/Dock.tsx",
      "src/components/Segments.tsx",
      "src/components/us/me/Page.tsx",
      "src/components/ToolList.tsx",
      "src/components/UndoBar.tsx",
      "src/components/Toaster.tsx",
      "src/components/us/log/Ticks.tsx",
      "src/components/us/health/HomeDay.tsx",
      "src/components/us/health/Board.tsx",
      "src/components/us/health/Road.tsx",
      "src/components/us/health/ShelfDoor.tsx",
      "src/components/us/health/Peek.tsx",
      "src/components/us/Now.tsx",
      "src/components/us/night/Card.tsx",
      "src/components/PullToRefresh.tsx",
      "src/components/us/Hello.tsx",
      "src/components/us/Two.tsx",
      "src/components/us/health/Rings.tsx",
      "src/components/us/games/Preview.tsx",
      "src/components/workout/Kit.tsx",
      "src/lib/brainDump.ts",
      "src/lib/back.ts",
      "src/components/Nav.tsx",
      "src/components/us/DuoSync.tsx",
      "src/components/us/Garden.tsx",
      "src/components/ui.tsx",
      "src/components/us/parts.tsx",
      "src/components/care/PlanHub.tsx",
      "src/components/care/CareScreen.tsx",
      "src/components/SegRing.tsx",
      "src/components/us/health/AutoTicks.tsx",
      "src/components/QuickLaunch.tsx",
      "src/app/error.tsx",
      "src/app/not-found.tsx",
      "src/lib/duo/homeRoom.ts",
      "src/lib/duo/bloom.ts",
      "src/lib/duo/usePush.ts",
      "src/lib/actions.ts",
      "src/lib/duo/store.ts",
      "src/lib/sync.ts",
      "src/lib/pull.ts",
      "src/lib/nativeReminders.ts",
      "src/lib/healthBridge.ts",
      "src/lib/routines.ts",
      "src/lib/duo/album.ts",
      "src/lib/duo/thumbs.ts",
      "src/lib/backup.ts",
      "src/lib/touch.ts",
      "src/lib/updates.ts",
      "src/lib/photos.ts",
      "src/lib/photoSize.ts",
      "src/lib/saveFile.ts",
      "src/lib/cryptoBackup.ts",
      "src/lib/duo/share.ts",
      "src/lib/duo/voice.ts",
      "src/lib/suit.ts",
      "src/lib/weightTrend.ts",
      "src/lib/habitMonth.ts",
      "src/lib/monthLook.ts",
      "src/lib/care.ts",
      "src/lib/checklist.ts",
      "src/lib/bigDay.ts",
      "src/lib/dance.ts",
      "src/lib/evening.ts",
      "src/lib/report.ts",
      "src/lib/shareCard.ts",
      "src/lib/shareLink.ts",
      "src/lib/drafts.ts",
      "src/lib/speech.ts",
      "src/lib/breathe.ts",
      "src/lib/duo/night.ts",
      "src/lib/pdf.ts",
      "src/lib/weekStory.ts",
      "src/lib/monthStory.ts",
      "src/lib/onThisDay.ts",
      "src/lib/calm.ts",
      "src/lib/meals.ts",
      "src/lib/duo/storyCard.ts",
      "src/lib/duo/stories.ts",
      "src/lib/duo/cake.ts",
      "src/lib/duo/things.ts",
      "src/lib/duo/wear.ts",
      "src/lib/duo/vote.ts",
      "src/lib/duo/book.ts",
      "src/lib/duo/garden.ts",
      "src/lib/duo/meet.ts",
      "src/lib/duo/jobs.ts",
      "src/lib/duo/then.ts",
      "src/lib/duo/overlay.ts",
      "src/lib/duo/build.ts",
      "src/lib/duo/marks.ts",
      "src/lib/duo/rules.ts",
      "src/lib/duo/waiting.ts",
      "src/lib/duo/flower.ts",
      "src/lib/duo/lifted.ts",
      "src/lib/dates.ts",
      "src/lib/nights.ts",
      "src/lib/insights.ts",
      "src/lib/pace.ts",
      "src/lib/waterGoal.ts",
      "src/lib/weekGrid.ts",
      "src/lib/supply.ts",
      "src/lib/months.ts",
      "src/lib/badges.ts",
      "src/lib/flight.ts",
      "src/lib/table.ts",
      "src/lib/streaks.ts",
      "src/lib/appUpdate.ts",
      "src/lib/authLink.ts",
      "src/lib/auto.ts",
      "src/lib/autoRun.ts",
      "src/lib/bedTimes.ts",
      "src/lib/burst.ts",
      "src/lib/celebrate.ts",
      "src/lib/challenge.ts",
      "src/lib/chime.ts",
      "src/lib/cinema.ts",
      "src/lib/clicks.ts",
      "src/lib/dishNames.ts",
      "src/lib/duo/games/corpse.ts",
      "src/lib/duo/games/dots.ts",
      "src/lib/duo/games/flip.ts",
      "src/lib/duo/games/four.ts",
      "src/lib/duo/games/hearts.ts",
      "src/lib/duo/games/pairs.ts",
      "src/lib/duo/games/pictures.ts",
      "src/lib/duo/games/tug.ts",
      "src/lib/duo/games/words.ts",
      "src/lib/duo/chat.ts",
      "src/lib/duo/chatExtras.ts",
      "src/lib/duo/mission.ts",
    ]) {
      const text = readFileSync(join(ROOT, rel), "utf8");
      expect(bad.test(text), `Disallowed digit or Persian letter in ${rel}`).toBe(false);
    }
    const walkTsx = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = join(dir, entry.name);
        return entry.isDirectory() ? walkTsx(full) : full.endsWith(".tsx") && !full.endsWith(".test.tsx") ? [full] : [];
      });
    for (const file of [...walkTsx(join(ROOT, "src/components")), ...walkTsx(join(ROOT, "src/app"))]) {
      const text = readFileSync(file, "utf8");
      expect(bad.test(text), `Disallowed digit or Persian letter in ${file}`).toBe(false);
    }
  });

  it("wraps all localStorage and sessionStorage accesses in try/catch across src/", () => {
    const walkSrc = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = join(dir, entry.name);
        return entry.isDirectory()
          ? walkSrc(full)
          : /\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name)
            ? [full]
            : [];
      });
    for (const file of walkSrc(join(ROOT, "src"))) {
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("*")) return;
        if (!/\b(localStorage|sessionStorage)\./.test(line)) return;
        if (/SCRIPT\s*=/.test(line) && /try\s*\{/.test(line)) return;
        const windowText = lines.slice(Math.max(0, idx - 14), idx + 1).join("\n");
        expect(windowText, `Unguarded storage access in ${file}:${idx + 1}: ${trimmed}`).toMatch(/\btry\s*\{/);
      });
    }
  });

  it("contains zero :active transform: scale rules in src/app/*.css", () => {
    const cssDir = join(ROOT, "src/app");
    for (const f of readdirSync(cssDir).filter((n) => n.endsWith(".css"))) {
      const content = readFileSync(join(cssDir, f), "utf8");
      expect(content, `Found :active transform: scale in ${f}`).not.toMatch(/:active\s*\{[^}]*transform\s*:\s*scale\b/i);
    }
  });

  it("keeps studio.css keyframes compositor-only", () => {
    const css = readFileSync(join(ROOT, "src/app/studio.css"), "utf8");
    const blocks = [...css.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?\})\s*\}/g)].map((m) => m[1]);
    for (const body of blocks) {
      expect(body).not.toMatch(/\b(width|height|margin|top|left|right|bottom|box-shadow)\s*:/);
    }
  });

  it("avoids synchronous Date.now() / new Date() initializers and blocking confirm() / prompt() in Client Components", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = join(dir, entry.name);
        return entry.isDirectory() ? walk(full) : full.endsWith(".tsx") ? [full] : [];
      });
    for (const file of walk(join(ROOT, "src/components"))) {
      const text = readFileSync(file, "utf8");
      expect(text, `Found useState(() => Date.now()) in ${file}`).not.toContain("useState(() => Date.now())");
      expect(text, `Found synchronous new Date() inside useState in ${file}`).not.toMatch(/useState(?:<[^>]+>)?\(\s*\(\)\s*=>[\s\S]{0,120}?new Date\(\)/);
      expect(text, `Found blocking confirm() in ${file}`).not.toMatch(/\b(?:window\.)?confirm\s*\(/);
      expect(text, `Found blocking prompt() in ${file}`).not.toMatch(/\b(?:window\.)?prompt\s*\(/);
    }
  });

  it("has valid app-version.json with positive integer android build", () => {
    const v = JSON.parse(readFileSync(join(ROOT, "app-version.json"), "utf8")) as { android: unknown };
    expect(Number.isInteger(v.android) && (v.android as number) >= 18).toBe(true);
  });
});
