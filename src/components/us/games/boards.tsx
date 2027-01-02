"use client";
import { useDraft } from "@/lib/drafts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BOX, FLAT, LINES, lineOn, linesOf, playDots, type Size } from "@/lib/duo/games/dots";
import { COLS, dropRow, playFour, ROWS } from "@/lib/duo/games/four";
import { playPairs } from "@/lib/duo/games/pairs";
import { picturesOf } from "@/lib/duo/games/pictures";
import { themeOf } from "@/lib/duo/games/themes";
import { heavesOf, heaving, playTug, rope, TUG_MAX, TUG_SECONDS, TUG_WINS } from "@/lib/duo/games/tug";
import { userOf, type MoveRow, type Setup, type Side } from "@/lib/duo/games/types";
import { bare, playMeld } from "@/lib/duo/games/words";
import { rpc } from "@/lib/duo/client";
import { onLive, refresh, sendLive } from "@/lib/duo/store";
import type { Game, Role } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { vibrate } from "../../ui";
import { Icon } from "../../Icon";
import { Bean, Duo, type BeanProps, type Face } from "../Bean";
import type { Us } from "../useUs";
import { CARD_ART } from "./cards";
import { useTheir } from "./their";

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

export function FourBoard({ us, g, setup, moves, myTurn, play, slot, over }: BoardProps) {
  const v = playFour(setup, moves);
  const [aim, put] = useState<number | null>(null);
  // They see where I am thinking of, and I see where they are.
  const [theirs, tell] = useTheir("aim", g.id, moves.length);
  const setAim = (c: number | null) => { put(c); if (c !== null) tell(String(c)); };
  const watchNum = theirs !== null ? Number(theirs) : -1;
  const watch = !myTurn && !over && Number.isInteger(watchNum) && watchNum >= 0 && watchNum < COLS ? watchNum : null;
  // A finger may also slide along the board: the piece goes with it.
  const from = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const slide = (e: React.PointerEvent<SVGSVGElement>) => {
    const f = from.current;
    if (!f || !myTurn) return;
    if (!f.on && Math.abs(e.clientX - f.x) < 12) return;
    f.on = true;
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width) return;
    const c = Math.max(0, Math.min(COLS - 1, Math.floor((((e.clientX - r.left) / r.width) * 374 - 12) / S)));
    if (c !== aim) { vibrate("tick"); setAim(c); }
  };
  const S = 50;
  const [popMode, setPopMode] = useState(false);
  const can = aim !== null && myTurn && dropRow(v.cells, aim) >= 0;
  const mySide: Side = setup.first === us.s.me ? 0 : 1;
  const canPop = v.popOut && myTurn && aim !== null && v.cells[(ROWS - 1) * COLS + aim] === mySide;
  return (
    <>
      {!moves.length && myTurn && (
        <div className="st-seg" role="group" aria-label={us.lang === "ar" ? "نمط اللعبة" : "Board mode"} style={{ margin: "0 auto 8px" }}>
          <button data-paper type="button" aria-pressed={!popMode} onClick={() => { vibrate("tick"); setPopMode(false); }}>{us.lang === "ar" ? "عادي" : "Classic"}</button>
          <button data-paper type="button" aria-pressed={popMode} onClick={() => { vibrate("tick"); setPopMode(true); }}>{us.lang === "ar" ? "سحب من جوه" : "Pop-Out"}</button>
        </div>
      )}
      <svg viewBox="-12 -56 374 368" className="g-four" role="group" aria-label={us.w("game.four")} direction="ltr"
        onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY, on: false }; }} onPointerMove={slide} onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}>
        {watch !== null && <g className="u-aim u-live" style={{ transform: `translateX(${S * (watch + 0.5)}px)` }}><g className="u-bob u-live"><Piece x={0} y={-28} r={21} role={us.theirRole} /></g></g>}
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
        {myTurn && [...Array(COLS)].map((_, c) => (
          <rect
            key={c}
            x={S * c}
            y={-56}
            width={S}
            height={S * ROWS + 56}
            fill="transparent"
            role="button"
            tabIndex={0}
            data-col={c}
            aria-label={us.lang === "ar" ? `عمود ${c + 1}` : `Column ${c + 1}`}
            style={{ cursor: "pointer", outline: "none" }}
            onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setAim(c); }}
            onClick={() => { if (aim === c && can) { play({ c, ...(popMode && !moves.length ? { pop: 1 } : {}) }); return setAim(null); } vibrate("tick"); setAim(c); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                const next = (c + (e.key === "ArrowRight" ? 1 : -1) + COLS) % COLS;
                vibrate("tick");
                setAim(next);
                e.currentTarget.ownerSVGElement?.querySelector<SVGRectElement>(`[data-col="${next}"]`)?.focus();
              } else if ((e.key === "Enter" || e.key === " ") && dropRow(v.cells, c) >= 0) {
                e.preventDefault();
                play({ c, ...(popMode && !moves.length ? { pop: 1 } : {}) });
                setAim(null);
              }
            }}
          />
        ))}
      </svg>
      {slot && myTurn && createPortal(
        <div style={{ display: "flex", gap: 8, width: "100%" }}>
          <button type="button" data-paper className={`u-btn u-grow ${us.myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={!can} onClick={() => { if (aim !== null) play({ c: aim, ...(popMode && !moves.length ? { pop: 1 } : {}) }); setAim(null); }}>{us.w("play.drop")}</button>
          {canPop && <button type="button" data-paper className="u-btn u-btn-soft" onClick={() => { if (aim !== null) play({ popCol: aim }); setAim(null); }}>{us.lang === "ar" ? "اسحب" : "Pop"}</button>}
        </div>, slot)}
    </>
  );
}

/** How long a line can still be taken back. */
const HOLD = 1800;
export function DotsBoard({ us, g, setup, moves, myTurn, play, slot, over }: BoardProps) {
  const v = playDots(setup, moves);
  // Whoever starts picks the board, and it stays picked for the next time.
  const [liked, like] = useDraft("dots-size"), fresh = !moves.length && myTurn, size: Size = fresh && liked === "3" ? 3 : fresh && liked === "4" ? 4 : v.size;
  const [held, setHeld] = useState<number | null>(null);
  const [aim, tell] = useTheir("aim", g.id, moves.length);
  const aimNum = aim !== null ? Number(aim) : -1;
  const theirs = !myTurn && !over && Number.isInteger(aimNum) && aimNum >= 0 && aimNum < LINES && v.lines[aimNum] === null ? aimNum : null;
  const waits = useRef<{ l: number; move: Record<string, unknown>; id: ReturnType<typeof setTimeout> } | null>(null), go = useRef(play);
  useEffect(() => { go.current = play; });
  const drop = useCallback(() => { const w = waits.current; if (w) clearTimeout(w.id); waits.current = null; setHeld(null); return w; }, []);
  const settle = useCallback(() => { const w = drop(); if (w) go.current(w.move); }, [drop]);
  useEffect(() => {
    const away = () => { if (document.visibilityState === "hidden") settle(); };
    document.addEventListener("visibilitychange", away);
    return () => { document.removeEventListener("visibilitychange", away); settle(); };
  }, [settle]);
  const put = (l: number) => {
    vibrate("tick");
    if (waits.current?.l === l) return settle();
    drop();
    const closes = [...Array(BOX * BOX)].some((_, b) => { const four = linesOf(b); return four.includes(l) && four.every((x) => x === l || v.lines[x] !== null); });
    if (closes) return play({ l });
    waits.current = { l, move: { l, ...(fresh && size === 4 && { q: 1 }), ...(fresh && size === 3 && { q: 2 }) }, id: setTimeout(settle, HOLD) };
    setHeld(l);
    tell(String(l));
  };
  const S = 320 / size;
  const at = (l: number): [number, number, number, number] => {
    if (l < FLAT) return [(l % BOX) * S, Math.floor(l / BOX) * S, ((l % BOX) + 1) * S, Math.floor(l / BOX) * S];
    const u = l - FLAT;
    return [(u % (BOX + 1)) * S, Math.floor(u / (BOX + 1)) * S, (u % (BOX + 1)) * S, (Math.floor(u / (BOX + 1)) + 1) * S];
  };
  return (
    <div className="u-board x-dots">
      <svg viewBox="-20 -20 360 360" style={{ display: "block", width: "100%" }} role="group" aria-label={us.w("game.dots")} direction="ltr">
        {v.boxes.map((b, i) => b !== null && (
          <g key={i} className="u-pop u-live" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            <rect x={(i % BOX) * S + 5} y={Math.floor(i / BOX) * S + 5} width={S - 10} height={S - 10} rx={14} fill={FILL[roleOf(us, setup, b)]} />
            <Piece x={((i % BOX) + 0.5) * S} y={(Math.floor(i / BOX) + 0.5) * S} r={size === 3 ? 26 : size === 4 ? 22 : 18} role={roleOf(us, setup, b)} />
          </g>
        ))}
        {[...Array(LINES)].map((_, l) => {
          if (!lineOn(l, size)) return null;
          const [x1, y1, x2, y2] = at(l);
          const own = v.lines[l], soon = l === held ? us.myRole : l === theirs ? us.theirRole : null;
          const flat = l < FLAT;
          return (
            <g key={l}>
              <line x1={x1 + (flat ? 11 : 0)} y1={y1 + (flat ? 0 : 11)} x2={x2 - (flat ? 11 : 0)} y2={y2 - (flat ? 0 : 11)} stroke={own !== null ? FILL[roleOf(us, setup, own)] : soon ? FILL[soon] : "var(--g-hole)"} strokeDasharray={own === null && soon ? "7 11" : undefined} strokeWidth={own === null ? (soon ? 9 : 7) : l === v.last ? 12 : 9} strokeLinecap="round" className={l === v.last ? "u-stroke u-live" : ""} data-last={l === v.last ? "" : undefined} />
              {own === null && myTurn && (
                <polygon points={flat ? `${x1},${y1} ${x1 + S / 2},${y1 - S / 2} ${x2},${y2} ${x1 + S / 2},${y1 + S / 2}` : `${x1},${y1} ${x1 + S / 2},${y1 + S / 2} ${x2},${y2} ${x1 - S / 2},${y1 + S / 2}`} fill="transparent" role="button" tabIndex={0} aria-label={String(l + 1)} style={{ cursor: "pointer" }} onClick={() => put(l)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); put(l); } }} />
              )}
            </g>
          );
        })}
        {[...Array((size + 1) ** 2)].map((_, i) => <circle key={i} cx={(i % (size + 1)) * S} cy={Math.floor(i / (size + 1)) * S} r={7.5} fill="var(--u-ink)" />)}
      </svg>
      {slot && fresh && held === null && createPortal(<div className="x-size" role="group" dir="ltr">{([3, 4, 5] as const).map((n) => <button type="button" data-paper key={n} aria-pressed={size === n} onClick={() => { vibrate("tick"); like(String(n)); }}>{n}×{n}</button>)}</div>, slot)}
      {slot && held !== null && createPortal(<button type="button" data-paper className="u-round x-undo u-pop u-live" aria-label={us.w("draw.undo")} onClick={() => { vibrate("tick"); tell(null); drop(); }}><Icon name="undo" className="size-7" /></button>, slot)}
    </div>
  );
}

export function PairsBoard({ us, g, setup, moves, myTurn, play, over }: BoardProps) {
  const v = playPairs(setup, moves), pictures = picturesOf(setup, g.created_at);
  // The first card stays turned, also for someone who looks at it, leaves and comes back.
  const [kept, keep] = useDraft(`pick-${g.id}-${moves.length}`);
  const parsedPick = kept === "" ? -1 : Number(kept);
  const pick = Number.isInteger(parsedPick) && parsedPick >= 0 && parsedPick < v.deck.length && v.taken[parsedPick] === null ? parsedPick : null;
  const setPick = (i: number | null) => keep(i === null ? "" : String(i));
  // Their first card turns over here the moment they turn it.
  const [aim, tell] = useTheir("aim", g.id, moves.length);
  const aimPick = aim !== null ? Number(aim) : -1;
  const theirs = !myTurn && !over && Number.isInteger(aimPick) && aimPick >= 0 && aimPick < v.deck.length ? aimPick : null;
  const [showing, setShowing] = useState<{ a: number; b: number } | null>(null);
  const seen = useRef(v.last?.n ?? -1);
  // The last two cards stay face up for a moment on both phones, so each sees what the other found. The move is told
  // apart by its number: the same move arrives twice, once straight from their phone and once from the server.
  const { n: lastN = -1, a: lastA = 0, b: lastB = 0 } = v.last ?? {};
  useEffect(() => {
    if (lastN <= seen.current) return;
    seen.current = lastN;
    setShowing({ a: lastA, b: lastB });
    vibrate("tick");
  }, [lastN, lastA, lastB]);
  useEffect(() => {
    if (!showing) return;
    const off = setTimeout(() => setShowing(null), 1500);
    return () => clearTimeout(off);
  }, [showing]);
  const tap = (i: number) => {
    if (!myTurn || showing || v.taken[i] !== null || i === pick) return;
    vibrate("tick");
    if (pick === null) { tell(String(i)); return setPick(i); }
    play({ a: pick, b: i });
    setPick(null);
  };
  const mySide: Side = setup.first === us.s.me ? 0 : 1;
  const myPairs = Math.floor(v.taken.filter((x) => x === mySide).length / 2);
  const theirPairs = Math.floor(v.taken.filter((x) => x !== null && x !== mySide).length / 2);
  const leftPairs = Math.floor(v.taken.filter((x) => x === null).length / 2);
  return (
    <div className="u-board">
      <div className="st-paper st-pairs-bar" data-paper aria-live="polite">
        <span data-role={us.theirRole}><b className="u-num">{theirPairs}</b><small>{us.name}</small></span>
        <span className="st-micro u-num">{leftPairs} {us.lang === "ar" ? "متبقية" : "left"}</span>
        <span data-role={us.myRole}><b className="u-num">{myPairs}</b><small>{us.w("you")}</small></span>
      </div>
      <div className="u-cards">
        {v.deck.map((art, i) => {
          const own = v.taken[i];
          const up = own !== null || pick === i || theirs === i || showing?.a === i || showing?.b === i;
          return (
            <button type="button" data-paper key={i} className="u-card u-live" data-up={up} data-last={showing?.b === i ? "" : undefined} data-own={own !== null ? roleOf(us, setup, own) : undefined} aria-pressed={pick === i || undefined} aria-label={own !== null ? `${i + 1} ✓` : String(i + 1)} onClick={() => tap(i)}>
              <span className="u-flip u-live">
                <span><svg viewBox="0 0 48 48" width="46%" aria-hidden><path d="M24 40C11 30 7 25 7 18a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 7-4 12-17 22Z" fill="#fff" opacity={0.4} /></svg></span>
                <span>{up && <svg viewBox="0 0 48 48" width="68%" aria-hidden>{CARD_ART[pictures[art]]}</svg>}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MeldBoard({ us, g, setup, moves, bean }: BoardProps) {
  const { s, w, wt, lang, tryIt, myRole, theirRole } = us;
  const v = playMeld(setup, moves);
  // That theirs is in, said by their phone: the word itself stays shut on the server.
  const [ready, tell] = useTheir("in", g.id, v.round);
  const [text, setText] = useDraft(`meld-${g.id}-${v.round}`);
  const [sending, setSending] = useState(false);
  useEffect(() => { setSending(false); }, [v.round]);
  const word = (round: number, me: boolean) => s.seals.find((x) => x.game_id === g.id && x.round === round && (x.user_id === s.me) === me)?.body;
  const inNow = word(v.round, true);
  // A word that was said is used up: landing on it again is no meeting.
  const used = s.seals.some((x) => x.game_id === g.id && x.round < v.round && !!text.trim() && bare(x.body) === bare(text));
  const rounds = [...Array(v.round + (v.done ? 1 : 0))].map((_, i) => i).reverse();
  // What stands in the big bubbles: the last pair, or while mine waits for theirs, just mine.
  const shown = inNow && !v.done ? null : rounds[0];
  const big = (me: boolean) => {
    const said = shown === null ? (me ? inNow : undefined) : shown === undefined ? undefined : word(shown, me);
    return <p className="g-word" data-role={me ? myRole : theirRole} data-long={(said?.length ?? 0) > 6} data-in={(!me && !said && !!ready) || undefined} dir="auto">{said ? <span key={said} className="u-pop u-live">{said}</span> : !me && ready ? <Icon key="in" name="check" className="x-in u-pop u-live" /> : lang === "ar" ? "؟" : "?"}</p>;
  };
  return (
    <div className="g-meld">
      <h2 className="u-h u-pad" style={{ textAlign: "center" }}>{v.done ? w("meld.won", { n: v.round + 1 }) : inNow ? w("meld.in") : ready ? wt("meld.theirs") : used ? w("meld.used") : v.round ? w("meld.next") : w("meld.about", { t: themeOf(setup)[lang === "ar" ? 1 : 0] })}</h2>
      {v.round > 0 && !v.done && (
        <span className="st-paper st-meld-pill" data-paper>
          {themeOf(setup)[lang === "ar" ? 1 : 0]} · {lang === "ar" ? `جولة ${v.round + 1}` : `Round ${v.round + 1}`}
        </span>
      )}
      {rounds.length > 1 && (
        <div className="g-past">{rounds.slice(1, 4).map((r) => <span key={r}><bdi data-role={theirRole}>{word(r, false)}</bdi><bdi data-role={myRole}>{word(r, true)}</bdi></span>)}</div>
      )}
      <div className="g-talk">
        {big(false)}{big(true)}
        <Bean role={theirRole} {...bean(false)} look={3} touch /><Bean role={myRole} {...bean(true)} look={-3} touch />
      </div>
      {!v.done && !inNow && (
        <form className="g-ground" onSubmit={(e) => {
          e.preventDefault();
          const t = text.trim();
          if (!t || used || sending) return;
          setSending(true);
          void tryIt(async () => {
            await rpc("seal_near", { p_game: g.id, p_round: v.round, p_body: t });
            tell("1");
            setText("");
            vibrate("tap");
            refresh(["seals", "moves", "games", "posts"], 0);
          }).finally(() => setSending(false));
        }}>
          <input
            className="u-field"
            maxLength={40}
            autoComplete="off"
            value={text}
            placeholder={w("meld.write")}
            aria-label={w("meld.write")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && text.length > 0) {
                e.preventDefault();
                e.stopPropagation();
                setText("");
              }
            }}
          />
          <button type="submit" data-paper className={`u-round ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={!text.trim() || used || sending} aria-label={w("send")}><Icon name="send" className="size-6" /></button>
        </form>
      )}
      {(v.done || inNow) && <div className="g-ground" />}
    </div>
  );
}

/** Every pair of words on the way, down to the one they met on. */
export function Road({ us, g, rounds }: { us: Us; g: Game; rounds: number }) {
  const { s, myRole, theirRole, lang } = us;
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const word = (round: number, me: boolean) => s.seals.find((x) => x.game_id === g.id && x.round === round && (x.user_id === s.me) === me)?.body;
  const from = Math.max(0, rounds - 5);
  const rows = [...Array(rounds - from)].map((_, i) => ({ r: from + i, theirs: word(from + i, false) ?? "", mine: word(from + i, true) ?? "" }));
  const sendRoad = async () => {
    if (sent || sending) return;
    const chain = rows.map((x) => `${x.theirs} / ${x.mine}`).join(" → ");
    if (!chain) return;
    setSending(true);
    try {
      const { post } = await import("@/lib/duo/store");
      await post({ kind: "text", body: `🔗 ${chain}` });
      setSent(true);
      vibrate("done");
      toast("💬", lang === "ar" ? "انرسلت للشات" : "Sent to chat");
    } catch {
      toast("⚠️", lang === "ar" ? "تعذر الإرسال" : "Could not send");
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="g-past x-road">
      {rows.map((x) => <span key={x.r} data-met={x.r === rounds - 1 || undefined}><bdi data-role={theirRole}>{x.theirs}</bdi><bdi data-role={myRole}>{x.mine}</bdi></span>)}
      {rows.length > 0 && s.phase === "paired" && (
        <button data-paper type="button" className="u-btn u-btn-soft" disabled={sent || sending} style={{ marginTop: "0.5rem", fontSize: "0.85rem", padding: "0.45rem 0.9rem" }} onClick={() => void sendRoad()}>
          {sent ? (lang === "ar" ? "انرسلت للمحادثة ✓" : "Sent to chat ✓") : sending ? (lang === "ar" ? "جاري الإرسال..." : "Sending...") : lang === "ar" ? "أرسل الطريق للمحادثة" : "Send road to chat"}
        </button>
      )}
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
  const count = useRef(0), extra = useRef(0), began = useRef(0);
  const [left, setLeft] = useState(TUG_SECONDS);
  const here = s.here.place === "tug";
  const mineIn = v.taps[me] !== null;
  const running = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const round = v.round, heaves = heavesOf(setup.seed, round);
  const [heave, setHeave] = useState(false);

  const clearCountdown = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => { clearCountdown(); running.current = false; }, []);

  const start = useMemo(() => () => {
    if (running.current) return;
    running.current = true;
    clearCountdown();
    count.current = extra.current = 0;
    setTaps(0);
    setTheirs(0);
    setHeave(false);
    setPhase(3);
    vibrate("tick");
    timers.current.push(
      setTimeout(() => { setPhase(2); vibrate("tick"); }, 700),
      setTimeout(() => { setPhase(1); vibrate("tick"); }, 1400),
      setTimeout(() => { setPhase("run"); vibrate("done"); }, 2100),
    );
  }, []);
  useEffect(() => onLive("tug-go", (p) => { if (p.round === round && !mineIn) start(); }), [round, mineIn, start]);
  useEffect(() => onLive("tug-n", (p) => p.round === round && setTheirs(Number(p.n) || 0)), [round]);
  useEffect(() => {
    if (phase !== "run") return;
    const t0 = (began.current = performance.now());
    let pulls = false;
    const id = setInterval(() => {
      const gone = (performance.now() - t0) / 1000;
      setLeft(Math.max(0, Math.ceil(TUG_SECONDS - gone)));
      const now = gone < TUG_SECONDS && heaving(heaves, gone);
      if (now !== pulls) { setHeave((pulls = now)); if (now) vibrate("confirm"); }
      sendLive("tug-n", { round, n: count.current + extra.current });
      if (gone < TUG_SECONDS) return;
      clearInterval(id);
      running.current = false;
      setHeave(false);
      setPhase("idle");
      setLeft(TUG_SECONDS);
      vibrate("confirm");
      play({ round, t: Math.min(count.current, TUG_MAX), x: extra.current });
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
            <button
              type="button"
              className="u-tap u-live"
              data-role={myRole}
              data-heave={heave || undefined}
              onPointerDown={(e) => { if (e.isPrimary === false) return; count.current++; if (heaving(heaves, (performance.now() - began.current) / 1000)) extra.current++; setTaps(count.current + extra.current); if (count.current % 4 === 0) vibrate("tick"); }}
              onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); count.current++; if (heaving(heaves, (performance.now() - began.current) / 1000)) extra.current++; setTaps(count.current + extra.current); if (count.current % 4 === 0) vibrate("tick"); } }}
            >
              <span><b className="u-big u-num">{left}</b><span>{w(heave ? "tug.heave" : "tug.tap")}</span></span>
            </button>
          ) : phase !== "idle" ? (
            <div className="u-tap" data-role={myRole} data-wait="true"><b key={phase} className="u-big u-pop">{phase}</b></div>
          ) : mineIn ? (
            <p className="u-h" style={{ margin: "auto", padding: "0 1.5rem", textAlign: "center" }}>{here ? wt("play.theirs") : w("tug.in", { n: v.taps[me] ?? 0 })}</p>
          ) : (
            <button type="button" data-paper className="u-tap" data-role={myRole} onClick={() => { sendLive("tug-go", { round }); start(); }}>
              <span><b className="u-big">{w("tug.go")}</b><span>{here ? w("tug.both") : round ? w("tug.round", { n: round + 1 }) : w("tug.rule")}</span></span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
export { Bean };
