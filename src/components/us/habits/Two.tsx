"use client";
import { useEffect, useRef, useState } from "react";
import { toggleHabit } from "@/lib/actions";
import { burst } from "@/lib/burst";
import { addDays, formatDay } from "@/lib/dates";
import { answerHabit, askedOf, halfOn, halvesOf, planOf, runOfTwo, sharedNow, type Half } from "@/lib/duo/habits";
import { show } from "@/lib/duo/overlay";
import { post } from "@/lib/duo/store";
import type { SharedHabit } from "@/lib/duo/types";
import { vibrate } from "@/lib/haptics";
import { displayName } from "@/lib/i18n";
import { formatSchedule, isDue } from "@/lib/schedule";
import { toast } from "@/lib/toast";
import type { Habit } from "@/lib/db";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import type { Us } from "../useUs";

/** One disc in two halves: theirs where reading starts, mine on the other side. Each lights up when it's done. */
export function Disc({ half, us, children, small }: { half: Half; us: Us; children?: React.ReactNode; small?: boolean }) {
  return (
    <span className="q-disc" data-small={small || undefined} data-whole={half === "both" || undefined}>
      <i data-role={us.theirRole} data-on={half === "both" || half === "theirs" || undefined} /><i data-role={us.myRole} data-on={half === "both" || half === "mine" || undefined} />
      {children && <span>{children}</span>}
    </span>
  );
}

/** A habit the two keep together: the disc is whole once both have done it today. */
export function TwoCard({ us, h, bare }: { us: Us; h: SharedHabit; /** Inside the habit's own page, which already says its name. */ bare?: boolean }) {
  const { s, me, w, lang, today, name, myRole, theirRole } = us;
  const box = useRef<HTMLButtonElement>(null);
  const [nudged, setNudged] = useState(false);
  const [nudging, setNudging] = useState(false);
  const seat = me?.seat ?? 0, two = halvesOf(s.halves, h.id, seat), plan = planOf(h);
  const now = halfOn(two, today), due = isDue(plan, today), mine = two.mine.has(today), theirs = two.theirs.has(today), run = runOfTwo(two, plan, today);
  // The second half is the one worth a party, whoever brought it. Once a day on each phone.
  const key = `life-whole:${h.id}:${today}`;
  useEffect(() => {
    if (now !== "both") return;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { return; }
    const id = setTimeout(() => { vibrate("done"); burst(box.current, myRole, 24, "party"); }, 260);
    return () => clearTimeout(id);
  }, [now, key, myRole]);
  const title = displayName(h.name, lang);
  const nudge = async () => {
    if (nudged || nudging) return;
    setNudging(true);
    try {
      await post({ kind: "text", body: `🤝 ${h.emoji} ${title}` });
      setNudged(true);
      vibrate("done");
      toast("👋", lang === "ar" ? "انرسل تذكير لطيف" : "Sent a gentle nudge");
    } catch {
      toast("⚠️", lang === "ar" ? "تعذر الإرسال" : "Could not send");
    } finally {
      setNudging(false);
    }
  };
  return (
    <article className="q-card st-paper" data-paper data-whole={now === "both" || undefined}>
      {!bare && <header><button type="button" onClick={() => { vibrate("tap"); show({ k: "habits", id: h.id }); }}><h3 className="u-h2"><bdi>{title}</bdi></h3></button>{run > 1 && <b className="q-run u-num">🔥 {run}</b>}</header>}
      <div className="q-stage">
        <Bean role={theirRole} face={now === "both" ? "love" : theirs ? "laugh" : "calm"} look={3} size={86} bust touch act={now === "both" ? { key: "both", do: ["party", "dance"] } : theirs ? { key: "in", do: "cheer" } : undefined} />
        <button type="button" ref={box} className="q-tap" role="checkbox" aria-checked={mine} disabled={!due && !mine} aria-label={`${title}: ${name} ${theirs ? "✓" : "–"}, ${w("you")} ${mine ? "✓" : "–"}`} onClick={() => { vibrate(mine ? "off" : "done"); void toggleHabit(h.id, today); }}>
          <Disc half={now} us={us}><i aria-hidden>{h.emoji}</i></Disc>
        </button>
        <Bean role={myRole} face={now === "both" ? "love" : mine ? "laugh" : theirs ? "wink" : "calm"} look={-3} size={86} bust touch act={now === "both" ? { key: "both", do: ["party", "cheer"] } : mine ? { key: "in", do: "cheer" } : undefined} />
      </div>
      {due && mine && !theirs && s.phase === "paired" && (
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "0.45rem" }}>
          <button type="button" className="st-chip-btn" data-paper disabled={nudged || nudging} onClick={() => void nudge()}>
            {nudged ? (lang === "ar" ? "تم التذكير ✓" : "Nudged ✓") : nudging ? (lang === "ar" ? "جاري الإرسال..." : "Sending...") : (lang === "ar" ? "👋 ذكّر" : "👋 Nudge")}
          </button>
        </div>
      )}
      <div className="q-week" aria-hidden>{Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((d) => <span key={d} data-today={d === today || undefined} data-off={(!isDue(plan, d) && halfOn(two, d) === "none") || undefined}><Disc small us={us} half={halfOn(two, d)} />{formatDay(d, { weekday: "narrow" })}</span>)}</div>
    </article>
  );
}

/** Every shared habit, and what the partner asked for on top. Nothing at all while there is neither. */
export function TwoHabits({ us, title = true }: { us: Us; title?: boolean }) {
  const list = sharedNow(us.s), ask = askedOf(us.s);
  if (!list.length && !ask.length) return null;
  return (
    <section className="q-two">
      {title && list.length > 0 && <h2 className="u-h">{us.w("two")}</h2>}
      <HabitCall us={us} />
      {list.map((h) => <TwoCard key={h.id} us={us} h={h} />)}
    </section>
  );
}

/** They want to keep a habit with me: one yes, and it's on both phones. */
export function HabitCall({ us }: { us: Us }) {
  const { s, w, wt, lang, today, theirRole } = us;
  const h = askedOf(s)[0];
  if (!h) return null;
  const say = (yes: boolean) => { vibrate(yes ? "done" : "tap"); void answerHabit(h, yes, today); };
  const often = formatSchedule({ ...h.plan, startDay: h.start } as Habit, lang) ?? w("hab.daily");
  return (
    <section className={`q-ask st-paper ${theirRole === "bride" ? "u-sun" : "u-blue"}`} data-paper>
      <Bean role={theirRole} face="wink" size={92} bust touch act={{ key: h.id, do: "wave" }} />
      <div><p>{wt("two.asks")}</p><h2 className="u-h2"><i aria-hidden>{h.emoji}</i> <bdi>{displayName(h.name, lang)}</bdi></h2><small>{often}</small></div>
      <div className="q-yes"><button type="button" data-paper className="u-btn u-btn-sm" onClick={() => say(true)}><Icon name="check" className="size-6" />{w("two.yes")}</button><button type="button" data-paper className="u-btn u-btn-sm k-soft" onClick={() => say(false)}>{w("duel.no")}</button></div>
    </section>
  );
}
