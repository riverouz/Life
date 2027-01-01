"use client";
import { toggleHabit } from "@/lib/actions";
import { burst } from "@/lib/burst";
import { halfOn, halvesOf, planOf, runOfTwo, sharedNow } from "@/lib/duo/habits";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { displayName } from "@/lib/i18n";
import { isDue } from "@/lib/schedule";
import { Bean } from "../Bean";
import type { Us } from "../useUs";
import { Disc } from "./Two";

/** The habits the two keep together, on Home: one line each, a tap on the disc puts my half in. */
export function TwoStrip({ us }: { us: Us }) {
  const { s, me, w, wt, lang, today, myRole, theirRole } = us, seat = me?.seat ?? 0;
  const list = sharedNow(s).map((h) => ({ h, two: halvesOf(s.halves, h.id, seat) })).filter(({ h, two }) => isDue(planOf(h), today) || halfOn(two, today) !== "none");
  if (!list.length) return null;
  return (
    <div className="hh-twos">
      {list.map(({ h, two }) => {
        const half = halfOn(two, today), mine = two.mine.has(today), run = runOfTwo(two, planOf(h), today), name = displayName(h.name, lang);
        return (
          <div key={h.id} className="hh-two" data-whole={half === "both" || undefined}>
            <button type="button" data-paper role="checkbox" aria-checked={mine} aria-label={name} onClick={(e) => { vibrate(mine ? "off" : "done"); if (!mine) burst(e.currentTarget, myRole, half === "theirs" ? 20 : 9); void toggleHabit(h.id, today); }}><Disc half={half} us={us}><i aria-hidden>{h.emoji}</i></Disc></button>
            <button type="button" data-paper className="u-grow" onClick={() => { vibrate("tap"); show({ k: "habits", id: h.id }); }}><b dir="auto">{name}</b><small>{half === "both" ? <>{w("two.whole")}{run > 1 && <span className="u-num"> 🔥 {run}</span>}</> : half === "theirs" ? wt("two.theirs") : half === "mine" ? w("two.mine") : run > 1 ? <span className="u-num">🔥 {run}</span> : null}</small></button>
            <Bean role={theirRole} face={half === "both" ? "love" : half === "theirs" ? "wink" : "calm"} look={3} size={58} bust act={half === "none" || half === "mine" ? undefined : { key: half, do: "cheer" }} />
          </div>
        );
      })}
    </div>
  );
}
