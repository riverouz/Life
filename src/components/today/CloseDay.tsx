"use client";

import { Card, CardTitle } from "../ui";

export interface CloseItem {
  id: string;
  label: string;
  detail: string;
  done: boolean;
  onOpen: () => void;
}

/** The short list of what still makes today count. */
export function CloseDay({ evening, items }: { evening: boolean; items: CloseItem[] }) {
  const closed = items.filter((item) => item.done).length;
  const pct = items.length ? (closed / items.length) * 100 : 0;
  return (
    <Card>
      <CardTitle
        right={
          <span className="tabular text-sm font-semibold text-ink-2">
            {closed}/{items.length}
          </span>
        }
      >
        {evening ? "Close the day" : "Today so far"}
      </CardTitle>
      <div
        className="mb-3 h-1.5 overflow-hidden rounded-full bg-sunken"
        role="progressbar"
        aria-label={evening ? "Day closed" : "Today so far"}
        aria-valuenow={closed}
        aria-valuemin={0}
        aria-valuemax={items.length}
      >
        <div className="journey-fill h-full rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <p className="figure text-4xl font-bold">
        {closed}
        <span className="text-xl text-ink-2"> of {items.length}</span>
      </p>
      <ul className="mt-3 divide-y divide-line">
        {items.map((item) => (
          <li key={item.id}>
            <button onClick={item.onOpen} className="press flex min-h-12 w-full items-center gap-3 text-left" disabled={item.done && item.id !== "water"}>
              <span
                aria-hidden
                className={`grid size-7 place-items-center rounded-full border-2 text-sm ${
                  item.done ? "border-accent bg-accent text-accent-ink" : "border-line text-transparent"
                }`}
              >
                ✓
              </span>
              <span className="flex-1 font-medium">{item.label}</span>
              <span className={`tabular text-sm ${item.done ? "text-ink-3" : "font-semibold text-accent"}`}>{item.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
