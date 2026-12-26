import { describe, expect, it } from "vitest";
import { formatGameShareLine } from "./duo/arcade";
import type { Thing } from "./duo/types";
import { buildJarNote, resolveWeeklyStake } from "./duo/worldSync";
import { parseQuickLog } from "./quickParse";
import { MIXER_PRESETS, mixerState, onMixer } from "./sounds";

const BAD_DIGITS_OR_PERSIAN = /[\u0660-\u0669\u06F0-\u06F9\u06CC\u06A9]/;

describe("Wave 4 — Quick-Log calm & meal parsing", () => {
  it("parses English and Arabic calm durations and default 5m", () => {
    expect(parseQuickLog("calm 5")).toEqual([
      { kind: "calm", minutes: 5, label: { en: "5m calm", ar: "هدوء 5د" } },
    ]);
    expect(parseQuickLog("breathe 12")).toEqual([
      { kind: "calm", minutes: 12, label: { en: "12m calm", ar: "هدوء 12د" } },
    ]);
    expect(parseQuickLog("تنفس 8")).toEqual([
      { kind: "calm", minutes: 8, label: { en: "8m calm", ar: "هدوء 8د" } },
    ]);
    expect(parseQuickLog("هدوء")).toEqual([
      { kind: "calm", minutes: 5, label: { en: "5m calm", ar: "هدوء 5د" } },
    ]);
  });

  it("parses explicit and generic meals in EN and Iraqi AR", () => {
    expect(parseQuickLog("ate kebab")).toEqual([
      { kind: "meal", slot: undefined, dish: "kebab", label: { en: "Meal: kebab", ar: "وجبة: kebab" } },
    ]);
    expect(parseQuickLog("lunch dolma")).toEqual([
      { kind: "meal", slot: "lunch", dish: "dolma", label: { en: "Meal: dolma", ar: "وجبة: dolma" } },
    ]);
    expect(parseQuickLog("فطور بيض وطماطة")).toEqual([
      { kind: "meal", slot: "breakfast", dish: "بيض وطماطة", label: { en: "Meal: بيض وطماطة", ar: "وجبة: بيض وطماطة" } },
    ]);
    expect(parseQuickLog("غداء برياني")).toEqual([
      { kind: "meal", slot: "lunch", dish: "برياني", label: { en: "Meal: برياني", ar: "وجبة: برياني" } },
    ]);
  });

  it("handles combined multi-log lines and isolates todo prefixes", () => {
    const combined = parseQuickLog("2 water, tea, calm 10");
    expect(combined.map((a) => a.kind)).toEqual(["water", "tea", "calm"]);

    expect(parseQuickLog("todo calm 5 ate kebab")).toEqual([
      { kind: "task", title: "calm 5 ate kebab", label: { en: "Task: calm 5 ate kebab", ar: "مهمة: calm 5 ate kebab" } },
    ]);
  });
});

describe("Wave 4 — Sleep Mixer presets & store", () => {
  it("provides 4 valid bilingual presets inside 0..1", () => {
    expect(MIXER_PRESETS).toHaveLength(4);
    for (const p of MIXER_PRESETS) {
      expect(p.en.length).toBeGreaterThan(0);
      expect(p.ar.length).toBeGreaterThan(0);
      expect(BAD_DIGITS_OR_PERSIAN.test(p.ar)).toBe(false);
      for (const lv of [p.levels.rain, p.levels.warmth, p.levels.wind]) {
        expect(lv).toBeGreaterThanOrEqual(0);
        expect(lv).toBeLessThanOrEqual(1);
      }
    }
  });

  it("starts inactive and unsubscribes cleanly", () => {
    const snap = mixerState();
    expect(snap.active).toBe(false);
    expect(snap.endsAt).toBeNull();
    const unsub = onMixer(() => {});
    expect(typeof unsub).toBe("function");
    unsub();
  });
});

describe("Wave 4 — Love Jar note builder & synced weekly stake resolution", () => {
  it("trims whitespace and clamps body to 240 chars", () => {
    const long = `   ${"a".repeat(260)}   `;
    const note = buildJarNote(long, "  Ali  ", "2026-12-26T10:00:00Z", "n1");
    expect(note.id).toBe("n1");
    expect(note.by).toBe("Ali");
    expect(note.body.length).toBe(240);
    expect(note.at).toBe("2026-12-26T10:00:00Z");
  });

  it("prioritizes synced duo_things over local fallback and default prize", () => {
    const things: Thing[] = [
      { id: "stake-2026-12-26", list: "stakes", title: "Coffee treat", kind: "2026-12-26", note: null, who: null, day: null, at: "2026-12-26T00:00:00Z", done_at: null, done_by: null },
    ];
    expect(resolveWeeklyStake(things, "2026-12-26", "Local stake", "Default")).toBe("Coffee treat");
    expect(resolveWeeklyStake([], "2026-12-26", "  Local stake  ", "Default")).toBe("Local stake");
    expect(resolveWeeklyStake([], "2026-12-26", "   ", "Default prize")).toBe("Default prize");
  });
});

describe("Wave 4 — Arcade share lines", () => {
  it("formats bilingual victory/draw/coop lines using Western digits only", () => {
    const enWon = formatGameShareLine({ gameName: "Connect Four", lang: "en", outcome: "won", mine: 3, theirs: 2, stake: "Coffee" });
    const arWon = formatGameShareLine({ gameName: "أربعة بالصف", lang: "ar", outcome: "won", mine: 3, theirs: 2, stake: "قهوة" });
    const enLost = formatGameShareLine({ gameName: "Dots", lang: "en", outcome: "lost", mine: 1, theirs: 2 });
    const arDraw = formatGameShareLine({ gameName: "نقاط", lang: "ar", outcome: "draw", mine: 2, theirs: 2 });
    const enCoop = formatGameShareLine({ gameName: "Draw", lang: "en", outcome: "coop-win" });

    expect(enWon).toBe("🏆 Won Connect Four! (3–2) · Coffee");
    expect(arWon).toBe("🏆 فزت في أربعة بالصف! (3–2) · قهوة");
    expect(enLost).toContain("Good game");
    expect(arDraw).toContain("تعادل");
    expect(enCoop).toContain("together");
    for (const line of [enWon, arWon, enLost, arDraw, enCoop]) {
      expect(BAD_DIGITS_OR_PERSIAN.test(line)).toBe(false);
    }
  });
});
