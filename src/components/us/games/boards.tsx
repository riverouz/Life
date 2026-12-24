"use client";
import { draft, setDraft, useDraft } from "@/lib/drafts";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BOX, FLAT, LINES, playDots } from "@/lib/duo/games/dots";
import { COLS, dropRow, playFour, ROWS } from "@/lib/duo/games/four";
import { playPairs } from "@/lib/duo/games/pairs";
import { playTug, rope, TUG_MAX, TUG_SECONDS, TUG_WINS } from "@/lib/duo/games/tug";
import { userOf, type MoveRow, type Setup, type Side } from "@/lib/duo/games/types";
import { COLORS, DRAW_ROUNDS, playDraw, playMeld, wordChoices, type Stroke } from "@/lib/duo/games/words";
import { rpc } from "@/lib/duo/client";
import { onLive, refresh, sendLive } from "@/lib/duo/store";
import type { Game, Role } from "@/lib/duo/types";
import { vibrate } from "../../ui";
import { Icon } from "../../Icon";
import { Bean, Duo, type BeanProps, type Face } from "../Bean";
import { Peek } from "./Table";
import type { Us } from "../useUs";

export type BoardProps = { us: Us; g: Game; setup: Setup; moves: MoveRow[]; myTurn: boolean; play: (move: Record<string, unknown>, quiet?: boolean) => void;
  /** Where a board that needs a button puts it: beside me, under the thumb. */
  slot?: HTMLElement | null;
  over: boolean;
  /** How each of them feels about the game right now. */
  bean: (mine: boolean) => Pick<BeanProps, "face" | "act"> };
const FILL: Record<Role, string> = { bride: "#ffc531", groom: "#3f7bf6" };
export const roleOf = (us: Us, setup: Setup, side: Side): Role => us.s.members.find((m) => m.user_id === userOf(setup, side))?.role ?? "groom";

/** A small round face, the piece both board games are played with. */
function Piece({ x, y, r, role, mood = "calm" }: { x: number; y: number; r: number; role: Role; mood?: "calm" | "win" }) {
  const k = r / 20;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <circle r={20} fill={FILL[role]} />
      {mood === "win" ? <path d="M-11-3q4-5 8 0M3-3q4-5 8 0" stroke="#1b2445" strokeWidth={2.8} fill="none" strokeLinecap="round" /> : <><circle cx={-7} cy={-3} r={3} fill="#1b2445" /><circle cx={7} cy={-3} r={3} fill="#1b2445" /></>}
      <path d={mood === "win" ? "M-7 4h14q-1 9-7 9t-7-9Z" : "M-5 5q5 5 10 0"} stroke="#1b2445" strokeWidth={2.6} fill={mood === "win" ? "#1b2445" : "none"} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

export function FourBoard({ us, setup, moves, myTurn, play, slot }: BoardProps) {
  const v = playFour(setup, moves);
  const [aim, setAim] = useState<number | null>(null);
  const can = aim !== null && myTurn && dropRow(v.cells, aim) >= 0;
  const S = 50;
  return (
    <>
      <svg viewBox="-12 -56 374 368" className="g-four" role="group" aria-label={us.w("game.four")} direction="ltr">
        {can && <g className="u-aim u-live" style={{ transform: `translateX(${S * (aim + 0.5)}px)` }}><g className="u-bob u-live"><Piece x={0} y={-28} r={21} role={us.myRole} /></g></g>}
        <rect x={-10} y={-8} width={370} height={316} rx={34} fill="var(--u-paper)" />
        {v.cells.map((c, i) => {
          const x = S * ((i % COLS) + 0.5);
          const y = S * (Math.floor(i / COLS) + 0.5);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={21} fill="var(--g-hole)" />
              {c !== null && <g className={`u-live ${i === v.last ? "u-disc-in" : v.line.includes(i) ? "u-disc-win" : ""}`} data-last={i === v.last ? "" : undefined} style={{ ["--fall" as string]: `${-y - 20}px` }}><Piece x={x} y={y} r={21} role={roleOf(us, setup, c)} mood={v.line.includes(i) ? "win" : "calm"} /></g>}
            </g>
          );
        })}
        {can && <circle cx={S * (aim + 0.5)} cy={S * (dropRow(v.cells, aim) + 0.5)} r={18} fill="none" stroke={FILL[us.myRole]} strokeWidth={5} strokeDasharray="7 6" />}
        {myTurn && [...Array(COLS)].map((_, c) => <rect key={c} x={S * c} y={-56} width={S} height={S * ROWS + 56} fill="transparent" role="button" tabIndex={0} aria-label={String(c + 1)} style={{ cursor: "pointer", outline: "none" }} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setAim(c); }} onClick={() => { if (aim === c && can) { play({ c }); return setAim(null); } vibrate("tick"); setAim(c); }} onKeyDown={(e) => { if (e.key === "Enter" && dropRow(v.cells, c) >= 0) { play({ c }); setAim(null); } }} />)}
      </svg>
      {slot && myTurn && createPortal(<button className={`u-btn ${us.myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={!can} onClick={() => { if (aim !== null) play({ c: aim }); setAim(null); }}>{us.w("play.drop")}</button>, slot)}
    </>
  );
}

export function DotsBoard({ us, setup, moves, myTurn, play }: BoardProps) {
  const v = playDots(setup, moves);
  const S = 64;
  const at = (l: number): [number, number, number, number] => {
    if (l < FLAT) return [(l % BOX) * S, Math.floor(l / BOX) * S, ((l % BOX) + 1) * S, Math.floor(l / BOX) * S];
    const u = l - FLAT;
    return [(u % (BOX + 1)) * S, Math.floor(u / (BOX + 1)) * S, (u % (BOX + 1)) * S, (Math.floor(u / (BOX + 1)) + 1) * S];
  };
  return (
    <div className="u-board">
      <svg viewBox="-20 -20 360 360" style={{ display: "block", width: "100%" }} role="group" aria-label={us.w("game.dots")} direction="ltr">
        {v.boxes.map((b, i) => b !== null && (
          <g key={i} className="u-pop u-live" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            <rect x={(i % BOX) * S + 5} y={Math.floor(i / BOX) * S + 5} width={S - 10} height={S - 10} rx={14} fill={FILL[roleOf(us, setup, b)]} />
            <Piece x={((i % BOX) + 0.5) * S} y={(Math.floor(i / BOX) + 0.5) * S} r={18} role={roleOf(us, setup, b)} />
          </g>
        ))}
        {[...Array(LINES)].map((_, l) => {
          const [x1, y1, x2, y2] = at(l);
          const own = v.lines[l];
          const flat = l < FLAT;
          return (
            <g key={l}>
              <line x1={x1 + (flat ? 11 : 0)} y1={y1 + (flat ? 0 : 11)} x2={x2 - (flat ? 11 : 0)} y2={y2 - (flat ? 0 : 11)} stroke={own === null ? "var(--g-hole)" : FILL[roleOf(us, setup, own)]} strokeWidth={own === null ? 7 : l === v.last ? 12 : 9} strokeLinecap="round" className={l === v.last ? "u-stroke u-live" : ""} data-last={l === v.last ? "" : undefined} />
              {own === null && myTurn && (
                <polygon points={flat ? `${x1},${y1} ${x1 + S / 2},${y1 - S / 2} ${x2},${y2} ${x1 + S / 2},${y1 + S / 2}` : `${x1},${y1} ${x1 + S / 2},${y1 + S / 2} ${x2},${y2} ${x1 - S / 2},${y1 + S / 2}`} fill="transparent" role="button" tabIndex={0} aria-label={String(l + 1)} style={{ cursor: "pointer" }} onClick={() => { vibrate("tick"); play({ l }); }} onKeyDown={(e) => e.key === "Enter" && play({ l })} />
              )}
            </g>
          );
        })}
        {[...Array((BOX + 1) ** 2)].map((_, i) => <circle key={i} cx={(i % (BOX + 1)) * S} cy={Math.floor(i / (BOX + 1)) * S} r={7.5} fill="var(--u-ink)" />)}
      </svg>
    </div>
  );
}

/** Ten little pictures for the cards, each a different shape and colour. */
const CARD_ART = [
  <path key="0" d="M24 42C10 31 5 25 5 17A10 10 0 0 1 24 12 10 10 0 0 1 43 17c0 8-5 14-19 25Z" fill="#ff5d4d" />,
  <g key="1"><circle cx={24} cy={30} r={12} fill="none" stroke="#f0a500" strokeWidth={5} /><path d="M16 6h16l-8 12Z" fill="#7cc3f7" /></g>,
  <g key="2"><path d="M8 40h32V28H8ZM13 28h22V17H13Z" fill="#ff8a6b" /><path d="M8 32q4 5 8 0t8 0 8 0 8 0" stroke="#fff" strokeWidth={3} fill="none" /><path d="M24 17V7" stroke="#1b2445" strokeWidth={3} /><circle cx={24} cy={6} r={3} fill="#ffc531" /></g>,
  <g key="3"><path d="M22 44q3-14 0-24" stroke="#c98b4b" strokeWidth={5} fill="none" /><path d="M22 20Q8 8 3 22q10-4 19-2Q24 2 40 8q-6 6-18 12 14-4 23 8-12-2-23-8Z" fill="#4fae6a" /></g>,
  <g key="4"><path d="M14 14h20q-7 14 0 26H14q7-12 0-26Z" fill="#e8752a" /><path d="M10 41h28" stroke="#1b2445" strokeWidth={4} strokeLinecap="round" /><path d="M20 9q-3-4 0-7M28 9q-3-4 0-7" stroke="#7cc3f7" strokeWidth={3} fill="none" strokeLinecap="round" /></g>,
  <path key="5" d="M31 4a20 20 0 1 0 13 28A17 17 0 0 1 31 4Z" fill="#7a6cf0" />,
  <g key="6"><circle cx={24} cy={27} r={16} fill="#d8402f" /><path d="M17 13 15 4l6 4 3-6 3 6 6-4-2 9Z" fill="#d8402f" /><circle cx={19} cy={27} r={2.6} fill="#ffdcd2" /><circle cx={27} cy={23} r={2.6} fill="#ffdcd2" /><circle cx={27} cy={32} r={2.6} fill="#ffdcd2" /></g>,
  <g key="7"><path d="M4 26q16-18 32 0-16 18-32 0Z" fill="#3f7bf6" /><path d="m34 26 11-10v20Z" fill="#3f7bf6" /><circle cx={13} cy={24} r={2.6} fill="#fff" /></g>,
  <g key="8"><circle cx={24} cy={24} r={9} fill="#ffc531" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M24 10V3" stroke="#ffc531" strokeWidth={5} strokeLinecap="round" transform={`rotate(${a} 24 24)`} />)}</g>,
  <g key="9"><path d="M24 24Q8 2 4 16t20 8Q40 2 44 16T24 24Q10 44 12 34t12-10q14 20 12 10T24 24" fill="#ff8ab0" /><path d="M24 13v24" stroke="#1b2445" strokeWidth={4} strokeLinecap="round" /></g>,
];

export function PairsBoard({ us, setup, moves, myTurn, play }: BoardProps) {
  const v = playPairs(setup, moves);
  const [pick, setPick] = useState<number | null>(null);
  const [showing, setShowing] = useState<{ a: number; b: number } | null>(null);
  const seen = useRef(v.last?.n ?? -1);
  // The last two cards stay face up for a moment on both phones, so each sees what the other found.
  useEffect(() => {
    if (!v.last || v.last.n <= seen.current) return;
    seen.current = v.last.n;
    const { a, b } = v.last;
    const on = setTimeout(() => setShowing({ a, b }), 0);
    const off = setTimeout(() => setShowing(null), 1500);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [v.last]);
  const tap = (i: number) => {
    if (!myTurn || showing || v.taken[i] !== null || i === pick) return;
    vibrate("tick");
    if (pick === null) return setPick(i);
    play({ a: pick, b: i });
    setPick(null);
  };
  return (
    <div className="u-board">
      <div className="u-cards">
        {v.deck.map((art, i) => {
          const own = v.taken[i];
          const up = own !== null || pick === i || showing?.a === i || showing?.b === i;
          return (
            <button key={i} className="u-card u-live" data-up={up} data-last={showing?.b === i ? "" : undefined} data-own={own !== null ? roleOf(us, setup, own) : undefined} aria-label={String(i + 1)} onClick={() => tap(i)}>
              <span className="u-flip u-live">
                <span><svg viewBox="0 0 48 48" width="46%" aria-hidden><path d="M24 40C11 30 7 25 7 18a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 7-4 12-17 22Z" fill="#fff" opacity={0.4} /></svg></span>
                <span>{up && <svg viewBox="0 0 48 48" width="68%" aria-hidden>{CARD_ART[art]}</svg>}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const Line = memo(function Line({ s }: { s: Stroke }) {
  if (s.p.length === 2) return <circle cx={s.p[0]} cy={s.p[1]} r={s.w / 2} fill={COLORS[s.c]} />;
  let d = `M${s.p[0]} ${s.p[1]}`;
  for (let k = 2; k < s.p.length; k += 2) d += `L${s.p[k]} ${s.p[k + 1]}`;
  return <path d={d} stroke={COLORS[s.c]} strokeWidth={s.w} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
});
/** Every line keeps itself: a long drawing costs no more per move of the finger than its last line. */
export function Strokes({ list }: { list: Stroke[] }) {
  return <>{list.map((s, i) => <Line key={i} s={s} />)}</>;
}

/** A drawing that wasn't sent yet. */
function keptInk(key: string): Stroke[] {
  try {
    const list = JSON.parse(draft(key) || "[]") as Stroke[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function DrawBoard({ us, g, setup, moves, myTurn, play, over, bean }: BoardProps) {
  const { s, w, wt, lang, tryIt, myRole, theirRole } = us;
  const v = playDraw(setup, moves);
  const mine = userOf(setup, v.drawer) === s.me;
  const read = (body: string | undefined) => body?.split("|")[lang === "ar" ? 1 : 0] ?? body; // sealed in both languages, shown in yours
  const word = read(s.seals.find((x) => x.game_id === g.id && x.round === v.round && x.user_id === s.me)?.body);
  const [ink, setInk] = useState<{ round: number; list: Stroke[] }>(() => ({ round: v.round, list: keptInk(`ink-${g.id}-${v.round}`) }));
  const [live, setLive] = useState<{ round: number; list: Stroke[] }>({ round: -1, list: [] });
  const [color, setColor] = useState(0);
  const [guess, setGuess] = useDraft(`guess-${g.id}-${v.round}`);
  const box = useRef<SVGSVGElement>(null);
  const now = useRef<Stroke | null>(null);
  const list = ink.round === v.round ? ink.list : [];
  useEffect(() => onLive("ink", (p) => setLive({ round: Number(p.round), list: (p.list as Stroke[]) ?? [] })), []);
  const last = v.results[v.results.length - 1];
  const lastWord = read(s.seals.find((x) => x.game_id === g.id && x.round === v.round - 1)?.body);

  const put = (next: Stroke[], tell = true) => {
    setInk({ round: v.round, list: next });
    if (tell) setDraft(`ink-${g.id}-${v.round}`, next.length ? JSON.stringify(next) : "");
    if (tell && s.here.place === "draw") sendLive("ink", { round: v.round, list: next });
  };
  const point = (e: React.PointerEvent): [number, number] => {
    const r = box.current!.getBoundingClientRect();
    const c = (n: number) => Math.max(0, Math.min(1000, Math.round(n)));
    return [c(((e.clientX - r.left) / r.width) * 1000), c(((e.clientY - r.top) / r.height) * 1000)];
  };
  const size = JSON.stringify(list).length;
  const said = v.guesses[v.guesses.length - 1];

  const dots = <span className="g-dots" aria-label={w("draw.of", { n: Math.min(v.round + 1, DRAW_ROUNDS), of: DRAW_ROUNDS })}>{[...Array(DRAW_ROUNDS)].map((_, i) => <i key={i} data-is={v.results[i] ? (v.results[i].ok ? "yes" : "no") : i === v.round ? "now" : undefined} />)}</span>;
  if (mine && !word && !over) {
    return (
      <div className="u-pad g-pick">
        <Peek role={myRole} bean={bean(true)} says={w("draw.pick")}>{dots}</Peek>
        {v.round > 0 && lastWord && <p style={{ textAlign: "center", fontWeight: 700 }}>{w("draw.was", { word: lastWord })}</p>}
        <div className="u-words">
          {wordChoices(setup, v.round).map((x) => <button key={x[0]} onClick={() => void tryIt(async () => { await rpc("seal", { p_game: g.id, p_round: v.round, p_body: x.join("|") }); refresh(["seals"], 0); })}>{x[lang === "ar" ? 1 : 0]}</button>)}
        </div>
      </div>
    );
  }
  const strokes = mine ? (v.sent ? v.strokes : list) : v.sent ? v.strokes : live.round === v.round ? live.list : [];
  return (
    <div className="u-draw">
      <Peek role={mine ? myRole : theirRole} bean={bean(mine)} says={over ? null : mine ? (v.sent ? wt("draw.guessing") : w("draw.your", { word: word ?? "" })) : v.sent ? w("draw.guess") : wt("draw.wait")}>{dots}</Peek>
      <svg ref={box} viewBox="0 0 1000 1000" className="u-canvas" role="img" aria-label={w("game.draw")}
        onPointerDown={(e) => {
          if (!mine || v.sent) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          now.current = { c: color, w: 22, p: point(e) };
          put([...list, now.current], false);
        }}
        onPointerMove={(e) => {
          const n = now.current;
          if (!n) return;
          const [x, y] = point(e);
          const k = n.p.length;
          if (Math.hypot(x - n.p[k - 2], y - n.p[k - 1]) < 9) return;
          now.current = { ...n, p: [...n.p, x, y] };
          put([...list.slice(0, -1), now.current], false);
        }}
        onPointerUp={() => { if (now.current) { now.current = null; put(list); } }}
        onPointerCancel={() => { if (now.current) { now.current = null; put(list); } }}
      ><Strokes list={strokes} /></svg>
      {mine && !v.sent && (
        <>
          <div className="u-ink">{COLORS.map((c, i) => <button key={c} aria-label={String(i + 1)} aria-pressed={color === i} style={{ background: c }} onClick={() => setColor(i)} />)}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="u-btn u-paperchip" style={{ flex: "none", width: 60, paddingInline: 0 }} aria-label={w("draw.undo")} disabled={!list.length} onClick={() => put(list.slice(0, -1))}><Icon name="undo" className="size-6" /></button>
            <button className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={!list.length || size > 55_000} onClick={() => { play({ round: v.round, strokes: list }); setDraft(`ink-${g.id}-${v.round}`, ""); }}>{w("draw.send")}</button>
          </div>
        </>
      )}
      {!mine && v.sent && myTurn && (
        <form className="u-stack" style={{ gap: 10 }} onSubmit={(e) => {
          e.preventDefault();
          const text = guess.trim();
          if (!text) return;
          setGuess("");
          void tryIt(async () => { const ok = await rpc<boolean>("guess", { p_game: g.id, p_round: v.round, p_body: text }); vibrate(ok ? "done" : "warn"); refresh(["moves", "games", "seals"], 0); });
        }}>
          {said && <p key={v.guesses.length} className="u-pop" style={{ textAlign: "center", fontWeight: 700, color: "var(--u-coral)" }}>{w("draw.no", { word: said.text })}</p>}
          <div style={{ display: "flex", gap: 8 }}>
            <input className="u-field" style={{ background: "var(--u-paper)" }} maxLength={40} autoComplete="off" value={guess} placeholder={w("draw.guess")} aria-label={w("draw.guess")} onChange={(e) => setGuess(e.target.value)} />
            <button className="u-round u-btn-sun" style={{ width: 56, height: 56, background: "var(--u-sun)", color: "#1b2445" }} aria-label={w("send")}><Icon name="send" className="size-6" /></button>
          </div>
          <button type="button" className="u-quiet" style={{ justifySelf: "center", fontWeight: 700, minHeight: 44, padding: "0 20px" }} onClick={() => void tryIt(async () => { await rpc("guess", { p_game: g.id, p_round: v.round, p_give_up: true }); refresh(["moves", "games", "seals"], 0); })}>{w("draw.up")}</button>
        </form>
      )}
      {!mine && !v.sent && last && lastWord && <p style={{ textAlign: "center", fontWeight: 700 }}>{w("draw.was", { word: lastWord })}</p>}
    </div>
  );
}

export function MeldBoard({ us, g, setup, moves, bean }: BoardProps) {
  const { s, w, tryIt, myRole, theirRole } = us;
  const v = playMeld(setup, moves);
  const [text, setText] = useDraft(`meld-${g.id}-${v.round}`);
  const word = (round: number, me: boolean) => s.seals.find((x) => x.game_id === g.id && x.round === round && (x.user_id === s.me) === me)?.body;
  const inNow = word(v.round, true);
  const rounds = [...Array(v.round + (v.done ? 1 : 0))].map((_, i) => i).reverse();
  // What stands in the big bubbles: the last pair, or while mine waits for theirs, just mine.
  const shown = inNow && !v.done ? null : rounds[0];
  const big = (me: boolean) => {
    const said = shown === null ? (me ? inNow : undefined) : shown === undefined ? undefined : word(shown, me);
    return <p className="g-word" data-role={me ? myRole : theirRole} data-long={(said?.length ?? 0) > 6} dir="auto">{said ?? "؟"}</p>;
  };
  return (
    <div className="g-meld">
      <h2 className="u-h u-pad" style={{ textAlign: "center" }}>{v.done ? w("meld.won", { n: v.round + 1 }) : inNow ? w("meld.in") : v.round ? w("meld.next") : w("meld.rule")}</h2>
      {rounds.length > 1 && (
        <div className="g-past">{rounds.slice(1, 4).map((r) => <span key={r}><bdi data-role={theirRole}>{word(r, false)}</bdi><bdi data-role={myRole}>{word(r, true)}</bdi></span>)}</div>
      )}
      <div className="g-talk">
        {big(false)}{big(true)}
        <Bean role={theirRole} {...bean(false)} look={3} touch /><Bean role={myRole} {...bean(true)} look={-3} touch />
      </div>
      {!v.done && !inNow && (
        <form className="g-ground" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) void tryIt(async () => { await rpc("seal", { p_game: g.id, p_round: v.round, p_body: t }); setText(""); vibrate("tap"); refresh(["seals", "moves", "games", "posts"], 0); }); }}>
          <input className="u-field" maxLength={40} autoComplete="off" value={text} placeholder={w("meld.write")} aria-label={w("meld.write")} onChange={(e) => setText(e.target.value)} />
          <button className={`u-round ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={!text.trim()} aria-label={w("send")}><Icon name="send" className="size-6" /></button>
        </form>
      )}
      {(v.done || inNow) && <div className="g-ground" />}
    </div>
  );
}

// Cropped to the pair, so they stand as large as the phone is wide.
const RING = [30, 34, 330, 176] as const;
const PULLING = { mid: 195, ground: 202, apart: 63, rope: { at: 83, slide: 34, flag: 34, lean: 12, reach: 38 } };
export function TugBoard({ us, setup, moves, play }: BoardProps) {
  const { s, w, wt, myRole, theirRole, dir } = us;
  const v = playTug(setup, moves);
  const me: Side = setup.first === s.me ? 0 : 1;
  const [phase, setPhase] = useState<"idle" | 3 | 2 | 1 | "run">("idle");
  const [taps, setTaps] = useState(0);
  const [theirs, setTheirs] = useState(0);
  const count = useRef(0);
  const [left, setLeft] = useState(TUG_SECONDS);
  const here = s.here.place === "tug";
  const mineIn = v.taps[me] !== null;
  const running = useRef(false);
  const round = v.round;

  const start = useMemo(() => () => {
    if (running.current) return;
    running.current = true;
    count.current = 0;
    setTaps(0);
    setTheirs(0);
    setPhase(3);
    vibrate("tick");
    setTimeout(() => { setPhase(2); vibrate("tick"); }, 700);
    setTimeout(() => { setPhase(1); vibrate("tick"); }, 1400);
    setTimeout(() => { setPhase("run"); vibrate("done"); }, 2100);
  }, []);
  useEffect(() => onLive("tug-go", (p) => { if (p.round === round && !mineIn) start(); }), [round, mineIn, start]);
  useEffect(() => onLive("tug-n", (p) => p.round === round && setTheirs(Number(p.n) || 0)), [round]);
  useEffect(() => {
    if (phase !== "run") return;
    const t0 = performance.now();
    const id = setInterval(() => {
      const gone = (performance.now() - t0) / 1000;
      setLeft(Math.max(0, Math.ceil(TUG_SECONDS - gone)));
      sendLive("tug-n", { round, n: count.current });
      if (gone < TUG_SECONDS) return;
      clearInterval(id);
      running.current = false;
      setPhase("idle");
      setLeft(TUG_SECONDS);
      vibrate("confirm");
      play({ round, t: Math.min(count.current, TUG_MAX) });
    }, 125);
    return () => clearInterval(id);
    // The round being played is fixed once the clock starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const done = v.rounds[v.rounds.length - 1];
  const shown = phase === "run" ? rope(taps, here ? theirs : 0) * (here ? 1 : 0.8) : done && !mineIn ? rope(done.taps[me], done.taps[me === 0 ? 1 : 0]) : 0;
  const rtl = dir === "rtl";
  const face = (mine: boolean): Face => (phase === "run" ? "grit" : v.over ? ((v.winner === me) === mine ? "laugh" : "cry") : done?.winner == null ? "calm" : (done.winner === me) === mine ? "laugh" : "sad");
  return (
    <>
      <div className="g-tug">
        <div className="g-sky">
          <div className="g-wins" dir={dir}>
            {([theirRole, myRole] as const).map((r) => {
              const mine = r === myRole, side: Side = mine ? me : me === 0 ? 1 : 0;
              return (
                <span key={r} data-role={r}>
                  {phase === "run" ? <b className="u-big u-num">{mine ? taps : here ? theirs : ""}</b> : <b className="u-big u-num">{done && !mineIn ? done.taps[side] : mine && mineIn ? v.taps[me] : ""}</b>}
                  <i aria-label={String(v.wins[side])}>{[...Array(TUG_WINS)].map((_, k) => <s key={k} data-won={k < v.wins[side]} />)}</i>
                </span>
              );
            })}
          </div>
          <Duo box={RING} at={PULLING} left={rtl ? myRole : theirRole} right={rtl ? theirRole : myRole} faces={rtl ? [face(true), face(false)] : [face(false), face(true)]} pull={rtl ? -shown : shown} run={phase === "run"} moments={false} />
        </div>
        <div className="g-turf">
          {v.over ? null : phase === "run" ? (
            <button className="u-tap u-live" data-role={myRole} onPointerDown={() => { count.current++; setTaps(count.current); if (count.current % 4 === 0) vibrate("tick"); }}>
              <span><b className="u-big u-num">{left}</b><span>{w("tug.tap")}</span></span>
            </button>
          ) : phase !== "idle" ? (
            <div className="u-tap" data-role={myRole} data-wait="true"><b key={phase} className="u-big u-pop">{phase}</b></div>
          ) : mineIn ? (
            <p className="u-h" style={{ margin: "auto", padding: "0 1.5rem", textAlign: "center" }}>{here ? wt("play.theirs") : w("tug.in", { n: v.taps[me] ?? 0 })}</p>
          ) : (
            <button className="u-tap" data-role={myRole} onClick={() => { sendLive("tug-go", { round }); start(); }}>
              <span><b className="u-big">{w("tug.go")}</b><span>{here ? w("tug.both") : round ? w("tug.round", { n: round + 1 }) : w("tug.rule")}</span></span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
export { Bean };
