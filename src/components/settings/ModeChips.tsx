"use client";

import Link from "next/link";
import { usePrefs } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";

type Flag = "ramadan" | "travel" | "quiet";
const FLAGS: { id: Flag; emoji: string }[] = [
  { id: "ramadan", emoji: "🌙" },
  { id: "travel", emoji: "✈️" },
  { id: "quiet", emoji: "🤫" },
];

/** Small chips on Today saying which modes are on, so the list's changes make sense. */
export function ModeChips() {
  const { t } = useI18n();
  const prefs = usePrefs();
  const on = FLAGS.filter((f) => prefs[f.id]);
  if (!on.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {on.map((f) => (
        <Link key={f.id} href="/settings" className="glass-chip press rounded-full px-3 py-1 text-[0.7812rem] font-semibold">
          {f.emoji} {t(`mode.${f.id}.on` as Key)}
        </Link>
      ))}
    </div>
  );
}
