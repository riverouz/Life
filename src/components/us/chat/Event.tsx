"use client";
import Link from "next/link";
import { cakeOf } from "@/lib/duo/cake";
import { jobName } from "@/lib/duo/jobs";
import { show } from "@/lib/duo/overlay";
import { useNext } from "@/lib/next";
import { questionFor, questionText } from "@/lib/duo/questions";
import type { MealSlot, Post, Role } from "@/lib/duo/types";
import { Bean } from "../Bean";
import { CakeArt } from "../cake/art";
import { GameArt } from "../games/art";
import { gameView } from "../games/view";
import { goalText } from "../goals";
import { Photo } from "../parts";
import { VoteEvent } from "../onward/Votes";
import { useJobs } from "../useJobs";
import type { Us } from "../useUs";

/** Something the two did together: plates that opened, a duel, a goal, a game. */
export function Event({ us, p }: { us: Us; p: Post }) {
  const { s, w, wt } = us, slim = useNext();
  const m = p.meta as Record<string, string>;
  const winner = (id: string | null | undefined) => s.members.find((x) => x.user_id === id);
  const said = (id: string, key: "post.duel.won" | "post.game.won") => (id === s.me ? w("play.won") : wt(key));
  if (p.kind === "reveal") {
    const parts = s.parts.filter((x) => x.reveal_id === m.reveal);
    const [a, b] = [parts.find((x) => x.user_id !== s.me), parts.find((x) => x.user_id === s.me)];
    if (m.kind === "question") {
      const q = questionFor(s.couple?.id ?? "", m.day);
      const said1 = (body: string | null | undefined, role: Role) => {
        const who = q.kind === "who" ? s.members.find((x) => String(x.seat) === body) : undefined;
        return body ? <span data-role={role} dir="auto">{who ? <Bean role={who.role} size={52} bust /> : body.length > 60 ? `${body.slice(0, 58).trimEnd()}…` : body}</span> : null;
      };
      return <button className="c-asked u-coral" onClick={() => show({ k: "question", day: m.day })}><b>{questionText(q, us.lang)}</b>{said1(a?.body, us.theirRole)}{said1(b?.body, us.myRole)}</button>;
    }
    return (
      <button className="c-plates" onClick={() => show({ k: "plate", day: m.day, slot: m.slot as MealSlot })}>
        <Photo path={a?.photo} /><Photo path={b?.photo} />
        <b>{w(`slot.${m.slot as MealSlot}`)}</b>
      </button>
    );
  }
  if (p.kind === "duel") {
    const d = s.duels.find((x) => x.id === m.duel);
    const win = winner(d?.winner);
    return <button className="u-event u-skybg" onClick={() => show({ k: "duel" })}>{win ? <Bean role={win.role} face="laugh" size={48} bust /> : <GameArt kind="tug" size={44} />}<span className="u-grow">{m.state === "on" ? w("post.duel.on") : win ? said(win.user_id, "post.duel.won") : w("post.duel.level")}</span></button>;
  }
  if (p.kind === "goal") {
    const g = s.goals.find((x) => x.id === m.goal);
    return <button className="u-event u-mist" onClick={() => show({ k: "goal" })}><Bean role="bride" face="love" size={44} bust /><Bean role="groom" face="love" size={44} bust /><span className="u-grow">{w("post.goal")}{g ? `: ${goalText(us, g.title)}` : ""}</span></button>;
  }
  if (m.kind === "vote" || m.kind === "voted") return <VoteEvent us={us} p={p} />;
  if (m.kind === "cake") return <CakeEvent us={us} p={p} />;
  const g = s.games.find((x) => x.id === m.game);
  const win = winner(g?.winner);
  const kind = g?.kind ?? (m.kind === "know" || m.kind === "lines" ? m.kind : "four");
  const both = g && (kind === "draw" || kind === "meld") && gameView(s, g).together;
  if (slim) return (
    <Link className="c-game" href={`/play?g=${kind}`} data-role={win?.role} data-both={both || undefined}>
      {win ? <Bean role={win.role} face="laugh" size={64} bust act={{ key: p.id, do: "cheer" }} /> : <span className="c-pair"><Bean role={us.theirRole} face={both ? "love" : "wink"} size={56} bust /><Bean role={us.myRole} face={both ? "love" : "wink"} size={56} bust /></span>}
      <span className="u-grow"><b>{kind === "lines" ? w("lines.opening") : win ? said(win.user_id, "post.game.won") : both ? w("post.game.both") : w("post.game.level")}</b><small>{w(`game.${kind}`)}</small></span><i aria-hidden><GameArt kind={kind} size={34} /></i>
    </Link>
  );
  return <Link className="u-event u-blue" href={`/play?g=${kind}`} style={{ color: "inherit", textDecoration: "none" }}><GameArt kind={kind} size={44} /><span className="u-grow">{w(`game.${kind}`)}<span className="u-quiet" style={{ display: "block", fontWeight: 600 }}>{kind === "lines" ? w("lines.opening") : win ? said(win.user_id, "post.game.won") : both ? w("post.game.both") : w("post.game.level")}</span></span></Link>;
}

/** A cake decided whose job it is. Who won is who posted it; a level cake has nobody. */
function CakeEvent({ us, p }: { us: Us; p: Post }) {
  const { s, w, lang } = us;
  const id = String(p.meta.job), j = useJobs()?.all.find((x) => x.id === id);
  return (
    <button className="u-event u-coral" onClick={() => show(cakeOf(s.cakes, id)?.done_at ? { k: "cake", job: id } : { k: "jobs" })}>
      <CakeArt size={44} /><span className="u-grow"><bdi>{j ? jobName(j, lang) : w("cake")}</bdi><span className="u-quiet" style={{ display: "block", fontWeight: 600 }}>{!p.author ? w("cake.level") : p.author === s.me ? w("cake.won") : w("cake.lost")}</span></span>
    </button>
  );
}
