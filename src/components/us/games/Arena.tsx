"use client";
import { useRef, type CSSProperties } from "react";
import { addDays } from "@/lib/dates";
import { prizeOf, raceOf, weekOf } from "@/lib/duo/race";
import { openGame } from "@/lib/duo/overlay";
import type { Game, GameKind } from "@/lib/duo/types";
import { holdStill } from "@/lib/feel";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, type Face } from "../Bean";
import { Roll } from "../parts";
import type { Us } from "../useUs";
import { GameArt } from "./art";
import { Preview } from "./Preview";

/** The week's race over every game with a winner: each stands on as many wins as they have, so who leads needs no reading. */
export function Race({ us }: { us: Us }) {
  const { s, w, wt, lang, today, myRole, theirRole, name } = us;
  const week = weekOf(today), now = raceOf(s.games, week, s.me), was = raceOf(s.games, addDays(week, -7), s.me);
  const prize = (from: string) => prizeOf(s.couple?.id ?? "", from)[lang === "ar" ? 1 : 0];
  const top = Math.max(now.mine, now.theirs), opens = !top && was.mine !== was.theirs;
  const line = opens ? (was.mine > was.theirs ? w : wt)(was.mine > was.theirs ? "week.won" : "week.lost", { p: prize(addDays(week, -7)) }) : w("week.prize", { p: prize(week) });
  const step = (mine: boolean) => {
    const n = mine ? now.mine : now.theirs, ahead = n - (mine ? now.theirs : now.mine);
    const face: Face = !top ? "happy" : ahead > 0 ? "laugh" : ahead < 0 ? "grumpy" : "wink";
    return (
      <div className="pl-step" data-role={mine ? myRole : theirRole} data-lead={ahead > 0 || undefined} style={{ "--n": top ? n / Math.max(top, 3) : 0 } as CSSProperties}>
        <Bean role={mine ? myRole : theirRole} face={face} look={mine ? -3 : 3} size={96} touch act={ahead > 0 ? { key: `${week}${n}`, do: ["party", "dance"] } : { key: `${week}${n}`, do: "hop" }} />
        <b className="u-big u-num"><Roll value={String(n)} /></b>
      </div>
    );
  };
  return (
    <header className="pl-top" aria-label={`${name} ${now.theirs}, ${w("you")} ${now.mine}`}>
      <div className="pl-steps">{step(false)}{step(true)}</div>
      <p className="pl-prize">{line}</p>
    </header>
  );
}

export type Seat = { k: GameKind; g?: Game; /** They sit at it right now. */ join: boolean; /** It waits for me. */ mine: boolean };
/** The games that are on, one card each: the board as it stands, in the colour of whoever's turn it is, with that one at its edge. */
export function Deck({ us, seats }: { us: Us; seats: Seat[] }) {
  const { w, wt, myRole, theirRole } = us;
  return (
    <div className="pl-deck" data-n={Math.min(2, seats.length)}>
      {seats.map(({ k, g, join, mine }) => {
        const role = !g || mine ? myRole : theirRole;
        const says = join ? w("chat.join") : g ? (mine ? w(g.over_at ? "lines.read" : "play.yours") : wt("play.theirs")) : w("play.start");
        return (
          <button key={k} className="pl-card" data-role={role} data-mine={(mine || !g) || undefined} onClick={() => openGame(k)}>
            <Preview us={us} kind={k} g={g} />
            <span className="pl-who u-live" key={role}><Bean role={join ? theirRole : role} face={join ? "happy" : mine || !g ? "wink" : "look"} size={56} bust act={{ key: g?.moved_at ?? "", do: mine ? "nod" : "think" }} /></span>
            <span className="pl-foot"><b className="u-h2">{w(`game.${k}`)}</b><span className="pl-go">{says}</span></span>
          </button>
        );
      })}
    </div>
  );
}

/** Every other game, each with how it stands between the two. */
export function Shelf({ us, kinds, tone, fresh }: { us: Us; kinds: GameKind[]; tone: (k: GameKind) => string; fresh: (k: GameKind) => boolean }) {
  const { s, w, myRole, theirRole } = us, box = useRef<HTMLDivElement>(null), busy = useRef(false);
  const wins = (k: GameKind, me: boolean) => s.games.filter((g) => g.kind === k && g.winner && (g.winner === s.me) === me).length;
  // The light runs over the games, slower and slower, and stops at one.
  const pick = async () => {
    if (busy.current || !kinds.length) return;
    vibrate("confirm");
    const at = Math.floor(Math.random() * kinds.length), tiles = [...(box.current?.querySelectorAll<HTMLElement>("[data-kind]") ?? [])];
    if (holdStill() || tiles.length < 3) return openGame(kinds[at]);
    busy.current = true;
    const hops = tiles.length + at;
    for (let i = 0; i <= hops; i++) {
      const el = tiles[i % tiles.length];
      el.dataset.lit = "";
      vibrate("tick");
      await new Promise((r) => setTimeout(r, i === hops ? 260 : 34 + 90 * (i / hops) ** 2));
      delete el.dataset.lit;
    }
    busy.current = false;
    if (box.current?.isConnected) openGame(kinds[at]);
  };
  return (
    <div className="pl-shelf" ref={box}>
      {kinds.map((k) => {
        const [a, b] = [wins(k, false), wins(k, true)];
        return (
          <button key={k} data-kind={k} className={tone(k)} onClick={() => openGame(k)}>
            <GameArt kind={k} size={56} /><b>{w(`game.${k}`)}</b>
            {fresh(k) ? <small data-role={myRole}>{w("chat.new")}</small> : a + b > 0 && <span className="pl-tally" aria-label={`${us.name} ${a}, ${w("you")} ${b}`}><i className="u-num" data-role={theirRole}>{a}</i><i className="u-num" data-role={myRole}>{b}</i></span>}
          </button>
        );
      })}
      <button className="pl-any" style={{ gridColumn: `span ${3 - (kinds.length % 3)}` }} onClick={() => void pick()}><Icon name="dice" className="size-12" /><b>{w("play.any")}</b></button>
    </div>
  );
}
