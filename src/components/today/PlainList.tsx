"use client";

import type { TodoItem } from "./TodoList";

/** The plainest possible list, shown only if the tile deck ever breaks, so Today still works. */
export function PlainList({ items }: { items: TodoItem[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            onClick={(e) => item.onTap(e.currentTarget)}
            aria-pressed={item.done}
            className="press flex min-h-14 w-full items-center gap-3 rounded-2xl bg-sunken px-4 text-start font-semibold"
          >
            <span aria-hidden>{item.done ? "✅" : item.emoji}</span>
            <span className={item.done ? "text-ink-3 line-through" : undefined}>{item.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
