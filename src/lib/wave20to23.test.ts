import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clearPin, enablePin, isPinEnabled, normalizePinDigits, verifyPin } from "@/lib/appLock";
import { formatStampShare } from "@/components/us/Stamp";
import { AIM_PRESETS, snapAimToStep } from "@/components/us/health/Aim";
import { countJournalWords } from "@/lib/journal";

describe("Waves 20–23 helpers", () => {
  describe("appLock multilingual PIN", () => {
    const store = new Map<string, string>();
    const prevStorage = globalThis.localStorage;

    beforeEach(() => {
      store.clear();
      Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => { store.set(k, v); },
          removeItem: (k: string) => { store.delete(k); },
          clear: () => { store.clear(); },
          key: (i: number) => [...store.keys()][i] ?? null,
          get length() { return store.size; },
        },
      });
    });

    afterEach(() => {
      clearPin();
      Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: prevStorage,
      });
    });

    it("normalizes Western, Arabic-Indic, Persian, and mixed PIN strings to 4 ASCII digits", () => {
      expect(normalizePinDigits("1234")).toBe("1234");
      expect(normalizePinDigits("\u0661\u0662\u0663\u0664")).toBe("1234");
      expect(normalizePinDigits("\u06F9\u06F0\u06F8\u06F7")).toBe("9087");
      expect(normalizePinDigits("12-345")).toBe("1234");
    });

    it("round-trips enablePin / verifyPin across numeral scripts and clears cleanly", async () => {
      await enablePin("\u0664\u0663\u0662\u0661", "app");
      expect(isPinEnabled()).toBe(true);
      expect(await verifyPin("4321")).toBe(true);
      expect(await verifyPin("\u06F4\u06F3\u06F2\u06F1")).toBe(true);
      expect(await verifyPin("4320")).toBe(false);
      expect(await verifyPin("43")).toBe(false);
      clearPin();
      expect(isPinEnabled()).toBe(false);
    });
  });

  describe("formatStampShare", () => {
    it("formats English and Iraqi Arabic stamp highlights with optional split", () => {
      const en = formatStampShare({
        title: "Morning Walk",
        target: 100,
        unitLabel: "km",
        days: 14,
        mine: 60,
        theirs: 40,
        partnerName: "Sara",
        lang: "en",
      });
      expect(en).toContain("Morning Walk");
      expect(en).toContain("100 km");
      expect(en).toContain("14d");
      expect(en).toContain("Sara: 40");
      expect(en).toContain("Me: 60");

      const ar = formatStampShare({
        title: "مشي الصباح",
        target: 100,
        unitLabel: "كم",
        days: 14,
        lang: "ar",
      });
      expect(ar).toContain("100 كم");
      expect(ar).toContain("14 يوم");
      expect(ar).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
      expect(ar).not.toContain("(");
    });
  });

  describe("Aim presets and snapping", () => {
    it("exposes presets for core daily targets", () => {
      expect(AIM_PRESETS.steps).toEqual([6000, 8000, 10000, 12000]);
      expect(AIM_PRESETS.sleep).toEqual([7, 7.5, 8, 8.5]);
      expect(AIM_PRESETS.water).toEqual([6, 8, 10, 12]);
      expect(AIM_PRESETS.stand).toEqual([6, 8, 10, 12]);
    });

    it("snaps values to step increments and clamps within [min, max]", () => {
      expect(snapAimToStep(7740, 500, 1000, 30000)).toBe(7500);
      expect(snapAimToStep(7760, 500, 1000, 30000)).toBe(8000);
      expect(snapAimToStep(7.26, 0.5, 4, 12)).toBe(7.5);
      expect(snapAimToStep(2, 0.5, 4, 12)).toBe(4);
      expect(snapAimToStep(15, 0.5, 4, 12)).toBe(12);
      expect(snapAimToStep(Number.NaN, 1, 1, 20)).toBe(1);
    });
  });

  describe("countJournalWords", () => {
    it("counts words across blank, multiline English, and Arabic notes", () => {
      expect(countJournalWords("")).toBe(0);
      expect(countJournalWords("   \n\t  ")).toBe(0);
      expect(countJournalWords("One two\nthree   four")).toBe(4);
      expect(countJournalWords("اليوم كان حلو\nومليان طاقة")).toBe(5);
    });
  });
});
