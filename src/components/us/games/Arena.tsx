"use client";
import { useRef, useState, type CSSProperties } from "react";
import { addDays } from "@/lib/dates";
import { prizeOf, raceOf, weekOf } from "@/lib/duo/race";
import { openGame } from "@/lib/duo/overlay";
import { readGameTallies } from "@/lib/duo/store";
import type { Game, GameKind } from "@/lib/duo/types";
import { holdStill } from "@/lib/feel";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, type Face } from "../Bean";
import { Pan, Roll } from "../parts";
import type { Us } from "../useUs";
import { GameArt } from "./art";
import { Preview } from "./Preview";

const COOP_KINDS = new Set<GameKind>(["draw", "meld", "wave", "corpse", "snap"]);

/** The week's race over every game with a winner, plus editable stakes, co-op sync meter, and all-time rivalry modal. */
export function Race({ us }: { us: Us }) {
  const { s, w, wt, lang, today, myRole, theirRole, name } = us;
  const ar = lang === "ar";
  const week = weekOf(today), now = raceOf(s.games, week, s.me), was = raceOf(s.games, addDays(week, -7), s.me);
  const [customStake, setCustomStake] = useState<string>(() => {
    try { return localStorage.getItem("life.stake") ?? ""; } catch { return ""; }
  });
  const [editStake, setEditStake] = useState(false);
  const [draftStake, setDraftStake] = useState("");
  const [tallies, setTallies] = useState<{ kind: string; mine: number; theirs: number; draws: number; total: number; best_meld: number | null }[] | null>(null);

  const prize = (from: string) => customStake.trim() || prizeOf(s.couple?.id ?? "", from)[ar ? 1 : 0];
  const top = Math.max(now.mine, now.theirs), opens = !top && was.mine !== was.theirs;
  const line = opens ? (was.mine > was.theirs ? w : wt)(was.mine > was.theirs ? "week.won" : "week.lost", { p: prize(addDays(week, -7)) }) : w("week.prize", { p: prize(week) });
  const coopWins = s.games.filter((g) => g.over_at && COOP_KINDS.has(g.kind)).length;
  const coopTarget = Math.max(5, Math.ceil((coopWins + 1) / 5) * 5);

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
      <div className="up-qchips" style={{ justifyContent: "center", marginTop: 6 }}>
        <button type="button" onClick={() => { setDraftStake(customStake); setEditStake(true); }}>{w("play.stakes")}</button>
        <button type="button" onClick={() => { vibrate("tap"); void readGameTallies().then(setTallies); }}>{w("play.rivalry")}</button>
      </div>
      {coopWins > 0 && (
        <div style={{ width: "100%", maxWidth: 260, marginTop: 8 }}>
          <small className="u-quiet" style={{ display: "block", textAlign: "center", marginBottom: 4 }}>{ar ? `تعاونكم سوا: ${coopWins}/${coopTarget}` : `Co-op sync: ${coopWins}/${coopTarget}`}</small>
          <div className="up-coop-bar"><span style={{ width: `${Math.min(100, (coopWins / coopTarget) * 100)}%` }} /></div>
        </div>
      )}
      {editStake && (
        <Pan title={w("play.stakes")} onClose={() => setEditStake(false)}>
          <form className="u-stack" onSubmit={(e) => { e.preventDefault(); const v = draftStake.trim(); setCustomStake(v); try { if (v) localStorage.setItem("life.stake", v); else localStorage.removeItem("life.stake"); } catch {} setEditStake(false); }}>
            <input className="u-field" maxLength={60} dir="auto" value={draftStake} placeholder={ar ? "مثلاً: عشا على الخاسر" : "e.g. Loser makes tea"} onChange={(e) => setDraftStake(e.target.value)} />
            <button className="u-btn">{w("save")}</button>
          </form>
        </Pan>
      )}
      {tallies && (
        <Pan title={w("play.rivalry")} onClose={() => setTallies(null)}>
          <div className="u-stack" style={{ gap: 8 }}>
            {tallies.length === 0 ? <p className="u-quiet">{ar ? "العبوا أول لعبة!" : "Play a game first!"}</p> : tallies.map((t) => (
              <div key={t.kind} className="u-row">
                <span className="u-grow" style={{ fontWeight: 700 }}>{w(`game.${t.kind as GameKind}`)}</span>
                <b className="u-num">{t.mine} – {t.theirs}</b>
                {t.draws > 0 && <small className="u-quiet u-num">({t.draws})</small>}
              </div>
            ))}
          </div>
        </Pan>
      )}
    </header>
  );
}

export type Seat = { k: GameKind; g?: Game; join: boolean; mine: boolean };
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

export function Shelf({ us, kinds, tone, fresh }: { us: Us; kinds: GameKind[]; tone: (k: GameKind) => string; fresh: (k: GameKind) => boolean }) {
  const { s, w, myRole, theirRole } = us, box = useRef<HTMLDivElement>(null), busy = useRef(false);
  const wins = (k: GameKind, me: boolean) => s.games.filter((g) => g.kind === k && g.winner && (g.winner === s.me) === me).length;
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
      <button className="pl-any" style={{ gridColumn: `span ${Math.max(1, 3 - (kinds.length % 3))}` }} onClick={() => void pick()}><Icon name="dice" className="size-12" /><b>{w("play.any")}</b></button>
    </div>
  );
}
