import { describe, expect, it } from "vitest";
import { addLayer, isTopLayer } from "./back";
import { sortLine } from "./brainDump";
import { normalizeDigits, normalizeNum } from "./num";
import { parseQuickLog } from "./quickParse";
import { litCount, ringSegments } from "@/components/SegRing";
import { formatAutoTickToast } from "@/components/us/health/AutoTicks";
import { summarizeQuickDrain } from "@/components/QuickLaunch";

const TODAY = "2026-12-19";

describe("Waves 40-43 helpers", () => {
  it("normalizes Arabic-Indic and Persian digits while preserving commas in normalizeDigits", () => {
    expect(normalizeDigits("  \u0664\u0668,\u0662\u0667 / \u06F1\u06F2\u06F3\u06F4 ")).toBe("  48,27 / 1234 ");
    expect(normalizeNum(" \u0667\u0665\u066B\u0665 ")).toBe("75.5");
    expect(normalizeNum("\u06F8\u06F1,\u06F2\u066C0")).toBe("81.20");
  });

  it("parses Persian digits, comma-separated days, and day-after-tomorrow in sortLine", () => {
    expect(sortLine("gym mon, wed \u06F7am", TODAY)).toMatchObject({ kind: "habit", days: "13", time: "07:00" });
    expect(sortLine("\u0627\u0644\u0646\u0627\u062f\u064a \u0627\u0644\u0633\u0628\u062a \u0648\u0627\u0644\u0627\u062b\u0646\u064a\u0646 \u0627\u0644\u0633\u0627\u0639\u0629 \u06F4:\u06F3\u06F0 \u0645\u0633\u0627\u0621\u064b", TODAY)).toMatchObject({ kind: "habit", days: "16", time: "16:30" });
    expect(sortLine("call tailor day after tomorrow", TODAY)).toMatchObject({ kind: "task", title: "Call tailor", day: "2026-12-21" });
    expect(sortLine("اتصل بالخياط بعد غد", TODAY)).toMatchObject({ kind: "task", title: "اتصل بالخياط", day: "2026-12-21" });
    expect(sortLine("اتصل بالخياط بعد باجر", TODAY)).toMatchObject({ kind: "task", title: "اتصل بالخياط", day: "2026-12-21" });
    expect(sortLine("اتصل بالخياط عكب باجر", TODAY)).toMatchObject({ kind: "task", title: "اتصل بالخياط", day: "2026-12-21" });
  });

  it("parses calm/meditation durations and clock/hm sleep formats in parseQuickLog", () => {
    expect(parseQuickLog("10m meditation")).toEqual([
      { kind: "calm", minutes: 10, label: { en: "10m calm", ar: "هدوء 10د" } },
    ]);
    expect(parseQuickLog("15 دقيقة تأمل")).toEqual([
      { kind: "calm", minutes: 15, label: { en: "15m calm", ar: "هدوء 15د" } },
    ]);
    expect(parseQuickLog("slept 7:30")).toEqual([
      { kind: "sleep", hours: 7.5, label: { en: "7.5h sleep", ar: "7.5 ساعة نوم" } },
    ]);
    expect(parseQuickLog("نوم 7:15")).toEqual([
      { kind: "sleep", hours: 7.25, label: { en: "7.25h sleep", ar: "7.25 ساعة نوم" } },
    ]);
    expect(parseQuickLog("7h 45m sleep")).toEqual([
      { kind: "sleep", hours: 7.75, label: { en: "7.75h sleep", ar: "7.75 ساعة نوم" } },
    ]);
    expect(parseQuickLog("slept 7:90")).toEqual([]);
  });

  it("tracks the top layer accurately with nested within layers", () => {
    const outer = { within: null };
    const inner = { within: outer };
    const dropOuter = addLayer(outer, () => {});
    expect(isTopLayer(outer)).toBe(true);
    expect(isTopLayer(inner)).toBe(false);
    const dropInner = addLayer(inner, () => {});
    expect(isTopLayer(outer)).toBe(false);
    expect(isTopLayer(inner)).toBe(true);
    dropInner();
    expect(isTopLayer(outer)).toBe(true);
    dropOuter();
    expect(isTopLayer(outer)).toBe(false);
  });

  it("guards SegRing helpers against invalid counts and oversized gaps", () => {
    expect(ringSegments(0)).toEqual([]);
    expect(ringSegments(-3)).toEqual([]);
    expect(ringSegments(Number.NaN)).toEqual([]);
    const dense = ringSegments(120, 10);
    expect(dense).toHaveLength(120);
    expect(dense[0].to).toBeGreaterThan(dense[0].from);
    expect(litCount(0.5, 0)).toBe(0);
    expect(litCount(0.5, -2)).toBe(0);
    expect(litCount(0.01, 10)).toBe(1);
    expect(litCount(1.5, 10)).toBe(10);
  });

  it("formats single and multi-habit auto-tick toasts", () => {
    expect(formatAutoTickToast([], "en")).toBeNull();
    expect(formatAutoTickToast([{ emoji: "💧", name: "Water" }], "en")).toEqual({ icon: "💧", text: "Water ✓" });
    expect(formatAutoTickToast([{ emoji: "💧", name: "Water" }, { emoji: "🚶", name: "Walk" }, { emoji: "🌙", name: "Sleep" }], "en")).toEqual({ icon: "💧", text: "Water +2 ✓" });
    expect(formatAutoTickToast([{ emoji: "🚶", name: "Walk" }, { emoji: "💧", name: "Water" }], "ar")).toEqual({ icon: "🚶", text: "مشي +1 ✓" });
  });

  it("summarizes empty, single, and combined quick-launch drains", () => {
    const tr = (k: string, vars?: Record<string, string | number>) => `${k}:${vars?.n ?? ""}`;
    expect(summarizeQuickDrain({ water: 0, habits: 0, replies: 0 }, tr)).toBeNull();
    expect(summarizeQuickDrain({ water: 1, habits: 0, replies: 0 }, tr)).toEqual({ icon: "💧", text: "quick.added1:1" });
    expect(summarizeQuickDrain({ water: 0, habits: 2, replies: 0 }, tr)).toEqual({ icon: "✓", text: "quick.done:2" });
    expect(summarizeQuickDrain({ water: 0, habits: 0, replies: 1 }, tr)).toEqual({ icon: "💬", text: "✓" });
    expect(summarizeQuickDrain({ water: 3, habits: 2, replies: 1 }, tr)).toEqual({ icon: "💧", text: "quick.addedN:3 · quick.done:2 · 💬 ✓" });
  });
});
