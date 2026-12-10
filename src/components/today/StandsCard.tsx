"use client";

import { useEffect, useRef, useState } from "react";
import { addStand } from "@/lib/actions";
import type { Day } from "@/lib/dates";
import { useStand } from "@/lib/hooks";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle, vibrate } from "../ui";

/** One tap each time you get up from the desk. */
export function StandsCard({ today, goal, compact = false }: { today: Day; goal: number; compact?: boolean }) {
  const { t } = useI18n();
  const log = useStand(today);
  const count = log?.count ?? 0;
  const hit = count >= goal;
  const [tick, setTick] = useState(false);
  const ready = useRef(false);
  useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      return;
    }
    setTick(false);
    const frame = requestAnimationFrame(() => setTick(true));
    return () => cancelAnimationFrame(frame);
  }, [count]);

  const add = (d: number) => {
    vibrate(d > 0 ? "tap" : "tick");
    void (async () => {
      const before = count;
      const after = await addStand(today, d);
      if (after === before) return;
      offerUndo(d > 0 ? t("undo.stand") : t("undo.unstand"), async () => {
        await addStand(today, before - after);
      });
    })();
  };

  if (compact) {
    return (
      <div className="lift flex min-h-28 flex-col justify-between rounded-3xl border border-line bg-card p-4">
        <span className="text-sm font-semibold tracking-wide text-ink-2 uppercase">{t("stand.title")}</span>
        <p className={`figure text-3xl font-bold${tick ? " figure-tick" : ""}`} aria-live="polite">
          {count}
          <span className="text-base font-semibold text-ink-3">/{goal}</span>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => add(-1)}
            disabled={count === 0}
            aria-label={t("stand.remove")}
            className="press grid size-10 place-items-center rounded-xl bg-sunken font-bold disabled:opacity-40"
          >
            −
          </button>
          <button type="button" onClick={() => add(1)} className="press min-h-10 flex-1 rounded-xl bg-accent text-sm font-semibold text-accent-ink">
            {t("stand.add")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <Card>
      <CardTitle
        right={
          <span className={`tabular text-sm font-semibold text-ink-2${tick ? " figure-tick" : ""}`}>
            {count}/{goal}
          </span>
        }
      >
        {t("stand.title")}
      </CardTitle>
      <p className="mb-3 text-[15px] text-ink-2">{hit ? t("stand.hit") : t("stand.hint")}</p>
      <div className="flex gap-2">
        <button
          onClick={() => add(-1)}
          disabled={count === 0}
          aria-label={t("stand.remove")}
          className="press grid min-h-14 w-14 place-items-center rounded-2xl bg-sunken text-lg font-bold disabled:opacity-40"
        >
          −
        </button>
        <button onClick={() => add(1)} className="press flex min-h-14 flex-1 items-center justify-center rounded-2xl bg-accent text-lg font-semibold text-accent-ink">
          {t("stand.add")}
        </button>
      </div>
    </Card>
  );
}
