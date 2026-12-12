"use client";

import type { Day } from "@/lib/dates";
import { useHealth } from "@/lib/healthBridge";
import { useImported } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

/** A walking day that moves the needle without wrecking your knees. */
const STEP_GOAL = 8000;

/** Today's steps (as a ring toward 8,000) and resting heart rate from the watch. Android app only, once connected. */
export function WatchCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const h = useHealth();
  const day = useImported(h.native && h.connected ? today : null);
  if (!h.native || !h.connected || !day || (day.steps == null && day.resting == null)) return null;
  const steps = day.steps ?? 0;
  const frac = Math.min(1, steps / STEP_GOAL);
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <Card>
      <CardTitle icon="⌚" tone="move" sub={steps >= STEP_GOAL ? t("steps.met") : t("steps.left", { n: (STEP_GOAL - steps).toLocaleString("en") })}>
        {t("watch.today")}
      </CardTitle>
      <div className="flex items-center gap-4">
        {day.steps != null && (
          <div className="relative grid size-24 shrink-0 place-items-center">
            <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="40" cy="40" r={R} fill="none" stroke="var(--line)" strokeWidth="7" />
              <circle
                cx="40"
                cy="40"
                r={R}
                fill="none"
                stroke="var(--c-move)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - frac)}
                className="ring-draw"
                style={{ filter: "drop-shadow(0 0 6px var(--c-move))" }}
              />
            </svg>
            <span className="text-2xl" aria-hidden>👣</span>
          </div>
        )}
        <div className="tabular min-w-0">
          {day.steps != null && <p className="figure text-3xl leading-none">{steps.toLocaleString("en")}</p>}
          {day.steps != null && <p className="mt-1 text-[0.8125rem] text-ink-3">{t("steps.of", { n: STEP_GOAL.toLocaleString("en") })}</p>}
          {day.resting != null && <p className="mt-2 text-[0.9375rem] font-semibold text-ink-2">❤️ {t("watch.resting", { n: day.resting })}</p>}
        </div>
      </div>
    </Card>
  );
}
