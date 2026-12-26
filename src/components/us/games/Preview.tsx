import { BOX, FLAT, LINES, lineOn, playDots } from "@/lib/duo/games/dots";
import { COLS, playFour } from "@/lib/duo/games/four";
import { playPairs } from "@/lib/duo/games/pairs";
import { playTug, TUG_WINS } from "@/lib/duo/games/tug";
import type { Side } from "@/lib/duo/games/types";
import { playDraw, playMeld } from "@/lib/duo/games/words";
import type { Game, GameKind } from "@/lib/duo/types";
import type { Us } from "../useUs";
import { GameArt } from "./art";
import { roleOf } from "./boards";
import { Strokes } from "./Draw";
import { movesOf, setupOf } from "./view";

const FILL = { bride: "#ffc531", groom: "#3f7bf6" } as const;

/** The game as it stands right now, small: the same board, pieces and words, nothing to press. */
export function Preview({ us, kind, g }: { us: Us; kind: GameKind; g?: Game }) {
  const { s, lang } = us;
  const rest = <span className="y-pre"><GameArt kind={kind} size={132} /></span>;
  if (!g || kind === "know" || kind === "lines" || kind === "wave" || kind === "corpse" || kind === "wordlock" || kind === "hearts" || kind === "snap" || kind === "flip") return rest;
  const setup = setupOf(s, g), moves = movesOf(s, g);
  const fill = (x: Side) => FILL[roleOf(us, setup, x)];
  if (kind === "four") {
    const { cells } = playFour(setup, moves);
    // The empty rows on top are left out, so the pieces are as large as they can be.
    const first = Math.min(2, Math.max(0, Math.floor(cells.findIndex((c) => c !== null) / COLS) - 1));
    const from = cells.some((c) => c !== null) ? first * COLS : 2 * COLS;
    return <span className="y-pre y-four" dir="ltr">{cells.slice(from).map((c, i) => <i key={i} style={c === null ? undefined : { background: fill(c) }} />)}</span>;
  }
  if (kind === "dots") {
    const v = playDots(setup, moves), n = v.size, S = 200 / n;
    return (
      <span className="y-pre">
        <svg viewBox="-8 -8 216 216" aria-hidden direction="ltr">
          {v.boxes.map((b, i) => b !== null && <rect key={i} x={(i % BOX) * S + 4} y={Math.floor(i / BOX) * S + 4} width={S - 8} height={S - 8} rx={8} fill={fill(b)} />)}
          {[...Array(LINES)].map((_, l) => {
            if (!lineOn(l, n)) return null;
            const own = v.lines[l], flat = l < FLAT, u = l - FLAT;
            const [x, y] = flat ? [(l % BOX) * S, Math.floor(l / BOX) * S] : [(u % (BOX + 1)) * S, Math.floor(u / (BOX + 1)) * S];
            return <path key={l} d={`M${x + (flat ? 7 : 0)} ${y + (flat ? 0 : 7)}${flat ? `h${S - 14}` : `v${S - 14}`}`} stroke={own === null ? "var(--g-hole)" : fill(own)} strokeWidth={own === null ? 4 : 6} strokeLinecap="round" />;
          })}
          {[...Array((n + 1) ** 2)].map((_, i) => <circle key={i} cx={(i % (n + 1)) * S} cy={Math.floor(i / (n + 1)) * S} r={5} fill="var(--u-ink)" />)}
        </svg>
      </span>
    );
  }
  if (kind === "pairs") {
    const v = playPairs(setup, moves);
    return <span className="y-pre y-pairs">{v.taken.map((x, i) => <i key={i} style={x === null ? undefined : { background: fill(x) }} />)}</span>;
  }
  if (kind === "draw") {
    const v = playDraw(setup, moves);
    return v.sent ? <span className="y-pre y-draw"><svg viewBox="0 0 1000 1000" aria-hidden><Strokes list={v.strokes} /></svg></span> : rest;
  }
  if (kind === "meld") {
    const v = playMeld(setup, moves), round = v.round - 1;
    const word = (me: boolean) => s.seals.find((x) => x.game_id === g.id && x.round === round && (x.user_id === s.me) === me)?.body;
    return round < 0 ? rest : <span className="y-pre y-meld" lang={lang}><b data-role={us.theirRole} dir="auto">{word(false)}</b><b data-role={us.myRole} dir="auto">{word(true)}</b></span>;
  }
  const v = playTug(setup, moves), me: Side = setup.first === s.me ? 0 : 1;
  const won = (side: Side) => <span>{[...Array(TUG_WINS)].map((_, i) => <i key={i} style={i < v.wins[side] ? { background: fill(side) } : undefined} />)}</span>;
  return <span className="y-pre y-tug">{won(me === 0 ? 1 : 0)}<GameArt kind="tug" size={120} />{won(me)}</span>;
}
