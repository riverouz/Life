"use client";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { vibrate } from "@/lib/haptics";
import { readNum } from "@/lib/num";
import { Icon, type IconName } from "../../Icon";
import { Roll } from "../parts";
import { useUs } from "../useUs";

export function parseSlideInput(raw: string, min: number, max: number): number | null {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  const lo = Math.min(min, max), hi = Math.max(min, max);
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = readNum(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(hi, Math.max(lo, parsed));
}

/** Tap for one step, hold to run, and it runs faster the longer it's held. A finger that starts to scroll never counts. */
export function useHold(go: (() => void) | null) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ran = useRef(false);
  const latest = useRef(go);
  useEffect(() => {
    latest.current = go;
  });
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  return {
    disabled: !go,
    onPointerDown: () => {
      ran.current = false;
      stop();
      let wait = 110;
      const run = () => {
        // Held on past the last step: it says so once.
        if (!latest.current) return void (ran.current && vibrate("edge"));
        ran.current = true;
        vibrate("tick");
        latest.current();
        timer.current = setTimeout(run, (wait = Math.max(42, wait * 0.94)));
      };
      timer.current = setTimeout(run, 420);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      stop();
      if (ran.current) return void (ran.current = false);
      vibrate("tap");
      latest.current?.();
    },
  };
}

export type NumProps = {
  id?: string;
  icon: IconName;
  title: string;
  /** What to show in big type. */
  value: string;
  unit?: ReactNode;
  tone: string;
  /** Not logged yet on this day: the number is the last one, shown faintly, and a tap keeps it. */
  carried?: boolean;
  onKeep?: () => void;
  onMinus: (() => void) | null;
  onPlus: (() => void) | null;
  /** A picture that shows the number, in place of the icon. */
  art?: ReactNode;
  /** The one number that's tapped most: its plus stands out. */
  main?: boolean;
  fromWatch?: boolean;
  wide?: boolean;
  lit?: boolean;
  /** The number lies on a ruler that can be pushed along under a finger. */
  slide?: Slide;
  /** Asks for the hours themselves instead of how many. */
  onWhen?: () => void;
};
export type Slide = { at: number; by: number; min: number; max: number; /** Marks between two long ones. */ long: number; show: (v: number) => string; put: (v: number) => void };

/** One mark on the ruler, in px. */
const MARK = 11;
/** The ruler under a number: push it and the marks pass by, a tick for each. It's saved when the finger lifts, so one Undo takes it back. */
function Ruler({ s, live, setLive }: { s: Slide; live: number | null; setLive: (v: number | null) => void }) {
  const { dir } = useUs();
  const held = useRef<{ x: number; y: number; from: number; at: number; on: boolean } | null>(null);
  const now = live ?? s.at, way = dir === "rtl" ? 1 : -1;
  const [free, setFree] = useState(0); // what the finger has moved past the last mark
  const move = (e: PointerEvent) => {
    const h = held.current;
    if (!h) return;
    const dx = e.clientX - h.x;
    if (!h.on) {
      if (Math.abs(e.clientY - h.y) > 10 && Math.abs(dx) < 10) return void (held.current = null);
      if (Math.abs(dx) < 6) return;
      h.on = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const raw = (way * dx) / MARK, n = Math.round(raw);
    const snapped = Math.round((h.from + n * s.by) / s.by) * s.by;
    const clean = Math.round(snapped * 1000) / 1000;
    const next = Math.min(s.max, Math.max(s.min, clean));
    setFree(next === s.min || next === s.max ? 0 : (raw - n) * MARK);
    if (Math.abs(next - h.at) > s.by / 2) { h.at = next; vibrate(next === s.min || next === s.max ? "edge" : "tick"); setLive(next); }
  };
  const drop = () => {
    const h = held.current;
    held.current = null;
    setFree(0);
    // What the finger reached, not what was last drawn: a slow phone may be a frame behind.
    if (h?.on && Math.abs(h.at - h.from) > s.by / 2) s.put(h.at);
    else if (h?.on) setLive(null);
  };
  return (
    <div
      className="l-ruler" aria-hidden data-no-pull data-held={live !== null || undefined}
      style={{ ["--mark" as string]: `${MARK}px`, ["--long" as string]: `${MARK * s.long}px`, ["--at" as string]: `${way * ((now / s.by) * MARK + free)}px` }}
      onPointerDown={(e) => { held.current = { x: e.clientX, y: e.clientY, from: s.at, at: s.at, on: false }; }} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}
    />
  );
}

/** A number with a big minus and plus. Everything it does is saved at once. */
export function Num(p: NumProps) {
  const { w } = useUs();
  const minus = useHold(p.onMinus);
  const plus = useHold(p.onPlus);
  // While the ruler is pushed the number follows the finger; once it's saved the saved one shows again.
  const [live, setLive] = useState<number | null>(null);
  const [was, setWas] = useState(p.slide?.at);
  const [typing, setTyping] = useState(false);
  const [raw, setRaw] = useState("");
  const canceledRef = useRef(false);
  const committedRef = useRef(false);
  if (was !== p.slide?.at) { setWas(p.slide?.at); setLive(null); }
  const value = live !== null && p.slide ? p.slide.show(live) : p.value;
  const commitType = () => {
    if (committedRef.current) return;
    committedRef.current = true;
    if (canceledRef.current) {
      canceledRef.current = false;
      setTyping(false);
      return;
    }
    setTyping(false);
    if (!p.slide) return;
    const clamped = parseSlideInput(raw, p.slide.min, p.slide.max);
    if (clamped !== null) {
      vibrate("confirm");
      p.slide.put(clamped);
    }
  };
  const number = (
    <>
      <Roll className="u-num l-n" value={value} />
      {p.unit != null && <span className="l-unit">{p.unit}</span>}
    </>
  );
  return (
    <section id={p.id} className={`l-tile ${p.tone}`} data-wide={p.wide || undefined} data-main={p.main || undefined} data-art={p.art ? "" : undefined} data-slide={p.slide ? "" : undefined} data-lit={p.lit || undefined} aria-label={p.title}>
      {p.art && <span className="l-art">{p.art}</span>}
      <h2 className="l-name">{!p.art && <Icon name={p.icon} className="size-6" />}<span>{p.title}</span>{p.fromWatch && <span className="l-watch" role="img" aria-label={w("log.watch")}><Icon name="watch" className="size-5" /></span>}{p.onWhen && <button type="button" data-paper className="dd-when" aria-label={w("night.when")} onClick={p.onWhen}><Icon name="clock" className="size-5" /></button>}</h2>
      {typing && p.slide ? (
        <form className="up-inline-num" onSubmit={(e) => { e.preventDefault(); commitType(); }}>
          <input
            inputMode="decimal"
            autoFocus
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            onBlur={commitType}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                canceledRef.current = true;
                committedRef.current = true;
                setTyping(false);
              }
            }}
            aria-label={p.title}
          />
        </form>
      ) : p.carried && live === null ? (
        <button type="button" className="l-value" data-carried onClick={p.onKeep} aria-label={`${w("log.keep")}: ${p.value}`}>{number}</button>
      ) : p.slide ? (
        <button type="button" className="l-value" aria-live="polite" onClick={() => { vibrate("tick"); committedRef.current = false; canceledRef.current = false; setRaw(String(p.slide!.at)); setTyping(true); }}>{number}</button>
      ) : (
        <p className="l-value" aria-live="polite">{number}</p>
      )}
      {p.onKeep && <button type="button" className="l-keep" data-on={!p.carried} tabIndex={-1} aria-hidden onClick={p.carried ? p.onKeep : undefined}><Icon name="check" className="size-5" /></button>}
      {p.slide && <Ruler s={p.slide} live={live} setLive={setLive} />}
      <div className="l-pm">
        <button type="button" className="l-btn" aria-label={`${w("log.less")}: ${p.title}`} {...minus}><Icon name="minus" className="size-7" /></button>
        <button type="button" className="l-btn l-plus" aria-label={`${w("log.plus")}: ${p.title}`} {...plus}><Icon name="plus" className="size-8" /></button>
      </div>
    </section>
  );
}

/** A cup that's counted: the drink, how many, one more and one less, all in one row. */
export function Cup({ id, art, title, n, lit, onMinus, onPlus }: { id: string; art: ReactNode; title: string; n: number; lit?: boolean; onMinus: (() => void) | null; onPlus: () => void }) {
  const { w } = useUs();
  const minus = useHold(onMinus), plus = useHold(onPlus);
  return (
    <section id={id} className="l-cup u-mist" data-lit={lit || undefined} aria-label={title}>
      <span className="l-art" key={n}>{art}</span>
      <Roll className="u-num" value={String(n)} />
      <button type="button" aria-label={`${w("log.less")}: ${title}`} {...minus}><Icon name="minus" className="size-6" /></button>
      <button type="button" className="l-inc" aria-label={`${w("log.plus")}: ${title}`} {...plus}><Icon name="plus" className="size-7" /></button>
    </section>
  );
}

/** Something already noted today: small, with its number and a tick. A tap opens it again. */
export function Mini({ id, icon, art, title, value, unit, wide, onOpen }: { id: string; icon?: IconName; art?: ReactNode; title: string; value?: string; unit?: ReactNode; wide?: boolean; onOpen: () => void }) {
  const { myRole } = useUs();
  return (
    <button id={id} type="button" data-paper className="l-mini u-mist" data-wide={wide || undefined} aria-label={value ? `${title}: ${value}` : title} onClick={() => { vibrate("tap"); onOpen(); }}>
      {art ?? (icon && <Icon name={icon} className="size-6" />)}
      {wide && <span>{title}</span>}
      <span className="u-grow">{value && <b className="u-num" dir="ltr">{value}</b>}{unit != null && <small> {unit}</small>}</span>
      <span className="u-tick" data-on data-role={myRole}><Icon name="check" className="size-5" /></span>
    </button>
  );
}
