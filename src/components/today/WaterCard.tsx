"use client";

import { useEffect, useRef, useState } from "react";
import { addWater } from "@/lib/actions";
import type { Settings } from "@/lib/db";
import type { Day } from "@/lib/dates";
import { useWater } from "@/lib/hooks";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Card, vibrate } from "../ui";

const R = 42;
const C = 2 * Math.PI * R;

export function WaterCard({ today, settings }: { today: Day; settings: Settings }) {
  const { t } = useI18n();
  const log = useWater(today);
  const count = log?.count ?? 0;
  const goal = settings.waterGoal;
  const frac = Math.min(1, count / goal);
  const liters = (count * settings.waterUnitMl) / 1000;
  const goalLiters = (goal * settings.waterUnitMl) / 1000;
  const unit = settings.waterUnit === "glass" ? t("unit.glass") : t("unit.bottle");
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
      offerUndo(d > 0 ? t("undo.waterAdd", { unit }) : t("undo.waterRemove", { unit }), async () => {
        await addWater(today, before - after);
      });
    })();
  };

  return (
    <Card>
      <div className="flex items-center gap-3">
        <div className="relative grid size-28 shrink-0 place-items-center">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--sunken)" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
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
          <p className="figure absolute text-4xl font-bold" aria-live="polite">
            <span className={pulse ? "figure-tick" : undefined}>{count}</span>
          </p>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold tracking-wide text-ink-2 uppercase">{t("water.title")}</h2>
          <p className="mt-1 text-[15px] font-semibold">
            {count} / {goal} {settings.waterUnit === "glass" ? t("water.glasses") : t("water.bottles")}
          </p>
          <p className="tabular text-sm text-ink-2">
            {hit ? t("water.hit") : t("water.of", { have: liters.toFixed(1), goal: goalLiters.toFixed(1) })}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => add(-1)}
              disabled={count === 0}
              aria-label={t("water.remove", { unit })}
              className="grid size-12 place-items-center rounded-2xl bg-sunken text-ink-2 press disabled:opacity-40"
            >
              <Icon name="minus" />
            </button>
            <button
              onClick={() => add(1)}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent text-base font-semibold text-accent-ink press"
            >
              <Icon name="plus" /> {t("water.add", { unit })}
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}
