import { afterEach, describe, expect, it, vi } from "vitest";
import { pickArcPetal } from "@/components/us/QuickRadial";
import { emitInput, getFlowCount, onInput, resetInputFlow } from "./inputReaction";
import { applyDensity, getDensityPref, setDensityPref } from "./theme";
import { withViewTransition } from "./viewTransition";

afterEach(() => {
  resetInputFlow();
  vi.unstubAllGlobals();
});

describe("Tactile Paper-Craft Studio helpers", () => {
  it("persists and applies display density preferences", () => {
    const store = new Map<string, string>();
    const attrs = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    vi.stubGlobal("document", {
      documentElement: {
        setAttribute: (k: string, v: string) => void attrs.set(k, v),
        hasAttribute: () => false,
      },
    });

    expect(getDensityPref()).toBe("cozy");
    setDensityPref("compact");
    expect(getDensityPref()).toBe("compact");
    expect(attrs.get("data-density")).toBe("compact");
    setDensityPref("large");
    applyDensity();
    expect(attrs.get("data-density")).toBe("large");
    store.set("life-density", "invalid");
    expect(getDensityPref()).toBe("cozy");
  });

  it("tracks Daily Flow Combo and emits flow milestone at 3 distinct inputs", () => {
    const seen: string[] = [];
    const off = onInput((ev) => seen.push(`${ev.kind}:${ev.combo}:${ev.milestone ? "M" : ""}`));

    emitInput("water", { day: "2026-12-26" });
    emitInput("water", { day: "2026-12-26" }); // deduped
    expect(getFlowCount("2026-12-26")).toBe(1);

    emitInput("habit", { day: "2026-12-26" });
    expect(getFlowCount("2026-12-26")).toBe(2);

    emitInput("mood", { day: "2026-12-26" });
    expect(getFlowCount("2026-12-26")).toBe(3);
    expect(seen).toContain("flow:3:M");

    // Day rollover resets count
    emitInput("sleep", { day: "2026-12-27" });
    expect(getFlowCount("2026-12-27")).toBe(1);
    off();
  });

  it("maps circular arc drag deltas onto 5 radial petals", () => {
    expect(pickArcPetal(0, 0, 5)).toBeNull(); // center dead zone
    expect(pickArcPetal(10, 40, 5)).toBeNull(); // downward cancel
    expect(pickArcPetal(-95, -20, 5)).toBe(0); // far left
    expect(pickArcPetal(0, -100, 5)).toBe(2); // straight up
    expect(pickArcPetal(95, -20, 5)).toBe(4); // far right
  });

  it("falls back cleanly when startViewTransition is unavailable", () => {
    vi.stubGlobal("document", {
      documentElement: { hasAttribute: () => true },
    });
    let ran = 0;
    let focused = 0;
    const el = { focus: () => focused++ } as unknown as HTMLElement;
    withViewTransition(() => ran++, el);
    expect(ran).toBe(1);
    expect(focused).toBe(1);
  });
});
