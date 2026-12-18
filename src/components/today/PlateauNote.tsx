"use client";

import { addDays, type Day } from "@/lib/dates";
import { usePrefs } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { updatePrefs } from "@/lib/entries";
import { useI18n } from "@/lib/useI18n";
import { plateau, plateauTip, type Point } from "@/lib/weightTrend";
import type { Readiness } from "@/lib/working";
import { Button, Card, CardTitle } from "../ui";

/** Ten flat days on the scale: said once, with one small change to try. */
export function PlateauNote({ points, today, goalKg, ready }: { points: Point[]; today: Day; goalKg: number | null; ready: Readiness | null }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const flat = plateau(points, today, goalKg, 10);
  if (!flat) return null;
  // One note per flat stretch; a new one can come once the scale moves and stalls again.
  const id = `plateau-${flat.from}`;
  if (prefs.seen.includes(id) || prefs.seen.includes(`plateau-${addDays(flat.from, -1)}`)) return null;
  const tip = plateauTip(ready?.parts ?? []);
  return (
    <Card>
      <CardTitle icon="⚖️" tone="body">
        {t("plat.note", { n: flat.days })}
      </CardTitle>
      <p className="text-[0.9375rem] leading-relaxed text-ink-2">{t(`platn.tip.${tip}` as Key)}</p>
      <Button variant="soft" className="mt-3 w-full" onClick={() => void updatePrefs({ seen: [...prefs.seen, id] })}>
        {t("platn.ok")}
      </Button>
    </Card>
  );
}
