"use client";
import type { CSSProperties } from "react";
import { addDays } from "@/lib/dates";
import { useEntries } from "@/lib/hooks";
import type { Series } from "@/lib/stats";
import { whySides, WHYS, WHY_KIND, type Side } from "@/lib/why";
import { Bean, type Face } from "../Bean";
import type { Us } from "../useUs";

/** On the mood's own page: what the good days were about beside what the hard ones were. Counts, and nothing more. */
export function Whys({ us, moods }: { us: Us; moods: Series }) {
  const { w, today, myRole } = us, rows = useEntries(WHY_KIND), got = rows && whySides(rows, moods, addDays(today, -89), today);
  if (!got) return null;
  const top = Math.max(1, ...[...got.good, ...got.hard].map((x) => x.n));
  const side = (name: "good" | "hard", list: Side, face: Face) => list.length > 0 && (
    <div className="dd-side st-paper" data-side={name}>
      <header><Bean role={myRole} face={face} size={62} bust /><h3 className="u-h2">{w(`why.${name}`)}</h3></header>
      <ul>{list.slice(0, 4).map((x) => <li key={x.id} style={{ "--v": x.n / top } as CSSProperties}><i aria-hidden>{WHYS.find((y) => y.id === x.id)!.art}</i><b>{w(`why.${x.id}`)}</b><em className="u-num">{x.n}</em></li>)}</ul>
    </div>
  );
  return <section className="dd-sides"><h2 className="u-h2">{w("why.days")}</h2>{side("good", got.good, "laugh")}{side("hard", got.hard, "sad")}</section>;
}
