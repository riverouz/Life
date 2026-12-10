"use client";

import { useEffect, useRef } from "react";
import { Icon } from "../Icon";
import type { TodoItem } from "./TodoList";

/** A small glass that fills as the count climbs. One tap still does the logging. */
export function WaterWell({ fill }: { fill: number }) {
  const pct = Math.max(0, Math.min(1, fill)) * 100;
  return (
    <span className="water-well" aria-hidden>
      <span className="water-well-fill" style={{ height: `${pct}%` }} />
    </span>
  );
}

/** The next tap, parked above the thumb. Hidden when the day is finished. */
export function NextBar({ item, onHeight }: { item: TodoItem | null; onHeight: (height: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!item || !el) {
      onHeight(0);
      return;
    }
    const report = () => onHeight(Math.ceil(el.getBoundingClientRect().height));
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [item, onHeight]);

  if (!item) return null;
  const subTone = item.tone === "rose" ? "font-semibold text-rose" : item.tone === "warm" ? "text-warm" : "text-ink-2";

  return (
    <div ref={ref} className="next-bar">
      <div className="next-bar-card flex items-center gap-2 rounded-2xl px-2 py-1.5">
        {item.fill != null && <WaterWell fill={item.fill} />}
        <button type="button" onClick={item.onTap} className="press flex min-h-14 min-w-0 flex-1 items-center gap-3 text-start">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sunken text-2xl" aria-hidden>
            {item.emoji}
          </span>
          <span className="min-w-0">
            <span className="block text-[17px] leading-snug font-semibold">{item.title}</span>
            {item.sub && <span className={`line-clamp-2 block text-sm ${subTone}`}>{item.sub}</span>}
          </span>
        </button>
        {item.counter && (
          <span className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={item.counter.onMinus}
              disabled={!item.counter.canMinus}
              aria-label={item.counter.minusLabel}
              className="press grid size-10 place-items-center rounded-xl bg-sunken text-ink-2 disabled:opacity-30"
            >
              <Icon name="minus" className="size-4" />
            </button>
            <button type="button" onClick={item.onTap} aria-label={item.counter.plusLabel} className="press grid size-10 place-items-center rounded-xl bg-accent text-accent-ink">
              <Icon name="plus" className="size-4" />
            </button>
          </span>
        )}
        {item.side && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              item.side?.onTap();
            }}
            className="press min-h-10 shrink-0 rounded-xl bg-accent px-3 text-sm font-semibold text-accent-ink"
          >
            {item.side.label}
          </button>
        )}
      </div>
    </div>
  );
}
