"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { Day } from "@/lib/dates";
import type { Mood } from "@/lib/db";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { MOOD_KEYS, t } from "@/lib/i18n";
import { closeLog } from "@/lib/log";
import { heavy, toggleWhy, whyId, whyOrder, whysOf, WHYS, WHY_KIND, type Why } from "@/lib/why";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import { MOOD_FACES } from "../health/Tiles";
import type { Us } from "../useUs";

/** What the day was about: one tap each, as many as fit. The ones used most come first, and the order holds while it's open. */
export function WhyChips({ us, day, wrap, lead }: { us: Us; day: Day; /** Lines of them, instead of one that slides. */ wrap?: boolean; /** What slides along in front of them. */ lead?: ReactNode }) {
  const rows = useEntries(WHY_KIND), [order, setOrder] = useState<Why[] | null>(null);
  if (rows && !order) setOrder(whyOrder(rows));
  if (!rows || !order) return <div className="dd-whys" data-wrap={wrap || undefined}>{lead}</div>;
  const mine = whysOf(rows.find((e) => e.id === whyId(day)));
  return (
    <div className={`dd-whys${wrap ? "" : " no-scrollbar"}`} data-wrap={wrap || undefined} role="group" aria-label={us.w("why")}>
      {lead}{order.map((id) => { const on = mine.includes(id); return <button key={id} type="button" data-paper aria-pressed={on} onClick={() => { vibrate(on ? "off" : "on"); void toggleWhy(day, mine, id); }}><i aria-hidden>{WHYS.find((x) => x.id === id)!.art}</i>{us.w(`why.${id}`)}</button>; })}
    </div>
  );
}

/** Five faces. Once one is picked it moves to the side and the same space asks what it was about, so nothing below moves. */
export function MoodCard({ us, day, mood, lit, onPick }: { us: Us; day: Day; mood: Mood | null; lit: boolean; onPick: (m: Mood | null) => void }) {
  const { w, myRole, dir } = us, [faces, setFaces] = useState(!mood);
  // The face is seen for a moment before the space changes.
  const [soon, setSoon] = useState(0);
  useEffect(() => { if (!soon) return; const id = setTimeout(() => setFaces(false), 420); return () => clearTimeout(id); }, [soon]);
  if (mood && !faces) return (
    <div id="log-mood" className="l-moods u-mist dd-about" data-lit={lit || undefined}>
      <button type="button" data-paper className="dd-face" aria-label={`${w("log.mood")}: ${t(us.lang, MOOD_KEYS[mood - 1])}`} onClick={() => { vibrate("tap"); setFaces(true); }}><Bean role={myRole} face={MOOD_FACES[mood - 1]} size={52} bust act={{ key: mood, do: "nod" }} /></button>
      <WhyChips us={us} day={day} lead={<><b>{w("why.short")}</b>{heavy(mood) && <button type="button" data-paper className="dd-min" onClick={() => { vibrate("tap"); closeLog(); show({ k: "calm", go: 1 }); }}><Icon name="wind" className="size-5" />{w("calm.min")}</button>}</>} />
    </div>
  );
  return (
    <div id="log-mood" className="l-moods u-mist" role="group" aria-label={w("log.mood")} data-set={mood || undefined} data-lit={lit || undefined}>
      {MOOD_FACES.map((f, i) => (
        <button key={f} type="button" data-paper aria-label={t(us.lang, MOOD_KEYS[i])} aria-pressed={mood === i + 1} onClick={() => {
          vibrate("tap");
          const next = mood === i + 1 ? null : ((i + 1) as Mood);
          onPick(next);
          setSoon(next ? (n) => n + 1 : 0);
        }} onKeyDown={(e) => {
          const rtl = dir === "rtl";
          let nextIdx: number | null = null;
          if (e.key === "ArrowRight") nextIdx = (i + (rtl ? -1 : 1) + MOOD_FACES.length) % MOOD_FACES.length;
          else if (e.key === "ArrowLeft") nextIdx = (i + (rtl ? 1 : -1) + MOOD_FACES.length) % MOOD_FACES.length;
          else if (e.key === "Home") nextIdx = 0;
          else if (e.key === "End") nextIdx = MOOD_FACES.length - 1;
          if (nextIdx === null) return;
          e.preventDefault();
          const btns = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button");
          btns?.[nextIdx]?.focus();
        }}><Bean role={myRole} face={f} size={52} bust act={mood === i + 1 ? { key: f, do: "nod" } : undefined} /></button>
      ))}
    </div>
  );
}
