"use client";
import { useEffect, type CSSProperties } from "react";
import { addWater } from "@/lib/actions";
import { playWaterChime } from "@/lib/clicks";
import { db } from "@/lib/db";
import { DEFAULT_TZ, todayIn } from "@/lib/dates";
import { feels } from "@/lib/feel";
import { vibrate } from "@/lib/haptics";
import { useDayCheckin, useSettings, useToday, useWater } from "@/lib/hooks";
import { emitInput } from "@/lib/inputReaction";
import { openLog } from "@/lib/log";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";

export const RADIAL_ACTIONS = ["water", "food", "weight", "mood", "workout"] as const;
export type RadialAction = (typeof RADIAL_ACTIONS)[number];

/**
 * Pure geometry helper mapping a finger drag delta (dx, dy) from the + button
 * onto a 5-petal circular arc fanning upward (-165deg to -15deg).
 * Returns null inside the center dead-zone or when dragging downward.
 */
export function pickArcPetal(dx: number, dy: number, count = RADIAL_ACTIONS.length): number | null {
  if (count <= 0) return null;
  const dist = Math.hypot(dx, dy);
  if (dist < 28 || dy > 20) return null;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI; // upward is -90
  const start = -175;
  const end = -5;
  const clamped = Math.max(start, Math.min(end, deg));
  const t = (clamped - start) / (end - start);
  return Math.min(count - 1, Math.max(0, Math.round(t * (count - 1))));
}

function petalOffset(i: number, count: number, radius = 98): { x: number; y: number } {
  const start = (-162 * Math.PI) / 180;
  const end = (-18 * Math.PI) / 180;
  const angle = count <= 1 ? -Math.PI / 2 : start + (i / (count - 1)) * (end - start);
  return { x: Math.round(Math.cos(angle) * radius), y: Math.round(Math.sin(angle) * radius) };
}

const MOOD_EMOJIS = ["😣", "😕", "😌", "😊", "😄"] as const;

/** True circular arc fan emerging above the center + button with hold-drag-release gesture support. */
export function QuickRadial({
  open,
  close,
  activeIndex = null,
  registerRunner,
}: {
  open: boolean;
  close: () => void;
  activeIndex?: number | null;
  registerRunner?: (fn: ((i: number) => void) | null) => void;
}) {
  const { lang } = useI18n();
  const settings = useSettings();
  const today = useToday();
  const waterRow = useWater(today);
  const checkin = useDayCheckin(today);
  const ar = lang === "ar";

  const runAction = async (id: RadialAction) => {
    if (id === "water") {
      const day = todayIn(settings?.timezone || DEFAULT_TZ);
      vibrate("done");
      const was = (await db.water.get(day))?.count ?? 0;
      if (feels("clicks")) playWaterChime(was + 1);
      await addWater(day, 1);
      emitInput("water", { day });
      offerUndo("", async () => {
        const now = (await db.water.get(day))?.count ?? 0;
        await addWater(day, was - now);
      });
      toast("💧", ar ? "+1 كوب ماي" : "+1 glass");
      close();
      return;
    }
    vibrate("tap");
    close();
    openLog(id);
  };

  useEffect(() => {
    if (!registerRunner) return;
    if (!open) {
      registerRunner(null);
      return;
    }
    registerRunner((idx) => {
      const act = RADIAL_ACTIONS[idx];
      if (act) void runAction(act);
    });
    return () => registerRunner(null);
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;

  const waterCount = waterRow?.count ?? 0;
  const waterGoal = settings?.waterGoal || 8;
  const moodLevel = checkin?.mood;
  const items: { id: RadialAction; icon: string; label: string; sub?: string }[] = [
    { id: "water", icon: "💧", label: `${waterCount}/${waterGoal}` },
    { id: "food", icon: "📷", label: ar ? "وجبة" : "Meal" },
    { id: "weight", icon: "⚖️", label: ar ? "وزن" : "Weight" },
    { id: "mood", icon: moodLevel ? MOOD_EMOJIS[moodLevel - 1] : "😊", label: moodLevel ? `${moodLevel}/5` : (ar ? "مزاج" : "Mood") },
    { id: "workout", icon: "🏋️", label: ar ? "تمرين" : "Gym" },
  ];

  return (
    <div className="st-arc-scrim" role="dialog" aria-modal="true" aria-label={ar ? "تسجيل سريع" : "Quick log"} onClick={close}>
      <div className="st-arc-hub" onClick={(e) => e.stopPropagation()}>
        {items.map((item, i) => {
          const { x, y } = petalOffset(i, items.length);
          const active = activeIndex === i;
          return (
            <button
              key={item.id}
              type="button"
              className="st-arc-petal"
              data-active={active || undefined}
              style={{ "--ax": `${x}px`, "--ay": `${y}px` } as CSSProperties}
              onClick={() => void runAction(item.id)}
            >
              <i aria-hidden>{item.icon}</i>
              <span className="u-num">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
