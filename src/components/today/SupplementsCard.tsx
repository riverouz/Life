"use client";

import type { Habit } from "@/lib/db";
import { displayName } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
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
  const { lang, t } = useI18n();
  return (
    <Card>
      <CardTitle>{t("supp.title")}</CardTitle>
      <ul className="grid grid-cols-2 gap-2">
        {items.map((s) => {
          const done = isDone(s.id);
          return (
            <li key={s.id}>
              <button
                onClick={() => onToggle(s.id)}
                aria-pressed={done}
                className={`flex min-h-14 w-full items-center gap-2 rounded-2xl border px-3 text-start font-semibold press ${
                  done ? "border-transparent bg-accent-soft" : "border-line"
                }`}
              >
                <span aria-hidden className="text-xl">
                  {s.emoji}
                </span>
                <span className="min-w-0 flex-1 truncate">{displayName(s.name, lang)}</span>
                {done && <Icon name="check" draw className="size-5 text-accent" />}
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
