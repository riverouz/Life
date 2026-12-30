"use client";
import { localDay } from "@/lib/dates";
import { toFill, type Moved } from "@/lib/duo/fill";
import { show } from "@/lib/duo/overlay";
import { goalSum } from "@/lib/duo/rules";
import { later, peekDuo } from "@/lib/duo/store";
import type { Goal } from "@/lib/duo/types";
import { burst } from "@/lib/burst";
import { useSets, useWatchDays } from "@/lib/hooks";
import { unitFor } from "@/lib/i18n";
import { Icon } from "../Icon";
import { vibrate } from "../ui";
import { Bean } from "./Bean";
import { goalText } from "./goals";
import type { Us } from "./useUs";

export function addToGoal(goal: string, by: number) {
  const s = peekDuo(), id = crypto.randomUUID();
  vibrate(by > 0 ? "confirm" : "tick");
  void later("goal_add", { p_id: id, p_goal: goal, p_amount: by }, ["adds", "goals", "posts"], { adds: [{ id, goal_id: goal, user_id: s.me ?? "", amount: by, at: new Date().toISOString() }, ...s.adds] });
}

/** What the watch has for each goal that isn't in it yet. */
export function useFill(goals: Goal[], us: Us): (g: Goal) => number {
  const { s } = us;
  const first = goals.reduce<string | null>((d, g) => { const day = localDay(g.created_at); return !d || day < d ? day : d; }, null);
  const watch = useWatchDays(first), sets = useSets();
  const days = new Map<string, Moved>(watch ?? []);
  for (const x of sets ?? []) if (first && x.day >= first) days.set(x.day, { ...days.get(x.day), trained: true });
  return (g: Goal) => {
    if (g.done_at) return 0;
    const from = localDay(g.created_at);
    return toFill(g, [...days].filter(([d]) => d >= from && d <= us.today).map(([, v]) => v), goalSum(g, s.adds, s.me).mine);
  };
}

export function Fill({ us, g, n, small }: { us: Us; g: Goal; n: number; small?: boolean }) {
  return (
    <button data-paper className={`u-btn g-fill ${us.myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}${small ? " u-btn-sm" : ""}`} onClick={(e) => { burst(e.currentTarget, us.myRole, 12); addToGoal(g.id, n); }}>
      <Icon name={g.title === "goal.train" ? "dumbbell" : "watch"} className="size-6" /><b><bdi dir="ltr" className="u-num">+{n.toLocaleString("en-US")}</bdi> <bdi>{unitFor(n, goalText(us, g.unit), us.lang)}</bdi></b>
    </button>
  );
}

/** A goal on Home: the two of them on their way to the flag, and what the watch has to add, a tap away. */
export function GoalCard({ us, g, fill }: { us: Us; g: Goal; fill: number }) {
  const { s, myRole, theirRole } = us, sum = goalSum(g, s.adds, s.me), all = sum.mine + sum.theirs;
  const pct = Math.min(100, Math.round((all / Math.max(1, g.target)) * 100));
  const ink = (r: string) => `var(--u-${r === "bride" ? "sun" : "blue-body"})`;
  const part = (v: number) => `${(100 * Math.max(0, v)) / Math.max(1, Math.max(0, sum.mine) + Math.max(0, sum.theirs))}%`;
  return (
    <div className="g-card" data-card>
      <button className="g-cover" aria-label={`${goalText(us, g.title)}: ${all.toLocaleString("en-US")} / ${g.target.toLocaleString("en-US")}`} onClick={() => { vibrate("tap"); show({ k: "goal", id: g.id }); }} />
      <div className="g-top"><b className="u-h2"><bdi>{goalText(us, g.title)}</bdi></b>{fill > 0 && <Fill us={us} g={g} n={fill} small />}</div>
      <div className="g-way" aria-hidden style={{ "--at": sum.share } as React.CSSProperties}>
        <span className="g-two"><Bean role={theirRole} face="happy" size={44} touch={false} /><Bean role={myRole} face="laugh" size={44} touch={false} /></span>
        <svg viewBox="0 0 28 40" className="g-flag"><path d="M7 38V4" stroke="var(--u-ink)" strokeWidth={4} strokeLinecap="round" /><path d="M9 5h17l-5 6 5 6H9Z" fill="#ff8a6b" /></svg>
        <span className="g-bar"><i><u style={{ width: part(sum.theirs), background: ink(theirRole) }} /><u style={{ width: part(sum.mine), background: ink(myRole) }} /></i></span>
      </div>
      <small className="u-num"><bdi dir="ltr">{all.toLocaleString("en-US")} / {g.target.toLocaleString("en-US")}</bdi> <bdi>{g.target > 2 ? unitFor(g.target, goalText(us, g.unit), us.lang) : goalText(us, g.unit)}</bdi><span className="u-quiet" dir="ltr"> · {pct}%</span></small>
    </div>
  );
}
