import { describe, expect, it } from "vitest";
import { toPdf } from "./pdf";
import { asleepBy, calmDays, calmMinutes, nightAtOf, nightHolds, nightHours } from "./calm";
import { lookBack, tilt } from "./onThisDay";
import { cakeScore, layerScore, slideAt, stackOf } from "./duo/cake";
import { ideasLeft, KINDS } from "./duo/things";
import { cutPlan, journeyFacts } from "./bigDay";
import { cleanShared, readShareLink, shareLink } from "./shareLink";
import { reached } from "./monthStory";

describe("Waves 68-71 hardening & edge-case guards", () => {
  it("sanitizes invalid PDF page and image dimensions in toPdf()", async () => {
    const fakeJpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
    const pdf = toPdf([{ jpeg: fakeJpeg, w: Number.NaN, h: -50 }], [0, Number.POSITIVE_INFINITY]);
    const text = await pdf.text();
    expect(text).toContain("/MediaBox[0 0 419.53 595.28]");
    expect(text).toContain("/Width 1/Height 1");
    expect(text).not.toContain("NaN");
  });

  it("validates clock bounds and non-finite inputs in calm.ts", () => {
    expect(calmMinutes(Number.NaN)).toBe(0);
    expect(calmMinutes(45)).toBe(1);
    expect(asleepBy("99:99", 8)).toBe("23:00");
    expect(asleepBy("07:00", Number.NaN)).toBe("23:00");
    expect(asleepBy("07:00", 8)).toBe("23:00");
    expect(nightAtOf({ deleted: false, data: { bed: 1380, wake: "25:99" } })).toBeNull();
    expect(nightAtOf({ deleted: false, data: { bed: 1380, wake: "07:00" } })).toEqual({ bed: 1380, wake: "07:00" });
    expect(nightHours({ bed: 1380, wake: "bad" })).toBe(0);
    expect(nightHolds({ bed: 1380, wake: "07:00" }, Number.NaN)).toBe(false);
    expect(calmDays([{ day: "2026-12-01", deleted: false, data: { minutes: Number.NaN } }]).size).toBe(0);
  });

  it("guards non-finite weights and tilt in onThisDay.ts", () => {
    expect(tilt(Number.NaN)).toBe(0);
    expect(tilt(-2)).toBe(0);
    expect(tilt(4)).toBeCloseTo(11.4, 5);
    const lb = lookBack(
      [
        { day: "2026-11-01", weightKg: Number.NaN },
        { day: "2026-11-01", weightKg: 82 },
        { day: "2026-12-01", weightKg: 80 },
      ],
      [],
      "2026-12-01",
    );
    expect(lb?.lostKg).toBe(2);
  });

  it("guards slideAt, stackOf, and layerScore in duo/cake.ts", () => {
    expect(slideAt({ from: 1, secs: 0 }, 1)).toBe(0);
    expect(slideAt({ from: 1, secs: 2 }, Number.NaN)).toBe(0);
    expect(layerScore(Number.NaN)).toBe(0);
    expect(cakeScore([0, Number.NaN])).toBe(5000);
    const extra = stackOf([0, 0, 0, 0, 0, 500]);
    expect(extra[5].fell).toBe(true);
  });

  it("deduplicates trimmed Arabic and English ideas in duo/things.ts", () => {
    const kitchen = KINDS.home[0];
    const left = ideasLeft(kitchen, [
      { id: "1", list: "home", title: "  ثلاجة  ", note: null, kind: "kitchen", who: null, day: null, clock: null, done_at: null, done_by: null, at: "2026-12-01" },
      { id: "2", list: "home", title: "COOKER", note: null, kind: "kitchen", who: null, day: null, clock: null, done_at: null, done_by: null, at: "2026-12-01" },
    ]);
    expect(left.some((x) => x[0] === "Fridge" || x[0] === "Cooker")).toBe(false);
  });

  it("guards non-finite left/weights in bigDay.ts and invalid dates/clocks in shareLink.ts", () => {
    expect(cutPlan(Number.NaN, "2027-06-01")).toEqual([]);
    const facts = journeyFacts({
      start: "2026-12-01",
      wedding: "2027-06-01",
      startKg: Number.NaN,
      weights: [
        { day: "2026-12-05", weightKg: Number.NaN },
        { day: "2026-12-06", weightKg: 85 },
        { day: "2027-01-01", weightKg: 82 },
      ],
      active: ["2026-12-06"],
      workouts: 3,
    });
    expect(facts.startKg).toBe(85);
    expect(facts.changeKg).toBe(-3);

    expect(cleanShared({ d: "2026-02-31", l: "en", p: [] })).toBeNull();
    expect(cleanShared({ d: "2027-06-01", l: "ar", p: [["99:99", "Bad"], ["19:30", "Zaffa"]] })).toEqual({
      d: "2027-06-01",
      l: "ar",
      p: [["19:30", "Zaffa"]],
    });
    const url = shareLink({ d: "2027-06-01", l: "en", p: [["18:00", "Dinner"]] });
    expect(readShareLink(url)?.p).toEqual([["18:00", "Dinner"]]);
  });

  it("guards reached() against non-finite and negative km in monthStory.ts", () => {
    expect(reached(Number.NaN)).toEqual({ past: [], next: "baqubah" });
    expect(reached(-10)).toEqual({ past: [], next: "baqubah" });
    expect(reached(120)).toEqual({ past: ["baqubah", "karbala"], next: "samarra" });
  });
});
