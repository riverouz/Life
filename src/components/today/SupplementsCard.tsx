"use client";

import type { Habit } from "@/lib/db";
import { Icon } from "../Icon";
import { Card, CardTitle } from "../ui";

export function SupplementsCard({
  items,
  isDone,
  onToggle,
}: {
  items: Habit[];
  isDone: (id: string) => boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <Card>
      <CardTitle>Supplements</CardTitle>
      <ul className="grid grid-cols-2 gap-2">
        {items.map((s) => {
          const done = isDone(s.id);
          return (
            <li key={s.id}>
              <button
                onClick={() => onToggle(s.id)}
                aria-pressed={done}
                className={`flex min-h-14 w-full items-center gap-2 rounded-2xl border px-3 text-left font-semibold transition active:scale-[0.97] ${
                  done ? "border-transparent bg-accent-soft" : "border-line"
                }`}
              >
                <span aria-hidden className="text-xl">
                  {s.emoji}
                </span>
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                {done && <Icon name="check" className="size-5 text-accent" />}
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
