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
export function CloseDay({ items, title, ofLabel }: { items: CloseItem[]; title: string; ofLabel: string }) {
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
        {title}
      </CardTitle>
      <div
        className="mb-3 h-1.5 overflow-hidden rounded-full bg-sunken"
        role="progressbar"
        aria-label={title}
        aria-valuenow={closed}
        aria-valuemin={0}
        aria-valuemax={items.length}
      >
        <div className="journey-fill h-full rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <p className="figure text-4xl font-bold">
        {closed}
        <span className="text-xl text-ink-2"> {ofLabel}</span>
      </p>
      <ul className="mt-3 divide-y divide-line">
        {items.map((item) => (
          <li key={item.id}>
            <button onClick={item.onOpen} className="press flex min-h-12 w-full items-center gap-3 text-start" disabled={item.done && item.id !== "water"}>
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
