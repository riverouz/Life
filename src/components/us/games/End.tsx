"use client";
import { useEffect, useState, type ReactNode } from "react";
import { formatGameShareLine, type GameShareOutcome } from "@/lib/duo/arcade";
import { prizeOf, raceOf, weekOf } from "@/lib/duo/race";
import { post } from "@/lib/duo/store";
import { resolveWeeklyStake, readLocalWeeklyStake } from "@/lib/duo/worldSync";
import { addDays } from "@/lib/dates";
import type { Game, Role } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { vibrate } from "../../ui";
import { Duo, type Face } from "../Bean";
import { Count } from "../parts";
import { Ending } from "../pea/ending";
import type { Us } from "../useUs";
import { GameArt } from "./art";

/** True a moment after a game is over, so the last move can be seen first. */
export function useEnded(id: string | null): boolean {
  const [seen, setSeen] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => { vibrate("done"); setSeen(id); }, 1250);
    return () => clearTimeout(t);
  }, [id]);
  return !!id && seen === id;
}

const FIELD = [-70, 0, 530, 440] as const, PLACE = { mid: 195, ground: 414, apart: 78, size: 1.5 };
/** The end of a game: who won, the count between the two, and the next game one tap away. */
export function End({ us, g, won, winner, both, title, sub, wall, asked, onAgain, onBoard }: {
  us: Us; g: Game; won: Role | null; winner: string | null; both: boolean | null; title: string | null; sub: string | null;
  /** What they made in it, to look back at. */
  wall?: ReactNode;
  /** The other one already started the next game. */
  asked: boolean; onAgain: () => void; onBoard: () => void;
}) {
  const { s, w, wt, dir, lang, name, today, myRole, theirRole } = us;
  const ar = lang === "ar";
  const [localStake] = useState(readLocalWeeklyStake);
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  // The race of this week, over every game with a winner, and what it is about. A new week opens with who took the last one.
  const week = weekOf(today), race = raceOf(s.games, week, s.me, g.id), was = raceOf(s.games, addDays(week, -7), s.me);
  const before = (me: boolean) => (me ? race.mine : race.theirs);
  const prize = (day: string) => prizeOf(s.couple?.id ?? "", day)[ar ? 1 : 0];
  const currentStake = resolveWeeklyStake(s.things, week, localStake, prize(week));
  const opens = race.mine + race.theirs === 0 && was.mine !== was.theirs;
  const stake = both !== null ? null : opens ? (was.mine > was.theirs ? w : wt)(was.mine > was.theirs ? "week.won" : "week.lost", { p: prize(addDays(week, -7)) }) : w("week.prize", { p: currentStake });
  const now = (me: boolean) => before(me) + Number(winner !== null && (winner === s.me) === me);
  // The new point is counted in front of them.
  const [up, setUp] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setUp(true), 700);
    return () => clearTimeout(id);
  }, []);
  const [left, right] = dir === "rtl" ? [myRole, theirRole] : [theirRole, myRole];
  const face = (r: Role): Face => (won ? (r === won ? "laugh" : "grumpy") : both === false ? "sad" : "happy");
  const shareOutcome: GameShareOutcome = both !== null ? (both ? "coop-win" : "coop-done") : winner === null ? "draw" : winner === s.me ? "won" : "lost";
  const shareToChat = async () => {
    if (shared || sharing) return;
    setSharing(true);
    const body = formatGameShareLine({
      gameName: w(`game.${g.kind}`),
      lang,
      outcome: shareOutcome,
      mine: both === null ? now(true) : undefined,
      theirs: both === null ? now(false) : undefined,
      stake: both === null ? currentStake : null,
    });
    try {
      await post({ kind: "text", body });
      setShared(true);
      vibrate("done");
      toast("💬", ar ? "انرسلت للشات" : "Shared to chat");
    } catch {
      toast("⚠️", w("err.offline"));
    } finally {
      setSharing(false);
    }
  };
  return (
    <div className="f-end">
      <h2 className="u-big u-pop u-live">{title}</h2>
      {sub && <p className="u-h2">{sub}</p>}
      {both === null && (
        <p className="f-count" aria-label={`${name} ${now(false)}, ${w("you")} ${now(true)}`}>
          {([theirRole, myRole] as const).map((r, i) => <b key={r} data-role={r} data-up={(up && r === won) || undefined} className="u-num u-live"><Count n={up ? now(!!i) : before(!!i)} /></b>)}
        </p>
      )}
      {stake && <p className="f-stake">{stake}</p>}
      {wall}
      <div className="f-stage" data-low={!!wall || undefined}>
        <svg viewBox="0 0 390 120" preserveAspectRatio="none" aria-hidden><path d="M0 46Q150-14 390 40V120H0Z" fill="var(--u-grass)" /></svg>
        <Duo box={FIELD} at={PLACE} left={left} right={right} faces={[face(left), face(right)]} moments={false} as={Ending} tune={(d) => { const e = d as Ending; e.won = won; e.both = both; e.start(); }} />
      </div>
      <div className="f-foot">
        {asked && <p className="u-pop u-live">{wt("play.join")}</p>}
        {s.phase === "paired" && (
          <button type="button" className="st-paper st-end-share" data-paper disabled={shared || sharing} onClick={() => void shareToChat()}>
            {shared ? (ar ? "تم الإرسال ✓" : "Shared ✓") : (ar ? "أرسل للشات 💬" : "Share to chat 💬")}
          </button>
        )}
        <button type="button" data-paper className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} onClick={onAgain}>{w("play.again")}</button>
        <button type="button" data-paper className="u-round" aria-label={w("play.board")} onClick={onBoard}><GameArt kind={g.kind} size={40} /></button>
      </div>
    </div>
  );
}
