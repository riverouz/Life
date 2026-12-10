"use client";

import { useEffect, useRef, useState } from "react";
import { addStand } from "@/lib/actions";
import type { Day } from "@/lib/dates";
import { useStand } from "@/lib/hooks";
import { offerUndo } from "@/lib/undo";
import { Card, CardTitle, vibrate } from "../ui";

/** One tap each time you get up from the desk. */
export function StandsCard({ today, goal }: { today: Day; goal: number }) {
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
      offerUndo(d > 0 ? "Stood up" : "Removed a stand", async () => {
        await addStand(today, before - after);
      });
    })();
  };

  return (
    <Card>
      <CardTitle
        right={
          <span className={`tabular text-sm font-semibold text-ink-2${tick ? " figure-tick" : ""}`}>
            {count}/{goal}
          </span>
        }
      >
        Stood up
      </CardTitle>
      <p className="mb-3 text-[15px] text-ink-2">{hit ? "Enough breaks for a desk day." : "One tap each time you leave the chair."}</p>
      <div className="flex gap-2">
        <button
          onClick={() => add(-1)}
          disabled={count === 0}
          aria-label="Remove one stand"
          className="press grid min-h-14 w-14 place-items-center rounded-2xl bg-sunken text-lg font-bold disabled:opacity-40"
        >
          −
        </button>
        <button onClick={() => add(1)} className="press flex min-h-14 flex-1 items-center justify-center rounded-2xl bg-accent text-lg font-semibold text-accent-ink">
          I stood up
        </button>
      </div>
    </Card>
  );
}
