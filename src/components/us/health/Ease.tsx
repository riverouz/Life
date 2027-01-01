"use client";
import { useMemo } from "react";
import { updateHabit } from "@/lib/actions";
import { formatDay, type Day } from "@/lib/dates";
import { sharedNow } from "@/lib/duo/habits";
import { show } from "@/lib/duo/overlay";
import { hardest } from "@/lib/ease";
import { markSeen, updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useDoneDays, useHabits, usePrefs, useSettings } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { dayIsAway } from "@/lib/streaks";
import { offerUndo } from "@/lib/undo";
import { Bean } from "../Bean";
import type { Us } from "../useUs";

/** 13 December 2026 was a Sunday; weeks here start on Saturday. */
export const dayNames = (days: string) => [6, 0, 1, 2, 3, 4, 5].filter((n) => days.includes(String(n))).map((n) => formatDay(`2026-12-${13 + n}` as Day, { weekday: "short" }));

/** One habit that is missed more than it is kept: fewer days, other days, a rest, or left alone until next month. */
export function Ease({ us }: { us: Us }) {
  const { w, lang, today, myRole } = us;
  const lists = useHabits(), done = useDoneDays(), settings = useSettings(), prefs = usePrefs();
  const shared = sharedNow(us.s).map((h) => h.id).join();
  const hard = useMemo(() => lists && done && settings ? hardest({ habits: lists.habits, done, today, away: (d) => dayIsAway(d, settings.awayFrom, settings.awayUntil), skip: (h) => !!prefs.auto[h.id] || shared.split(",").includes(h.id) || prefs.seen.includes(`ease-${h.id}-${today.slice(0, 7)}`) }) : null, [lists, done, settings, prefs, shared, today]);
  if (!hard) return null;
  const { h, days } = hard, name = displayName(h.name, lang);
  const settle = () => markSeen(`ease-${h.id}-${today.slice(0, 7)}`);
  const change = (patch: Parameters<typeof updateHabit>[1]) => {
    const was = { frequency: h.frequency ?? "daily", everyN: h.everyN ?? 1, days: h.days ?? "0123456", archived: h.archived } as const;
    vibrate("done");
    void updateHabit(h.id, patch).then(settle);
    offerUndo(name, async () => { await updateHabit(h.id, was); await updatePrefs((p) => ({ seen: p.seen.filter((x) => x !== `ease-${h.id}-${today.slice(0, 7)}`) })); });
  };
  return (
    <section className="hh-ease st-paper" data-paper>
      <header><Bean role={myRole} face="look" size={84} bust touch /><div><h2 className="u-h2">{w("ease")}</h2><p><i aria-hidden>{h.emoji}</i> <b dir="auto">{name}</b> <span className="u-num" dir="ltr">{hard.kept}/{hard.due} · {Math.round((hard.kept / Math.max(1, hard.due)) * 100)}%</span></p></div></header>
      <div>
        {days ? <button type="button" data-paper onClick={() => change({ frequency: "days", everyN: 1, days })}><b>{w("ease.days")}</b><small>{dayNames(days).join(lang === "ar" ? "، " : ", ")}</small></button>
          : <button type="button" data-paper onClick={() => { vibrate("tap"); show({ k: "habits", id: h.id }); }}><b>{w("ease.edit")}</b></button>}
        <button type="button" data-paper onClick={() => change({ archived: true })}><b>{w("hab.rest")}</b></button>
        <button type="button" data-paper onClick={() => {
          const seenKey = `ease-${h.id}-${today.slice(0, 7)}`;
          vibrate("tap");
          void settle();
          offerUndo(name, async () => { await updatePrefs((p) => ({ seen: p.seen.filter((x) => x !== seenKey) })); });
        }}><b>{w("ease.keep")}</b></button>
      </div>
    </section>
  );
}
