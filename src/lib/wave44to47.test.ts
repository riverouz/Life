import { describe, expect, it, vi } from "vitest";
import { enablePin, isPinEnabled } from "./appLock";
import { countRoomActiveDays } from "./duo/homeRoom";
import { dialPercentFromPoint } from "@/components/us/games/Wave";
import { formatWordLockGrid } from "@/components/us/games/WordLock";

describe("Waves 44-47 helpers", () => {
  it("counts unique active days and married days without future wedding countdown distortion", () => {
    const preWedding = countRoomActiveDays({
      blooms: [{ day: "2026-12-28" }, { day: "2026-12-29" }],
      days: [{ day: "2026-12-29" }, { day: "2026-12-30" }],
      reveals: [{ day: "2026-12-28" }],
      today: "2026-12-30",
      wedding: "2027-06-01",
    });
    expect(preWedding).toBe(3);

    const onWeddingDay = countRoomActiveDays({
      blooms: [{ day: "2027-05-30" }, { day: "2027-05-31" }],
      days: [{ day: "2027-06-01" }],
      reveals: [],
      today: "2027-06-01",
      wedding: "2027-06-01",
    });
    expect(onWeddingDay).toBe(3);

    const postWedding = countRoomActiveDays({
      blooms: [{ day: "2027-06-01" }],
      days: [],
      reveals: [],
      today: "2027-06-10",
      wedding: "2027-06-01",
    });
    expect(postWedding).toBe(10);
  });

  it("maps SVG pointer coordinates onto the 0..100 Wave spectrum dial", () => {
    expect(dialPercentFromPoint(22, 130)).toBe(0);
    expect(dialPercentFromPoint(130, 22)).toBe(50);
    expect(dialPercentFromPoint(238, 130)).toBe(100);
    expect(dialPercentFromPoint(20, 200)).toBe(0);
    expect(dialPercentFromPoint(240, 200)).toBe(100);
  });

  it("formats WordLock emoji share grids without leaking letters", () => {
    const enGrid = formatWordLockGrid("HEART", ["EARTH", "HEART"]);
    expect(enGrid).not.toMatch(/[A-Za-z]/);
    expect(enGrid.split("\n")).toHaveLength(2);
    expect(enGrid.split("\n")[1]).toBe("🟩🟩🟩🟩🟩");

    const arGrid = formatWordLockGrid("حبنا", ["حبنا"]);
    expect(arGrid).toBe("🟩🟩🟩🟩");
  });

  it("returns true on successful enablePin and false when storage throws", async () => {
    const store = new Map<string, string>();
    const okStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    vi.stubGlobal("localStorage", okStorage);
    try {
      expect(await enablePin("1234", "app")).toBe(true);
      expect(isPinEnabled()).toBe(true);

      vi.stubGlobal("localStorage", {
        ...okStorage,
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
      });
      expect(await enablePin("5678", "app")).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
