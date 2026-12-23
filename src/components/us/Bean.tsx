"use client";
import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type PointerEvent, type RefObject } from "react";
import type { Role } from "@/lib/duo/types";
import { vibrate } from "../ui";
import { FlatBean, FlatDish, FlatDuo } from "./pea/flat";
import { onMoment } from "./pea/moments";
import type { Face, MoveName, Pea } from "./pea/pea";
import { Dish, Duet, Solo, type DishState } from "./pea/shows";
import { isFlat, mount, onFlat, point, redraw, type Show } from "./pea/stage";

export { FACES, isFace, type Face } from "./pea/pea";

const useFlat = () => useSyncExternalStore(onFlat, isFlat, () => false);
const rtl = () => document.documentElement.dir === "rtl";

/** Fingers on a body: it gives, wobbles, laughs, and comes along when it's pulled. */
function useTouch<S extends Show>(canvas: RefObject<HTMLCanvasElement | null>, show: RefObject<S | null>, find: (s: S, x: number, y: number) => Pea | null, after?: (p: Pea, kind: "poke" | "tickle" | "dizzy" | "pet") => void) {
  const held = useRef<{ p: Pea; x: number; y: number } | null>(null);
  const at = (e: PointerEvent) => point(canvas.current!, e.clientX, e.clientY);
  const drop = () => { held.current?.p.release(); held.current = null; };
  return {
    onPointerDown: (e: PointerEvent) => {
      if (!show.current || !canvas.current) return;
      const [x, y] = at(e), p = find(show.current, x, y);
      if (!p) return;
      held.current = { p, x, y };
      vibrate("tap");
    },
    onPointerMove: (e: PointerEvent) => {
      const h = held.current;
      if (!h) return;
      const [x, y] = at(e);
      if (h.p.drag((x - h.x) / h.p.pose.size, (y - h.y) / h.p.pose.size) === "pet") { vibrate("tick"); after?.(h.p, "pet"); }
    },
    onPointerUp: drop, onPointerCancel: drop, onPointerLeave: drop,
  };
}

// Room around the drawing for raised hands, jumps and hearts, in character units.
const FULL = { w: 132, h: 164, side: 30, top: 44, foot: 10 }, BUST = { w: 124, h: 124, side: 16, top: 30, foot: 0 };
const around = (b: typeof FULL): CSSProperties => ({ position: "absolute", left: `${(-100 * b.side) / b.w}%`, top: `${(-100 * b.top) / b.h}%`, width: `${100 + (200 * b.side) / b.w}%`, height: `${100 + (100 * (b.top + b.foot)) / b.h}%`, pointerEvents: "none" });

export type BeanProps = {
  role: Role; face?: Face;
  /** Where it rests its eyes: 3 towards the end of the line, -3 towards the start. */
  look?: number;
  size?: number; bust?: boolean; className?: string; title?: string;
  /** A gesture, done once each time `key` changes. */
  act?: { key: string | number; do: MoveName | MoveName[] };
  /** Can be poked, pulled and stroked. */
  touch?: boolean;
  /** Moves its mouth. */
  talking?: boolean;
};

/** One of them on their own, alive. She is the yellow one with a sprout, he is the blue one with the tufts. */
export function Bean({ role, face = "calm", look = 0, size = 96, bust = false, className = "", title, act, touch = false, talking = false }: BeanProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useRef<Solo | null>(null);
  const first = useRef({ face, look, act });
  const flat = useFlat();
  useEffect(() => {
    if (flat || !canvas.current) return;
    const b = bust ? BUST : FULL, low = bust ? 32 : -4;
    const s = new Solo(role, first.current.face, 0, bust, { cx: 0, cy: (low - b.foot + low + b.h + b.top) / 2, w: b.w + b.side * 2, h: b.h + b.top + b.foot }, touch);
    show.current = s;
    return mount(canvas.current, s);
  }, [role, bust, flat, touch]);
  useEffect(() => {
    const p = show.current?.pea;
    if (!p) return;
    p.look = (look / 3) * 0.8 * (rtl() ? -1 : 1);
    p.near = p.look > 0 ? -1 : 1;
    p.toward = p.look < 0 ? -1 : 1;
    p.setFace(face);
    redraw(canvas.current);
  }, [face, look, role, bust, flat]);
  const key = act?.key;
  useEffect(() => {
    if (key === undefined || !act) return;
    show.current?.pea.do(...(Array.isArray(act.do) ? act.do : [act.do]));
    // Once per key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, role, bust]);
  useEffect(() => {
    if (!talking) return;
    const go = () => show.current?.pea.talk(0.6);
    go();
    const id = setInterval(go, 400);
    return () => clearInterval(id);
  }, [talking]);
  const hands = useTouch(canvas, show, (s, x, y) => (s.pea.hit(x, y) ? (s.pea.press(x, y), s.pea) : null));
  return (
    <span className={`bean ${bust ? "bean-bust" : ""} ${className}`} style={{ "--w": `${size}px`, ...(touch ? { touchAction: "pan-y" } : null) } as CSSProperties} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} data-face={face} {...(touch ? hands : null)}>
      {flat ? <FlatBean role={role} face={face} look={look} bust={bust} /> : <canvas ref={canvas} style={around(bust ? BUST : FULL)} />}
    </span>
  );
}

export type DuoHandle = RefObject<Duet | null>;
/** Both of them in one place. `left` is the one on the left of the screen, whatever the language. */
export function Duo({ left, right, pull = null, run = false, box, home, ropeAt, quiet = false, close = false, asleep = [false, false], faces, moments = true, onTouch, handle, className = "" }: {
  left: Role; right: Role;
  /** The rope between them: -1 all the way left, 1 all the way right, null for no rope. */
  pull?: number | null; run?: boolean;
  box: Show["box"]; home?: number; ropeAt?: number;
  quiet?: boolean; close?: boolean; asleep?: [boolean, boolean]; faces?: [Face, Face];
  moments?: boolean; onTouch?: (role: Role, kind: "poke" | "tickle" | "dizzy" | "pet") => void; handle?: DuoHandle; className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useRef<Duet | null>(null);
  const flat = useFlat();
  const { cx, cy, w, h } = box;
  useEffect(() => {
    if (flat || !canvas.current) return;
    const d = new Duet(left, right, { cx, cy, w, h }, home, ropeAt);
    show.current = d;
    if (handle) handle.current = d;
    const off = mount(canvas.current, d), un = moments ? onMoment((m, who) => d.moment(m, who)) : undefined;
    return () => { off(); un?.(); if (handle) handle.current = null; };
  }, [left, right, flat, cx, cy, w, h, home, ropeAt, moments, handle]);
  const [sl, sr] = asleep, [fl, fr] = faces ?? [undefined, undefined];
  useEffect(() => {
    const d = show.current;
    if (!d) return;
    d.setRope(pull === null ? null : { pull, run });
    d.mood = { quiet, close, asleep: [sl, sr] };
    d.L.setFace(fl ?? (sl ? "sleep" : pull === null ? "calm" : d.L.face));
    d.R.setFace(fr ?? (sr ? "sleep" : pull === null ? "calm" : d.R.face));
    redraw(canvas.current);
  }, [pull, run, quiet, close, sl, sr, fl, fr, left, right, flat, cx, cy, w, h, home, ropeAt, moments, handle]);
  const kind = useRef<"poke" | "tickle" | "dizzy">("poke");
  const hands = useTouch(canvas, show, (d, x, y) => {
    const got = d.touch(x, y);
    if (!got) return null;
    kind.current = got.kind;
    onTouch?.(got.role, got.kind);
    return d.pea(got.role);
  }, (p, k) => onTouch?.(p.role, k));
  return (
    <div className={`duo ${className}`} aria-hidden {...hands}>
      {flat ? <FlatDuo left={left} right={right} box={box} pull={pull} /> : <canvas ref={canvas} />}
    </div>
  );
}

/** The covered dish with whoever is guarding it, or hiding under it. */
export function DishArt({ role, sitter, state, className = "", touch = true, tall = 270 }: { role: Role; sitter: Role; state: DishState; className?: string; touch?: boolean; tall?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useRef<Dish | null>(null);
  const first = useRef(state);
  const flat = useFlat();
  useEffect(() => { first.current = state; show.current?.set(state); redraw(canvas.current); }, [state]);
  useEffect(() => {
    if (flat || !canvas.current) return;
    const d = new Dish(role, sitter, first.current, { cx: 0, cy: tall / 2 - 18, w: 260, h: tall }, touch);
    show.current = d;
    return mount(canvas.current, d);
  }, [role, sitter, flat, tall, touch]);
  const hands = useTouch(canvas, show, (d, x, y) => { if (d.hit(x, y)) d.touch(x, y); return d.pea.touched ? d.pea : null; });
  return (
    <div className={`dish ${className}`} aria-hidden style={{ aspectRatio: `260 / ${tall}`, touchAction: "pan-y" }} {...(touch ? hands : null)}>
      {flat ? <FlatDish role={role} sitter={sitter} state={state} /> : <canvas ref={canvas} />}
    </div>
  );
}
