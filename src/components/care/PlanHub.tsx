"use client";
import type { Day } from "@/lib/dates";
import { addDays, daysBetween } from "@/lib/dates";
import { jobName } from "@/lib/duo/jobs";
import { useHabits, usePrefs, useSets, useSettings } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { weekStartOf } from "@/lib/insights";
import { useI18n } from "@/lib/useI18n";
import { workoutDays } from "@/lib/workouts";
import { useState, type ReactNode } from "react";
import { vibrate } from "@/lib/haptics";
import { formatDay } from "@/lib/dates";
import { Safe } from "../Safe";
import { Sheet } from "../ui";
import { Bean, Cloche } from "../us/Bean";
import { Moon } from "../us/night/art";
import { useJobs } from "../us/useJobs";

type Area = "habits" | "gym" | "food" | "calm" | "wedding";

/** The five things there are to set up, each saying where it stands. The wedding is the big one. */
export function PlanHub({ today, open }: { today: Day; open: (a: Area) => void }) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const lists = useHabits();
  const sets = useSets();
  const list = useJobs();
  if (!settings || !lists || !list) return null;
  const done = list.all.filter((j) => j.done).length;
  const next = list.mine.find((j) => !j.done) ?? list.all.find((j) => !j.done);
  const ws = weekStartOf(today);
  const gym = sets ? [...workoutDays(sets)].filter((d) => d >= ws && d <= addDays(ws, 6)).length : 0;
  const late = next ? daysBetween(next.day, today) > 0 : false;
  const role = prefs.role;
  const tile = (a: Area, pic: ReactNode, tone: string, big: string, small: string) => (
    <button key={a} type="button" className={`u-tile ${tone} st-paper`} data-paper onClick={() => { vibrate("tap"); open(a); }}>
      <span className="lk-pic" aria-hidden>{pic}</span>
      <h2 className="u-h2">{t(`pTab.${a}` as Key)}</h2>
      <small><b className="u-num" dir="ltr">{big}</b> {small}</small>
    </button>
  );
  const wedPct = Math.max(0, Math.min(100, (100 * done) / Math.max(1, list.all.length)));
  return (
    <div className="u p-hub">
      <button type="button" className="u-tile u-coral p-wed st-paper" data-paper onClick={() => { vibrate("tap"); open("wedding"); }}>
        <span className="p-title"><h2 className="u-h">{t("pTab.wedding")}</h2><b className="u-num" dir="ltr">{done} / {list.all.length}</b></span>
        <span className="p-line" role="progressbar" aria-valuemin={0} aria-valuemax={list.all.length} aria-valuenow={done}><i style={{ width: `${wedPct}%` }} /></span>
        {next && <p data-late={late || undefined}><bdi>{jobName(next, lang)}</bdi></p>}
      </button>
      {tile("habits", <span className="lk-heap">{lists.habits.slice(0, 3).map((h) => <i key={h.id}>{h.emoji}</i>)}</span>, prefs.role === "bride" ? "u-sun" : "u-blue", String(lists.habits.length), t("plsum.habits"))}
      {tile("gym", <Barbell done={gym} of={settings.workoutGoalDays} />, "u-skybg", `${gym} / ${settings.workoutGoalDays}`, t("hub.week"))}
      {tile("food", <Cloche role={role} size={86} />, prefs.role === "bride" ? "u-blue" : "u-sun", prefs.mealsPerDay ? String(prefs.mealsPerDay) : "", prefs.mealsPerDay ? t("hub.meals") : t("mpd.0"))}
      {tile("calm", <><Bean role={role} face="sleep" size={64} bust /><svg viewBox="0 0 40 40" width={36} style={{ alignSelf: "flex-start" }}><Moon x={19} y={20} r={15} /></svg></>, "p-green", prefs.bedtime, t("plsum.bed"))}
    </div>
  );
}

/** A bar with a plate for each session of the week: lifted ones have their colour. */
function Barbell({ done, of }: { done: number; of: number }) {
  const n = Math.min(6, Math.max(2, of)), w = 100, step = 11;
  return (
    <svg viewBox="0 0 100 56" width={92}>
      <path d={`M4 28H${w - 4}`} stroke="var(--u-ink)" strokeWidth={5} strokeLinecap="round" />
      {Array.from({ length: n }, (_, i) => { const left = i % 2 === 0, k = i >> 1, x = left ? 36 - k * step : 64 + k * step, h = 48 - k * 11; return <rect key={i} x={x - 4.5} y={28 - h / 2} width={9} height={h} rx={4} fill={i < done ? "var(--p-gym)" : "var(--u-cloud)"} />; })}
    </svg>
  );
}

/** The wedding list as the head of its page: how far, and the next three on it. */
export function WeddingList({ open, children }: { /** Shared by the two, it has a screen of its own. */ open: (() => void) | null; children: ReactNode }) {
  const { t, lang } = useI18n();
  const list = useJobs();
  const [own, setOwn] = useState(false);
  if (!list) return null;
  const done = list.all.filter((j) => j.done).length, next = list.all.filter((j) => !j.done).slice(0, 3);
  const pct = Math.max(0, Math.min(100, (100 * done) / Math.max(1, list.all.length)));
  return (
    <>
      <button type="button" className="u lk-list u-coral st-paper" data-paper onClick={() => { vibrate("tap"); if (open) open(); else setOwn(true); }}>
        <span className="p-title"><h2 className="u-h">{t("ck.title")}</h2><b className="u-num" dir="ltr">{done} / {list.all.length}</b></span>
        <span className="p-line" role="progressbar" aria-valuemin={0} aria-valuemax={list.all.length} aria-valuenow={done}><i style={{ width: `${pct}%` }} /></span>
        {next.map((j) => <span key={j.id} className="lk-job"><i aria-hidden /><b className="u-grow"><bdi>{jobName(j, lang)}</bdi></b><small>{formatDay(j.day, { day: "numeric", month: "short" })}</small></span>)}
      </button>
      <Sheet open={own} onClose={() => setOwn(false)} title={t("ck.title")} bare><div className="tool-body" data-title={t("ck.title")}>{own && <Safe name="checklist">{children}</Safe>}</div></Sheet>
    </>
  );
}
