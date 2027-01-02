"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { draft, setDraft, useDraft } from "@/lib/drafts";
import { rpc } from "@/lib/duo/client";
import { markOpen, sawOpen } from "@/lib/duo/lifted";
import { userOf, type MoveRow, type Setup } from "@/lib/duo/games/types";
import { blanksOf, COLORS, DRAW_ROUNDS, drawerOf, lettersFor, PENS, playDraw, type Blank, type Stroke } from "@/lib/duo/games/words";
import { onLive, refresh, sendLive } from "@/lib/duo/store";
import type { Game } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import type { Us } from "../useUs";
import type { BoardProps } from "./boards";
import { Peek } from "./Table";
import { useTheir } from "./their";

const pathOf = (p: number[]): string => {
  let d = `M${p[0]} ${p[1]}`;
  for (let k = 2; k < p.length; k += 2) d += `L${p[k]} ${p[k + 1]}`;
  return d;
};
const lengthOf = (p: number[]): number => {
  let n = 40;
  for (let k = 2; k < p.length; k += 2) n += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
  return n;
};
const Line = memo(function Line({ s, ms, after }: { s: Stroke; ms?: number; after?: number }) {
  const style = ms === undefined ? undefined : { animationDuration: `${ms}ms`, animationDelay: `${after}ms` };
  const strokeColor = COLORS[s.c] ?? "#ffffff";
  if (s.p.length === 2) return <circle className={style && "x-dot u-live"} style={style} cx={s.p[0]} cy={s.p[1]} r={s.w / 2} fill={strokeColor} />;
  return <path className={style && "x-line u-live"} style={style} pathLength={style && 1} d={pathOf(s.p)} stroke={strokeColor} strokeWidth={s.w} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
});
/**
 * A drawing. Every line keeps itself, so a long one costs no more per move of the finger than its last line.
 * With `draws` it draws itself, line after line, in at most that many milliseconds.
 */
export function Strokes({ list, draws }: { list: Stroke[]; draws?: number }) {
  if (!draws) return <>{list.map((s, i) => <Line key={i} s={s} />)}</>;
  const long = list.map((s) => lengthOf(s.p)), sum = (n: number) => long.slice(0, n).reduce((a, b) => a + b, 0), all = sum(long.length);
  const time = Math.min(draws, 350 + all * 0.45) / Math.max(1, all);
  return <>{list.map((s, i) => <Line key={i} s={s} ms={Math.round(long[i] * time)} after={Math.round(sum(i) * time)} />)}</>;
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
/** A word is sealed in both languages and shown in mine. */
const read = (us: Us, body: string | undefined) => body?.split("|")[us.lang === "ar" ? 1 : 0] ?? body;
const wordOf = (us: Us, g: Game, round: number) => read(us, us.s.seals.find((x) => x.game_id === g.id && x.round === round)?.body);

type Words = typeof import("@/lib/duo/games/drawWords");
let heaps: Words | null = null;
/** One quick word, one that takes some thought and one that makes a fool of me. Never one the two already drew. */
function Pick({ us, g, setup, round }: { us: Us; g: Game; setup: Setup; round: number }) {
  const { s, lang, tryIt } = us;
  const [words, setWords] = useState(heaps);
  useEffect(() => { if (!words) void tryIt(async () => setWords(heaps = await import("@/lib/duo/games/drawWords"))); }, [words, tryIt]);
  const picks = useMemo(() => words?.wordChoices(setup, round, new Set(s.seals.map((x) => x.body.split("|")[0]))) ?? [], [words, setup, round, s.seals]);
  const [busy, setBusy] = useState(false);
  const take = async (body: string) => { setBusy(true); await tryIt(async () => { await rpc("seal", { p_game: g.id, p_round: round, p_body: body }); vibrate("tap"); refresh(["seals"], 0); }); setBusy(false); };
  return <div className="u-words">{picks.map((x) => <button type="button" data-paper key={x[0]} disabled={busy} onClick={() => void take(words!.sealed(x))}>{x[lang === "ar" ? 1 : 0]}</button>)}</div>;
}
/** A place for every letter, and the first ones filled in for whoever is stuck. */
function Blanks({ of, wrong }: { of: Blank; wrong: number }) {
  const known = [...lettersFor(of, wrong)];
  return <span className="x-blanks" role="img" aria-label={`${of.long.join(" + ")} ${known.join(" ")}`}>{of.long.map((n, p) => <span key={p}>{[...Array(n)].map((_, i) => <i key={i}>{p === 0 && known[i] ? <b className="u-pop u-live">{known[i]}</b> : null}</i>)}</span>)}</span>;
}

export function DrawBoard({ us, g, setup, moves, myTurn, play, over, bean }: BoardProps) {
  const { s, w, wt, lang, tryIt, myRole, theirRole } = us;
  const v = playDraw(setup, moves);
  const mine = userOf(setup, v.drawer) === s.me;
  const body = s.seals.find((x) => x.game_id === g.id && x.round === v.round && x.user_id === s.me)?.body;
  const word = read(us, body);
  const [ink, setInk] = useState<{ round: number; list: Stroke[] }>(() => ({ round: v.round, list: keptInk(`ink-${g.id}-${v.round}`) }));
  const [live, setLive] = useState<{ round: number; list: Stroke[] }>({ round: -1, list: [] });
  const [color, setColor] = useState(0);
  const [pen, setPen] = useState(1);
  const [guess, setGuess] = useDraft(`guess-${g.id}-${v.round}`);
  const [sendingGuess, setSendingGuess] = useState(false);
  // What they are typing, letter by letter, for the one who drew.
  const [typed, tell] = useTheir("guess", g.id, v.round);
  const box = useRef<SVGSVGElement>(null);
  const now = useRef<Stroke | null>(null);
  const list = ink.round === v.round ? ink.list : [];
  // The lines as the finger knows them. A quick finger is ahead of the screen, and what it drew must not get lost.
  const lines = useRef<Stroke[]>(list);
  useEffect(() => { if (!now.current) lines.current = list; });
  const watched = live.round === v.round;
  useEffect(() => onLive("ink", (p) => setLive({ round: Number(p.round), list: (p.list as Stroke[]) ?? [] })), []);

  // A round that ended is shown once on each phone: the drawing, the word, and who got it.
  const past = v.results.length - 1, key = `draw-${g.id}-${past}`;
  const [shut, setShut] = useState(() => (past >= 0 && sawOpen(key) ? past : -1));
  const reveal = past >= 0 && !over && shut < past;
  const [turns, setTurns] = useState(0); // drawn again on request
  const [sureUp, setSureUp] = useState(false);
  useEffect(() => { setSureUp(false); setSendingGuess(false); }, [v.round]);
  useEffect(() => {
    if (!sureUp) return;
    const id = window.setTimeout(() => setSureUp(false), 3500);
    return () => window.clearTimeout(id);
  }, [sureUp]);

  const put = (next: Stroke[], done = true) => {
    lines.current = next;
    setInk({ round: v.round, list: next });
    if (done) setDraft(`ink-${g.id}-${v.round}`, next.length ? JSON.stringify(next) : "");
    if (done && s.here.place === "draw") sendLive("ink", { round: v.round, list: next });
  };
  const point = (e: React.PointerEvent): [number, number] => {
    const r = box.current!.getBoundingClientRect();
    if (!r.width || !r.height) return [500, 500];
    const c = (n: number) => Math.max(0, Math.min(1000, Math.round(n)));
    return [c(((e.clientX - r.left) / r.width) * 1000), c(((e.clientY - r.top) / r.height) * 1000)];
  };
  // At most: a number and its comma are five letters.
  const size = list.reduce((a, s) => a + 30 + s.p.length * 5, 0);
  const dots = <span className="g-dots" role="img" aria-label={w("draw.of", { n: Math.min(v.round + 1, DRAW_ROUNDS), of: DRAW_ROUNDS })}>{[...Array(DRAW_ROUNDS)].map((_, i) => <i key={i} data-is={v.results[i] ? (v.results[i].ok ? "yes" : "no") : i === v.round ? "now" : undefined} />)}</span>;

  if (reveal) return <Reveal us={us} g={g} setup={setup} moves={moves} round={past} onNext={() => { vibrate("tap"); markOpen(key); setShut(past); }} />;
  if (mine && !word && !over) {
    return (
      <div className="u-pad g-pick">
        <Peek role={myRole} bean={bean(true)} says={w("draw.pick")}>{dots}</Peek>
        <Pick us={us} g={g} setup={setup} round={v.round} />
      </div>
    );
  }
  const strokes = mine ? (v.sent ? v.strokes : list) : v.sent ? v.strokes : watched ? live.list : [];
  // It draws itself for whoever wasn't watching, and again for anyone who taps it.
  const draws = v.sent && !mine && !watched ? 2400 : turns ? 1800 : undefined;
  const lastSaid = v.guesses.length - 1;
  const blank = !mine && v.sent && v.blanks?.[lang === "ar" ? 1 : 0];
  const eraserColor = COLORS.length;
  const activeHex = COLORS[color] ?? "#ffffff";
  return (
    <div className="u-draw">
      <Peek role={mine && !v.sent ? myRole : theirRole} bean={bean(mine && !v.sent)} says={over ? null : mine ? (v.sent ? wt("draw.guessing") : w("draw.your", { word: word ?? "" })) : v.sent ? <>{w("draw.guess")}{blank && <Blanks of={blank} wrong={v.guesses.length} />}</> : wt("draw.wait")}>{dots}</Peek>
      <svg ref={box} viewBox="0 0 1000 1000" className="u-canvas" role="img" aria-label={w("game.draw")}
        onPointerDown={(e) => {
          if (!mine || v.sent) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          now.current = { c: color, w: PENS[pen], p: point(e) };
          put([...lines.current, now.current], false);
        }}
        onPointerMove={(e) => {
          const n = now.current;
          if (!n) return;
          const [x, y] = point(e);
          const k = n.p.length;
          if (Math.hypot(x - n.p[k - 2], y - n.p[k - 1]) < 9) return;
          now.current = { ...n, p: [...n.p, x, y] };
          put([...lines.current.slice(0, -1), now.current], false);
        }}
        onPointerUp={() => { if (now.current) { now.current = null; put(lines.current); } }}
        onPointerCancel={() => { if (now.current) { now.current = null; put(lines.current); } }}
        onClick={() => { if (v.sent) { vibrate("tick"); setTurns((n) => n + 1); } }}
      ><g key={`${v.round} ${v.sent} ${turns}`}><Strokes list={strokes} draws={draws} /></g></svg>
      {mine && !v.sent && (
        <>
          <div className="u-ink">
            {COLORS.map((c, i) => <button type="button" data-paper key={c} aria-label={String(i + 1)} aria-pressed={color === i} style={{ background: c }} onClick={() => { vibrate("tick"); setColor(i); }} />)}
            <button data-paper type="button" aria-label={lang === "ar" ? "ممحاة" : "Eraser"} aria-pressed={color === eraserColor} style={{ background: "#fff", border: "2px solid var(--u-ink)" }} onClick={() => { vibrate("tick"); setColor(eraserColor); }}>⌫</button>
          </div>
          <div className="x-tools">
            <span className="x-pens">{PENS.map((p, i) => <button type="button" data-paper key={p} aria-label={w("draw.pen", { n: i + 1 })} aria-pressed={pen === i} onClick={() => { vibrate("tick"); setPen(i); }}><i style={{ background: color === eraserColor ? "var(--u-ink)" : activeHex, opacity: color === eraserColor ? 0.35 : 1, width: 6 + p * 0.42, height: 6 + p * 0.42 }} /></button>)}</span>
            <button type="button" data-paper className="u-round" aria-label={w("draw.undo")} disabled={!list.length} onClick={() => { vibrate("tick"); put(list.slice(0, -1)); }}><Icon name="undo" className="size-6" /></button>
            <button type="button" data-paper className="u-round" aria-label={w("draw.clear")} disabled={list.length < 2} onClick={() => { vibrate("warn"); put([]); }}><Icon name="trash" className="size-6" /></button>
          </div>
          <button type="button" data-paper className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={!list.length || size > 55_000} onClick={() => { play({ round: v.round, strokes: list, ...(body && { b: blanksOf(body) }) }); setDraft(`ink-${g.id}-${v.round}`, ""); }}>{w("draw.send")}</button>
        </>
      )}
      {v.sent && !over && (v.guesses.length > 0 || !!typed) && (
        <div className="x-said" data-role={mine ? theirRole : myRole} aria-live="polite">
          {mine && typed && <span className="x-now u-pop u-live" dir="auto">{typed}<i>…</i></span>}
          {[...v.guesses].map((x, i) => ({ ...x, i })).reverse().slice(0, 5).map((x) => (
            <span key={x.i} className={x.i === lastSaid ? "u-pop u-live" : undefined} data-hint={x.hint} dir="auto"><s>{x.text}</s>{x.hint && <b>{x.hint === "hot" ? "🔥" : "❄️"}</b>}</span>
          ))}
        </div>
      )}
      {mine && v.sent && !over && lastSaid >= 0 && (
        <div className="x-hints">
          {(["hot", "cold"] as const).map((h) => <button type="button" data-paper key={h} aria-label={w(`draw.${h}.them`)} aria-pressed={v.guesses[lastSaid].hint === h} onClick={() => { if (v.guesses[lastSaid].hint !== h) play({ round: v.round, hint: h, of: lastSaid }, true); }}>{h === "hot" ? "🔥" : "❄️"}</button>)}
        </div>
      )}
      {!mine && v.sent && myTurn && (
        <form className="u-stack" style={{ gap: 10 }} onSubmit={(e) => {
          e.preventDefault();
          const text = guess.trim();
          if (!text || sendingGuess) return;
          setSendingGuess(true);
          setGuess("");
          tell(null);
          void tryIt(async () => { const ok = await rpc<boolean>("guess_near", { p_game: g.id, p_round: v.round, p_body: text }); vibrate(ok ? "done" : "warn"); refresh(["moves", "games", "seals"], 0); }).finally(() => setSendingGuess(false));
        }}>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className="u-field"
              style={{ background: "var(--u-paper)" }}
              maxLength={40}
              autoComplete="off"
              value={guess}
              placeholder={w("draw.guess")}
              aria-label={w("draw.guess")}
              onChange={(e) => { setGuess(e.target.value); tell(e.target.value.trim() || null); }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && guess.length > 0) {
                  e.preventDefault();
                  e.stopPropagation();
                  setGuess("");
                  tell(null);
                }
              }}
            />
            <button type="submit" data-paper className="u-round u-btn-sun" disabled={sendingGuess || !guess.trim()} style={{ width: 56, height: 56, background: "var(--u-sun)", color: "#1b2445" }} aria-label={w("send")}><Icon name="send" className="size-6" /></button>
          </div>
          <button
            data-paper
            type="button"
            className="u-quiet"
            style={{ justifySelf: "center", fontWeight: 700, minHeight: 44, padding: "0 20px", color: sureUp ? "var(--u-coral)" : undefined }}
            onClick={() => {
              if (!sureUp) {
                vibrate("tick");
                setSureUp(true);
                return;
              }
              setSureUp(false);
              void tryIt(async () => { await rpc("guess", { p_game: g.id, p_round: v.round, p_give_up: true }); refresh(["moves", "games", "seals"], 0); });
            }}
          >
            {sureUp ? (lang === "ar" ? "اضغط مرة ثانية للاستسلام" : "Tap again to give up") : w("draw.up")}
          </button>
        </form>
      )}
    </div>
  );
}

type Rounds = { us: Us; g: Game; setup: Setup; moves: MoveRow[] };
/** One round is over: what it was, drawn once more, before the next one begins. */
function Reveal({ us, g, setup, moves, round, onNext }: Rounds & { round: number; onNext: () => void }) {
  const { w, wt, s, myRole, theirRole, lang } = us;
  const r = playDraw(setup, moves).results[round], drew = userOf(setup, drawerOf(round)) === s.me;
  const word = wordOf(us, g, round);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  useEffect(() => { setSent(false); setSending(false); }, [round]);
  const sendChat = async () => {
    if (sent || sending) return;
    setSending(true);
    try {
      const { post } = await import("@/lib/duo/store");
      await post({ kind: "text", body: `🎨 ${word} ${r.ok ? "✅" : "🙈"}` });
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
    <div className="x-reveal" data-ok={r.ok || undefined}>
      <p className="u-h2">{!r.ok ? w("draw.lost") : drew ? wt("draw.foundby") : w("draw.found")}</p>
      <h2 className="u-big u-pop u-live">{word}</h2>
      <div className="x-card"><svg viewBox="0 0 1000 1000" className="u-canvas" role="img" aria-label={word}><Strokes list={r.strokes} draws={1600} /></svg></div>
      <div className="x-pair">{([theirRole, myRole] as const).map((x) => <Bean key={x} role={x} face={r.ok ? "laugh" : "sad"} size={132} touch act={r.ok ? { key: `${g.id}-${round}`, do: ["party", "dance"] } : undefined} />)}</div>
      {s.phase === "paired" && (
        <div className="up-qchips" style={{ justifyContent: "center" }}>
          <button type="button" className="st-chip-btn" data-paper disabled={sent || sending} onClick={() => void sendChat()}>
            {sent ? (lang === "ar" ? "انرسلت للشات ✓" : "Sent to chat ✓") : sending ? (lang === "ar" ? "جاري الإرسال..." : "Sending...") : (lang === "ar" ? "أرسل للشات" : "Send to chat")}
          </button>
        </div>
      )}
      <button type="button" data-paper className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} onClick={onNext}>{w("draw.next")}</button>
    </div>
  );
}

/** All six drawings on the wall, each with its word. */
export function Wall({ us, g, setup, moves }: Rounds) {
  return (
    <ul className="x-wall">
      {playDraw(setup, moves).results.map((r, i) => (
        <li key={i} data-ok={r.ok || undefined} className="u-live" style={{ animationDelay: `${i * 60}ms` }}>
          <svg viewBox="0 0 1000 1000" aria-hidden><Strokes list={r.strokes} /></svg>
          <b dir="auto">{wordOf(us, g, i)}</b>
        </li>
      ))}
    </ul>
  );
}
