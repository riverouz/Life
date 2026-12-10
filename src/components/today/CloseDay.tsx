"use client";

export interface CloseItem {
  id: string;
  label: string;
  detail: string;
  done: boolean;
  onOpen: () => void;
}

/** One chip per piece of the day. Tap a chip to do that thing. */
export function CloseDay({ items, title }: { items: CloseItem[]; title: string; ofLabel?: string }) {
  return (
    <div>
      <h2 className="mb-2 px-1 text-sm font-semibold tracking-wide text-ink-2 uppercase">{title}</h2>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="list" aria-label={title}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="listitem"
            onClick={item.onOpen}
            disabled={item.done && item.id !== "water"}
            className={`chip press shrink-0 ${item.done ? "chip-on" : ""}`}
          >
            <span className="text-sm font-semibold">{item.label}</span>
            <span className={`tabular text-sm ${item.done ? "opacity-80" : "font-semibold text-accent"}`}>{item.detail}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
