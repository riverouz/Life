import { describe, expect, it } from "vitest";
import type { AlbumDay } from "./duo/album";
import { formatDayScheduleText } from "./duo/day";
import { formatLetterCountdown } from "./duo/letters";
import type { Thing } from "./duo/types";
import { readNum } from "./num";
import { describeWear } from "@/components/us/onward/Wardrobe";
import { filterAlbumDays } from "@/components/us/Album";

const makeThing = (overrides: Partial<Thing> = {}): Thing => ({
  id: "t1",
  list: "day",
  kind: "ready",
  title: "Breakfast",
  note: null,
  who: "both",
  day: null,
  clock: "09:00",
  done_at: null,
  done_by: null,
  at: "2026-12-28T00:00:00Z",
  ...overrides,
});

const makeAlbumDay = (day: string, overrides: Partial<AlbumDay> = {}): AlbumDay => ({
  day,
  meals: [],
  drawings: [],
  photos: [],
  answer: null,
  lines: [],
  hearts: 0,
  stamps: [],
  ...overrides,
});

describe("Waves 8–11 helpers", () => {
  it("formats letter countdowns across minutes, hours, and days in EN and AR", () => {
    const now = 1_700_000_000_000;
    expect(formatLetterCountdown(now - 1000, now, "en")).toBeNull();
    expect(formatLetterCountdown(NaN, now, "en")).toBeNull();
    expect(formatLetterCountdown(now + 25 * 60_000, now, "en")).toBe("in 25m");
    expect(formatLetterCountdown(now + 25 * 60_000, now, "ar")).toBe("بعد 25د");
    expect(formatLetterCountdown(now + 3 * 3600_000, now, "en")).toBe("in 3h");
    expect(formatLetterCountdown(now + 3 * 3600_000, now, "ar")).toBe("بعد 3س");
    expect(formatLetterCountdown(now + 4 * 86_400_000, now, "en")).toBe("in 4d");
    expect(formatLetterCountdown(now + 4 * 86_400_000, now, "ar")).toBe("بعد 4 يوم");
  });

  it("parses Arabic-Indic, Persian, and decimal digits via readNum", () => {
    expect(readNum("\u0661\u0665\u0660")).toBe(150);
    expect(readNum("\u06F2\u06F5\u06F0")).toBe(250);
    expect(readNum("\u0667\u0665\u066B\u0665")).toBe(75.5);
    expect(readNum("100,5")).toBe(100.5);
    expect(Math.round(readNum("  42 "))).toBe(42);
  });

  it("formats wedding-day schedules cleanly with done markers and notes", () => {
    const text = formatDayScheduleText(
      [
        makeThing({ id: "1", clock: "08:30", title: "Coffee", done_at: "2026-12-28T05:30:00Z" }),
        makeThing({ id: "2", clock: null, title: "Photos", note: "Garden" }),
      ],
      "💍 Wedding Day",
    );
    expect(text).toBe("💍 Wedding Day\n✓ 08:30  Coffee\n• --:--  Photos (Garden)");
  });

  it("describes outfits in slot order in EN and AR", () => {
    expect(describeWear({}, "en")).toBe("");
    expect(describeWear({ body: "stripes", hat: "beanie", face: "specs" }, "en")).toBe("Beanie · Round glasses · Striped top");
    expect(describeWear({ hat: "beanie", neck: "scarf" }, "ar")).toBe("قبعة صوف · وشاح");
  });

  it("filters Album days by meals, drawings, photos, and answers", () => {
    const dMeal = makeAlbumDay("2026-12-01", { meals: [{ id: "m1", day: "2026-12-01", slot: "lunch", parts: [] }] });
    const dDraw = makeAlbumDay("2026-12-02", { drawings: [{ id: "d1", at: "2026-12-02T10:00:00Z", word: "sun|شمس", by: "u1", strokes: [] }] });
    const dPic = makeAlbumDay("2026-12-03", { photos: [{ id: "p1", at: "2026-12-03T10:00:00Z", path: "a.jpg", by: "u1" }] });
    const dAns = makeAlbumDay("2026-12-04", { answer: { id: "a1", day: "2026-12-04", parts: [] } });
    const list = [dMeal, dDraw, dPic, dAns];
    expect(filterAlbumDays(list, "all")).toHaveLength(4);
    expect(filterAlbumDays(list, "meals").map((d) => d.day)).toEqual(["2026-12-01"]);
    expect(filterAlbumDays(list, "draws").map((d) => d.day)).toEqual(["2026-12-02"]);
    expect(filterAlbumDays(list, "photos").map((d) => d.day)).toEqual(["2026-12-03"]);
    expect(filterAlbumDays(list, "answers").map((d) => d.day)).toEqual(["2026-12-04"]);
  });
});
