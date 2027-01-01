"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { halfOn, halvesOf, sharedNow } from "@/lib/duo/habits";
import { show } from "@/lib/duo/overlay";
import { post } from "@/lib/duo/store";
import { markSeen, updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useDoneDays, useHabits, usePrefs, useSettings } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { storyWeekDay, weekStartOf } from "@/lib/insights";
import { firstOn } from "@/lib/prefs";
import { dayIsAway } from "@/lib/streaks";
import { toast } from "@/lib/toast";
import { tellId, weekTale, type WeekPage, type WeekTale } from "@/lib/weekStory";
import { Icon } from "../../Icon";
import { useAlbum, weekOf } from "../Album";
import { Bean, type Face } from "../Bean";
import { told, useSeries } from "../health/data";
import { Disc } from "../habits/Two";
import { Glass } from "../log/art";
import { Over } from "../parts";
import type { Us } from "../useUs";
import { MonthDoor, offersMonth } from "./Month";

/** Formats a compact bilingual chat highlight summarizing a weekly story. */
export function formatWeeklyStoryShare(opts: {
  range: string;
  habitsPct: number;
  sleepLabel: string;
  stepsSum: number;
  lang: "en" | "ar";
}): string {
  const { range, habitsPct, sleepLabel, stepsSum, lang } = opts;
  const steps = Math.round(stepsSum).toLocaleString("en-US");
  return lang === "ar"
    ? `📖 قصة أسبوعي (${range}): ${Math.round(habitsPct)}% عادات · 🌙 ${sleepLabel} · 🚶 ${steps}`
    : `📖 My week (${range}): ${Math.round(habitsPct)}% habits · 🌙 ${sleepLabel} · 🚶 ${steps}`;
}

/** The week that is told now: this one from Monday on, the one before it on its first two days. */
export function useTale(us: Us, day: Day): { tale: WeekTale; start: Day } | null {
  const { today, s, me } = us;
  const series = useSeries(today), lists = useHabits(), done = useDoneDays(), settings = useSettings();
  const start = weekStartOf(day);
  const { halves } = s, seat = me?.seat ?? 0, shared = sharedNow(s).map((h) => h.id).join();
  return useMemo(() => {
    if (!series || !lists || !done || !settings) return null;
    const end = addDays(start, 6);
    const whole = shared ? shared.split(",").reduce((n, id) => { const x = halvesOf(halves, id, seat); return n + [...x.mine].filter((d) => d >= start && d <= end && x.theirs.has(d)).length; }, 0) : 0;
    const tale = weekTale({ start, today, series, habits: lists.habits, done, away: (d) => dayIsAway(d, settings.awayFrom, settings.awayUntil), whole });
    return tale && { tale, start };
  }, [series, lists, done, settings, start, today, halves, seat, shared]);
}

const TONE: Record<WeekPage, string> = { habits: "m-mine", star: "u-sun", two: "u-coral", nights: "m-night", move: "m-green", water: "u-skybg", next: "u-mist" };

/** The week in a few pictures: a page a tap, and at the end one habit to put first next week. */
export function Story({ us, day, close }: { us: Us; day?: Day; close: () => void }) {
  const { w, lang, myRole, dir } = us;
  const got = useTale(us, day ?? storyWeekDay(us.today));
  const prefs = usePrefs(), goal = useSettings()?.waterGoal || 8;
  const [at, setAt] = useState(0);
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const album = useAlbum(us);
  const pageCount = got?.tale.pages.length ?? 0;
  useEffect(() => {
    if (pageCount < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, [contenteditable]")) return;
      const step = (e.key === "ArrowRight" ? 1 : -1) * (dir === "rtl" ? -1 : 1);
      setAt((cur) => {
        const nextIdx = Math.max(0, Math.min(pageCount - 1, cur + step));
        if (nextIdx !== cur) {
          vibrate("tick");
          top.current?.closest(".u-over")?.scrollTo(0, 0);
        }
        return nextIdx;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pageCount, dir]);
  if (!got) return null;
  const { tale: x, start } = got, page = x.pages[Math.min(at, x.pages.length - 1)], last = at >= x.pages.length - 1;
  const go = (n: number) => { setAt(n); top.current?.closest(".u-over")?.scrollTo(0, 0); };
  const letters = x.days.map((d) => formatDay(d, { weekday: "narrow" }));
  const was = (now: number, then: number | null, tell: (n: number) => string, tiny: number) => then === null || Math.abs(now - then) < tiny ? null : <span className="m-was"><Icon name={now > then ? "up" : "down"} className="size-6" /><b className="u-num" dir="ltr">{tell(Math.abs(now - then))}</b> {w("tale.was")}</span>;
  const lead = (big: ReactNode, small: string, more?: ReactNode) => <div className="m-say"><h2><b className="u-big u-num" dir="ltr">{big}</b> <span>{small}</span></h2>{more}</div>;
  const next = { from: addDays(start, 7), to: addDays(start, 13) }, picked = firstOn(prefs.first, next.from);
  const body: Record<WeekPage, () => ReactNode> = {
    habits: () => <>
      {lead(`${Math.round(x.habits.avg)}%`, w("me.habits"), was(x.habits.avg, x.habits.was, (n) => `${Math.round(n)}%`, 1))}
      <div className="m-steps">{x.habits.v.map((v, i) => <span key={i} style={{ "--v": Math.max(0.08, (v ?? 0) / 100), "--i": i } as CSSProperties} data-top={i === x.habits.best || undefined}><i>{i === x.habits.best && <Bean role={myRole} face="laugh" size={62} touch act={{ key: 1, do: ["cheer", "dance"] }} />}<s data-none={v === null || undefined} /></i><b>{letters[i]}</b></span>)}</div>
    </>,
    star: () => x.star && <>
      <div className="m-star"><span className="m-medal"><i aria-hidden>{x.star.h.emoji}</i></span><Bean role={myRole} face="star" size={120} touch act={{ key: 1, do: ["party", "cheer"] }} /></div>
      <div className="m-say"><p>{w("tale.star")}</p><h2 className="u-h" dir="auto">{displayName(x.star.h.name, lang)}</h2></div>
      <ul className="m-rows">{[x.star, ...x.others].map((k) => <li key={k.h.id}><i aria-hidden>{k.h.emoji}</i><span>{k.days.map((d, i) => <s key={i} data-is={d === null ? "off" : d ? "on" : "no"} />)}</span><b className="u-num" dir="ltr">{k.kept}/{k.due}</b></li>)}</ul>
    </>,
    two: () => <TwoPage us={us} days={x.days} letters={letters} />,
    nights: () => <>
      {lead(told("sleep", x.nights.avg), w("tale.nights"), was(x.nights.avg, x.nights.was, (n) => told("sleep", n), 0.1))}
      <div className="m-moons">{x.nights.v.map((v, i) => <span key={i} data-none={v === null || undefined}><MoonOf v={(v ?? 0) / 8} /><b className="u-num" dir="ltr">{v === null ? "–" : told("sleep", v)}</b><small>{letters[i]}</small></span>)}<Bean role={myRole} face="sleep" size={104} bust /></div>
    </>,
    move: () => <>
      {lead(Math.round(x.steps.sum).toLocaleString("en-US"), w("tale.steps"))}
      <div className="m-tracks">{x.steps.v.map((v, i) => { const hi = x.steps.v[x.steps.best] || 1; return <span key={i} style={{ "--v": (v ?? 0) / hi, "--i": i } as CSSProperties} data-top={i === x.steps.best || undefined}><b>{letters[i]}</b><i><s>{i === x.steps.best && <Bean role={myRole} face="laugh" look={3} size={44} bust act={{ key: 1, do: "cheer" }} />}</s></i><em className="u-num" dir="ltr">{v === null ? "" : `${(v / 1000).toFixed(1)}k`}</em></span>; })}</div>
    </>,
    water: () => <>
      {lead(Math.round(x.water.sum), w("tale.cups"))}
      <div className="m-cups">{x.water.v.map((v, i) => <span key={i}><Glass full={(v ?? 0) / goal} width={54} /><b className="u-num">{v ?? "–"}</b><small>{letters[i]}</small></span>)}<Bean role={myRole} face={x.water.v.some((v) => (v ?? 0) >= goal) ? "happy" : "calm"} size={92} bust touch /></div>
    </>,
    next: () => <>
      <Bean role={myRole} face={picked ? "star" : "look"} size={128} touch className="m-mid" act={{ key: picked ?? "", do: picked ? "party" : "nod" }} />
      <div className="m-say"><h2 className="u-h">{w("tale.next")}</h2><p>{w("tale.nextSub")}</p></div>
      <div className="k-lead m-pick"><div role="radiogroup" aria-label={w("tale.next")}>{x.next.map((k) => { const on = picked === k.h.id; return <span key={k.h.id} className="k-pick" data-on={on || undefined}><button role="radio" aria-checked={on} onClick={() => { vibrate(on ? "off" : "on"); void updatePrefs({ first: on ? null : { id: k.h.id, ...next } }); }}><i aria-hidden>{k.h.emoji}</i><b className="u-grow" dir="auto">{displayName(k.h.name, lang)}</b>{on ? <span className="k-flag u-pop"><Icon name="flag" className="size-5" /></span> : <small className="u-num" dir="ltr">{k.kept}/{k.due}</small>}</button></span>; })}</div></div>
    </>,
  };
  const range = `${formatDay(x.days[0], { day: "numeric", month: "short" })} – ${formatDay(x.days[6], { day: "numeric", month: "short" })}`;
  // The other half of the week, the one for two, comes right after it. So Home has one door to both.
  const both = !day && us.s.phase === "paired" && !!weekOf(us, album);
  const done = (on = false) => { void markSeen(tellId(start)); if (on && both) show({ k: "week" }); else close(); };
  const shareWeek = async () => {
    if (shared || sharing) return;
    setSharing(true);
    try {
      const body = formatWeeklyStoryShare({
        range,
        habitsPct: x.habits.avg,
        sleepLabel: told("sleep", x.nights.avg),
        stepsSum: x.steps.sum,
        lang,
      });
      await post({ kind: "text", body });
      setShared(true);
      vibrate("done");
      toast("💬", lang === "ar" ? "انرسلت للشات" : "Shared to chat");
    } catch {
      toast("⚠️", lang === "ar" ? "تعذر الإرسال" : "Could not share");
    } finally {
      setSharing(false);
    }
  };
  return (
    <Over title={<span className="m-title">{w("tale")}<small>{range}</small></span>} tone={`${TONE[page]} m-over`} turn={at ? () => go(at - 1) : null} onClose={done}>
      <div ref={top} className="a-dots" aria-label={`${at + 1} / ${x.pages.length}`}>{x.pages.map((p, i) => <i key={p} data-on={i <= at || undefined} />)}</div>
      <div key={page} className="m-page">{body[page]()}</div>
      <div className="u-foot" style={{ display: "grid", gap: "0.45rem" }}>
        {last && us.s.phase === "paired" && (
          <button type="button" className="st-chip-btn" data-paper disabled={shared || sharing} style={{ justifySelf: "center" }} onClick={() => void shareWeek()}>
            {shared ? (lang === "ar" ? "انرسلت للشات ✓" : "Shared ✓") : (lang === "ar" ? "💬 شارك ملخص الأسبوع" : "💬 Share week to chat")}
          </button>
        )}
        <button className="u-btn" onClick={() => { vibrate("tap"); if (last) done(true); else go(at + 1); }}>{w(!last ? "pair.next" : both ? "week" : "done")}</button>
      </div>
    </Over>
  );
}

/** What the two of them kept together. */
function TwoPage({ us, days, letters }: { us: Us; days: Day[]; letters: string[] }) {
  const { s, w, lang, me, myRole, theirRole } = us;
  const list = sharedNow(s).map((h) => ({ h, two: halvesOf(s.halves, h.id, me?.seat ?? 0) }));
  const whole = list.reduce((n, { two }) => n + days.filter((d) => halfOn(two, d) === "both").length, 0);
  return (
    <>
      <div className="m-pair"><Bean role={theirRole} face="love" look={3} size={132} touch act={{ key: 1, do: "cheer" }} /><Bean role={myRole} face="love" look={-3} size={132} touch act={{ key: 1, do: "cheer" }} /></div>
      <div className="m-say"><h2><b className="u-big u-num">{whole}</b> <span>{w("tale.whole")}</span></h2></div>
      {list.slice(0, 3).map(({ h, two }) => <section key={h.id} className="m-both st-paper" data-paper><h3 className="u-h2"><i aria-hidden>{h.emoji}</i> <bdi>{displayName(h.name, lang)}</bdi></h3><div className="q-week">{days.map((d, i) => <span key={d}><Disc small us={us} half={halfOn(two, d)} />{letters[i]}</span>)}</div></section>)}
    </>
  );
}

/** A moon as full as the night was long: eight hours is a full one. */
function MoonOf({ v }: { v: number }) {
  const f = Math.min(1, Math.max(0, v)), x = 27 * (1 - 2 * f);
  return <svg viewBox="-30 -30 60 60" aria-hidden><circle r={27} fill="#fff" opacity={0.14} />{f > 0.02 && <path d={`M0 -27A27 27 0 0 1 0 27A${Math.max(0.01, Math.abs(x)).toFixed(2)} 27 0 0 ${x > 0 ? 0 : 1} 0 -27Z`} fill="#ffe9a8" />}{f > 0.7 && <g fill="#f3d47e"><circle cx={9} cy={-8} r={4} /><circle cx={13} cy={8} r={2.6} /><circle cx={3} cy={14} r={2} /></g>}</svg>;
}

/** The way in on Home, on Friday and the two days after it, until the story has been told. */
export function StoryDoor({ us }: { us: Us }) {
  const prefs = usePrefs();
  const wd = new Date(`${us.today}T00:00:00Z`).getUTCDay();
  const week = (wd === 5 || wd === 6 || wd === 0) && !prefs.seen.includes(tellId(weekStartOf(storyWeekDay(us.today)))) ? <Door us={us} /> : null;
  // One story at a time: a new month tells the last one first.
  return offersMonth(us.today, prefs.seen) ? <MonthDoor us={us} instead={week} /> : week;
}
function Door({ us }: { us: Us }) {
  const got = useTale(us, storyWeekDay(us.today));
  if (!got) return null;
  const { v, best } = got.tale.habits;
  return (
    <button className="m-door st-paper" data-paper data-card onClick={() => { vibrate("tap"); show({ k: "story" }); }}>
      <span className="u-grow"><h2 className="u-h2">{us.w("tale")}</h2></span>
      <span className="m-mini" aria-hidden>{v.map((x, i) => <i key={i} data-top={i === best || undefined} style={{ "--v": Math.max(0.12, (x ?? 0) / 100) } as CSSProperties} />)}</span>
      <Bean role={us.myRole} face={"star" satisfies Face} size={72} bust />
    </button>
  );
}
