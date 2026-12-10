"use client";

import { useEffect, useRef, useState } from "react";
import { addWater } from "@/lib/actions";
import type { Settings } from "@/lib/db";
import type { Day } from "@/lib/dates";
import { useWater } from "@/lib/hooks";
import { Icon } from "../Icon";
import { offerUndo } from "@/lib/undo";
import { Card, vibrate } from "../ui";

const R = 34;
const C = 2 * Math.PI * R;

export function WaterCard({ today, settings }: { today: Day; settings: Settings }) {
  const log = useWater(today);
  const count = log?.count ?? 0;
  const goal = settings.waterGoal;
  const frac = Math.min(1, count / goal);
  const liters = (count * settings.waterUnitMl) / 1000;
  const goalLiters = (goal * settings.waterUnitMl) / 1000;
  const unit = settings.waterUnit;
  const hit = count >= goal;
  const [pulse, setPulse] = useState(false);
  const ready = useRef(false);

  useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      return;
    }
    setPulse(false);
    const frame = requestAnimationFrame(() => setPulse(true));
    return () => cancelAnimationFrame(frame);
  }, [count]);

  const add = (d: number) => {
    vibrate(d < 0 ? "tick" : "tap");
    void (async () => {
      const before = count;
      const after = await addWater(today, d);
      if (after === before) return;
      offerUndo(d > 0 ? `Added a ${unit}` : `Removed a ${unit}`, async () => {
        await addWater(today, before - after);
      });
    })();
  };

  return (
    <Card>
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 80 80" className="size-24 shrink-0 -rotate-90" aria-hidden>
          <circle cx="40" cy="40" r={R} fill="none" stroke="var(--sunken)" strokeWidth="8" />
          <circle
            cx="40"
            cy="40"
            r={R}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - frac)}
            className={`water-ring${pulse ? " water-pulse" : ""}`}
          />
        </svg>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold tracking-wide text-ink-2 uppercase">Water</h2>
          <p className="figure text-3xl font-bold" aria-live="polite">
            <span className={pulse ? "figure-tick" : undefined}>{count}</span>
            <span className="text-lg font-semibold text-ink-2"> / {goal} {unit === "glass" ? "glasses" : "bottles"}</span>
          </p>
          <p className="tabular text-sm text-ink-2">
            {hit ? "Goal hit. Your body says thanks 💧" : `${liters.toFixed(1)} of ${goalLiters.toFixed(1)} L`}
          </p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <button
          onClick={() => add(-1)}
          disabled={count === 0}
          aria-label={`Remove one ${unit}`}
          className="grid min-h-14 w-14 place-items-center rounded-2xl bg-sunken text-ink-2 press disabled:opacity-40"
        >
          <Icon name="minus" />
        </button>
        <button
          onClick={() => add(1)}
          className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent text-lg font-semibold text-accent-ink press"
        >
          <Icon name="plus" /> 1 {unit}
        </button>
      </div>
    </Card>
  );
}
