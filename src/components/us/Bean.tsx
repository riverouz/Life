"use client";
import { useEffect, useRef, type CSSProperties, type PointerEvent, type RefObject } from "react";
import type { Role, Wear } from "@/lib/duo/types";
import { asleepIn, pieceOf, useWorn, type Bit } from "@/lib/duo/wear";
import { vibrate } from "../ui";
import { STAR, TEAR, TONGUE } from "./pea/draw";
import { onMoment } from "./pea/moments";
import type { Face, MoveName, Pea } from "./pea/pea";
import { Duet, Solo, type Moment, type Place } from "./pea/shows";
import { mount, point, wake, type Show } from "./pea/stage";

/**
 * The two of them. She is the yellow one with a sprout, he is the blue one with the curls.
 * The drawing below is what they look like. A canvas on top repeats it line for line and lets it
 * breathe and move; until that has painted, and when they are switched off in Settings, the drawing shows.
 */
export { FACES, isFace, type Face } from "./pea/pea";

const INK = "#1b2445";
const SKIN = { bride: ["#ffc531", "#f0a500"], groom: ["#3f7bf6", "#2456c9"] } as const;
const HEART = "M0 6C-7 1-10-2-10-6A5 5 0 0 1 0-8 5 5 0 0 1 10-6C10-2 7 1 0 6Z";
const line = { stroke: INK, strokeWidth: 4, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Eye({ x, kind, look }: { x: number; kind: string; look: number }) {
  switch (kind) {
    case "arc": return <path d={`M${x - 8}-85q8-11 16 0`} {...line} />;
    case "shut": return <path d={`M${x - 8}-90q8 9 16 0`} {...line} />;
    case "tight": return <path d={x < 0 ? `M${x - 6}-94l12 6-12 6` : `M${x + 6}-94l-12 6 12 6`} {...line} />;
    case "heart": return <path d={HEART} transform={`translate(${x} -86)`} fill="#ff5d4d" />;
    case "star": return <path d={STAR} transform={`translate(${x} -87) scale(1.1)`} fill="#fff" stroke="#ff9f2e" strokeWidth={3} strokeLinejoin="round" />;
    case "cross": return <path d={`M${x - 7}-95l14 14M${x + 7}-95l-14 14`} {...line} />;
    case "puppy": return (<><circle cx={x} cy={-88} r={12} fill="#fff" /><circle cx={x} cy={-87} r={9} fill={INK} /><circle cx={x + 3.5} cy={-91.5} r={3.4} fill="#fff" /><circle cx={x - 3} cy={-83.5} r={1.8} fill="#fff" /></>);
    case "wide": return (<><circle cx={x} cy={-88} r={11.5} fill="#fff" /><circle cx={x} cy={-88} r={4} fill={INK} /></>);
    default: return (
      <g>
        <ellipse cx={x} cy={-88} rx={8.5} ry={10.5} fill="#fff" />
        <circle cx={x + look} cy={-87} r={5} fill={INK} />
      </g>
    );
  }
}

const LOOKS: Record<Face, { eyes: [string, string]; mouth: string; brow?: boolean }> = {
  calm: { eyes: ["open", "open"], mouth: "smile" },
  look: { eyes: ["open", "open"], mouth: "o" },
  happy: { eyes: ["arc", "arc"], mouth: "smile" },
  laugh: { eyes: ["arc", "arc"], mouth: "laugh" },
  love: { eyes: ["heart", "heart"], mouth: "laugh" },
  kiss: { eyes: ["shut", "shut"], mouth: "kiss" },
  wink: { eyes: ["open", "shut"], mouth: "smile" },
  shock: { eyes: ["wide", "wide"], mouth: "o" },
  cry: { eyes: ["shut", "shut"], mouth: "sad" },
  sad: { eyes: ["open", "open"], mouth: "sad", brow: true },
  grumpy: { eyes: ["open", "open"], mouth: "flat", brow: true },
  sleep: { eyes: ["shut", "shut"], mouth: "tiny" },
  cool: { eyes: ["shades", "shades"], mouth: "smile" },
  strong: { eyes: ["arc", "arc"], mouth: "grit" },
  grit: { eyes: ["tight", "tight"], mouth: "grit" },
  star: { eyes: ["star", "star"], mouth: "laugh" },
  lol: { eyes: ["tight", "tight"], mouth: "laugh" },
  silly: { eyes: ["wide", "shut"], mouth: "tongue" },
  shy: { eyes: ["arc", "arc"], mouth: "tiny" },
  please: { eyes: ["puppy", "puppy"], mouth: "tiny", brow: true },
  yum: { eyes: ["arc", "arc"], mouth: "tongue" },
  dizzy: { eyes: ["cross", "cross"], mouth: "wave" },
};

function Mouth({ kind }: { kind: string }) {
  switch (kind) {
    case "laugh": return (<><path d="M-13-74h26q-2 17-13 17t-13-17Z" fill={INK} /><path d="M-6-60q6-6 12 0-6 5-12 0Z" fill="#ff6b6b" /></>);
    case "grit": return (<><rect x={-13} y={-76} width={26} height={11} rx={5} fill="#fff" stroke={INK} strokeWidth={3.5} /><path d="M-4-76v11M5-76v11" stroke={INK} strokeWidth={2.5} /></>);
    case "o": return <ellipse cx={0} cy={-66} rx={6} ry={8} fill={INK} />;
    case "sad": return <path d="M-8-63q8-9 16 0" {...line} />;
    case "flat": return <path d="M-8-66h16" {...line} />;
    case "tiny": return <path d="M-4-67q4 4 8 0" {...line} />;
    case "tongue": return (<><path d={TONGUE} fill="#ff6b6b" /><path d="M-11-69q11 8 22 0" {...line} /></>);
    case "wave": return <path d="M-11-66q5.5-6 11 0t11 0" {...line} />;
    case "kiss": return <path d={HEART} transform="translate(2 -65) scale(.75)" fill="#ff5d4d" />;
    default: return <path d="M-8-70q8 8 16 0" {...line} />;
  }
}

const Cloth = ({ bits }: { bits: readonly Bit[] | undefined }) => <>{bits?.map(([d, col, w], i) => <path key={i} d={d} {...(w ? { fill: "none", stroke: col, strokeWidth: w, strokeLinecap: "round" as const, strokeLinejoin: "round" as const } : { fill: col })} />)}</>;

/** Drawn at the feet: (0,0) is the ground under it. About 96 wide and 150 tall. */
export function BeanShape({ role, face = "calm", look = 0, legs = true, pull = false, wear }: { role: Role; face?: Face; look?: number; legs?: boolean; pull?: boolean; /** Tried on, in place of what they have on. */ wear?: Wear }) {
  const own = useWorn(role), on = face === "sleep" ? asleepIn(wear ?? own) : wear ?? own;
  const hat = pieceOf(on.hat), specs = pieceOf(on.face), neck = pieceOf(on.neck), top = pieceOf(on.body);
  const [body, shade] = SKIN[role];
  const f = LOOKS[face];
  const arm = { stroke: shade, strokeWidth: 12, fill: "none", strokeLinecap: "round" } as const;
  return (
    <>
      <Cloth bits={hat?.back} /><Cloth bits={top?.back} />
      {legs && <path d="M-18-14V-3h-9M18-14V-3h9" stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
      <path d="M-46-54C-48-104-30-130 0-130S48-104 46-54C45-22 30-10 0-10S-45-22-46-54Z" fill={body} />
      <path d="M-46-54C-45-22-30-10 0-10S45-22 46-54C38-30 24-24 0-24S-38-30-46-54Z" fill={shade} />
      <Cloth bits={top?.bits} /><Cloth bits={neck?.bits} />
      {hat?.tops ? null : role === "bride"
        ? <g fill={shade}><path d="M-4-128q-16-20-2-26 12 2 6 26Z" /><path d="M0-128q14-18 24-8-2 12-24 8Z" /></g>
        : <path d="M-22-124q6-16 16-6 6-16 14-3 12-9 14 8-20-9-44 1Z" fill={shade} />}
      <Cloth bits={hat?.bits} />
      <circle cx={-31} cy={-72} r={face === "shy" ? 9 : 6} fill="#ff8a6b" opacity={0.75} />
      <circle cx={33} cy={-72} r={face === "shy" ? 9 : 6} fill="#ff8a6b" opacity={0.75} />
      {face === "cool" ? (
        <path d="M-30-97h60v5h-3q-1 14-12 14t-13-14h-4q-2 14-13 14t-12-14h-3Z" fill={INK} />
      ) : (
        <><Eye x={-15} kind={f.eyes[0]} look={look} /><Eye x={17} kind={f.eyes[1]} look={look} /></>
      )}
      {f.brow && <path d={face !== "grumpy" ? "M-24-103l14-5M26-103l-14-5" : "M-25-107l15 6M27-107l-15 6"} {...line} />}
      <Mouth kind={f.mouth} />
      {face !== "cool" && <Cloth bits={specs?.bits} />}
      {face === "cry" && <path d="M-27-82q-7 13 0 17 8-4 0-17ZM30-82q-7 13 0 17 8-4 0-17Z" fill="#7cc3f7" stroke={INK} strokeWidth={1.5} />}
      {face === "lol" && <>{[-37, 39].map((x) => <path key={x} d={TEAR} transform={`translate(${x} -86) rotate(${x < 0 ? 28 : -28})`} fill="#7cc3f7" stroke={INK} strokeWidth={1.5} />)}</>}
      {face === "sleep" && <path d="M30-128h13l-13 15h13M49-146h9l-9 11h9" {...line} strokeWidth={3.5} />}
      {face === "strong" && <path d="M-42-56q-20-2-20-20 0-10 8-12M42-56q20-2 20-20 0-10-8-12" {...arm} />}
      {pull && <path d="M34-50Q48-44 56-52M30-40Q44-32 58-40" {...arm} />}
    </>
  );
}

type Kind = "poke" | "tickle" | "dizzy" | "pet";
/** Fingers on a body: it gives, wobbles, laughs, and comes along when it's pulled. */
function useTouch<S extends Show>(canvas: RefObject<HTMLCanvasElement | null>, show: RefObject<S | null>, find: (s: S, x: number, y: number) => Pea | null, pet?: (p: Pea) => void) {
  const held = useRef<{ p: Pea; x: number; y: number } | null>(null);
  const at = (el: HTMLCanvasElement, e: PointerEvent) => point(el, e.clientX, e.clientY);
  const drop = () => { held.current?.p.release(); held.current = null; };
  return {
    onPointerDown: (e: PointerEvent) => {
      if (!show.current || !canvas.current || !("on" in canvas.current.dataset)) return;
      const [x, y] = at(canvas.current, e), p = find(show.current, x, y);
      if (!p) return;
      held.current = { p, x, y };
      vibrate("tap");
    },
    onPointerMove: (e: PointerEvent) => {
      const h = held.current;
      if (!h || !canvas.current) return;
      const [x, y] = at(canvas.current, e);
      if (h.p.drag(x - h.x, y - h.y) === "pet") { vibrate("tick"); pet?.(h.p); }
    },
    onPointerUp: drop, onPointerCancel: drop, onPointerLeave: drop,
  };
}

// The drawing's own frame, and the room around it for jumps, raised hands and hearts.
type Box = Show["box"];
const FULL: Box = [-66, -160, 132, 164], BUST: Box = [-62, -156, 124, 124];
const roomy = ([l, t, w, h]: Box, bust: boolean): Box => { const side = bust ? 18 : 30, top = bust ? 30 : 44, foot = bust ? 28 : 10; return [l - side, t - top, w + side * 2, h + top + foot]; };
const over = (b: Box, r: Box): CSSProperties => ({ left: `${(100 * (r[0] - b[0])) / b[2]}%`, top: `${(100 * (r[1] - b[1])) / b[3]}%`, width: `${(100 * r[2]) / b[2]}%`, height: `${(100 * r[3]) / b[3]}%` });

export type BeanProps = {
  role: Role; face?: Face; look?: number; size?: number; bust?: boolean; className?: string; title?: string;
  /** A gesture, done once each time `key` changes. */
  act?: { key: string | number; do: MoveName | MoveName[] };
  /** Can be poked, pulled and stroked. */
  touch?: boolean;
  /** Moves its mouth. */
  talking?: boolean;
  /** Tried on, in place of what they have on. */
  wear?: Wear;
};

/** One of them on their own, cropped to fit a box. The bust is the head and shoulders, for round frames, stickers and list rows. */
export function Bean({ role, face = "calm", look = 0, size = 96, bust = false, className = "", title, act, touch = false, talking = false, wear }: BeanProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useRef<Solo | null>(null);
  const first = useRef({ face, look });
  const box = bust ? BUST : FULL, room = roomy(box, bust);
  useEffect(() => {
    if (!canvas.current) return;
    const s = new Solo(role, first.current.face, first.current.look, bust, roomy(bust ? BUST : FULL, bust), touch);
    show.current = s;
    return mount(canvas.current, s);
  }, [role, bust, touch]);
  useEffect(() => {
    first.current = { face, look };
    const p = show.current?.pea;
    if (!p) return;
    // "Towards the other one" is the other way round when the page reads from the right.
    p.rest(document.documentElement.dir === "rtl" ? -look : look);
    p.setFace(face);
    wake();
  }, [face, look, role, bust, touch]);
  useEffect(() => { if (show.current) { show.current.pea.dress = wear ?? null; wake(); } }, [wear, role, bust, touch]);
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
    <span data-pea={role} className={`bean u-live ${bust ? "bean-bust" : ""} ${className}`} style={{ "--w": `${size}px`, ...(touch ? { touchAction: "pan-y" } : null) } as CSSProperties} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} {...(touch ? hands : null)}>
      <canvas ref={canvas} style={over(box, room)} />
      <svg viewBox={box.join(" ")}><BeanShape role={role} face={face} look={look} legs={!bust} wear={wear} /></svg>
    </span>
  );
}

/** Both of them in one picture. `left` is the one on the left of the screen, whatever the language. */
export function Duo({ left, right, faces, pull = null, run = false, box, at, quiet = false, close = false, moments = true, as: Kind = Duet, tune, cue, onTouch, className = "", style }: {
  left: Role; right: Role; faces: [Face, Face];
  /** The rope between them: -1 all the way left, 1 all the way right, null for no rope. */
  pull?: number | null; run?: boolean;
  /** The part of the picture this covers, and where they stand in it. Both must be constants. */
  box: Box; at: Place;
  quiet?: boolean; close?: boolean; moments?: boolean;
  /** What they get up to here, when it's more than standing together. A constant. */
  as?: new (...a: ConstructorParameters<typeof Duet>) => Duet;
  /** Told to that show on every change. */
  tune?: (d: Duet) => void;
  /** Something for them to act out, once each time `key` changes. */
  cue?: { key: string | number; m: Moment; who?: Role };
  onTouch?: (role: Role, kind: Kind) => void; className?: string; style?: CSSProperties;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useRef<Duet | null>(null);
  const [fl, fr] = faces;
  const tuned = useRef(tune);
  const first = useRef({ faces, pull, run });
  useEffect(() => {
    if (!canvas.current) return;
    const { faces: f, pull: p, run: r } = first.current;
    const d = new Kind(left, right, box, at, f);
    d.setRope(p === null ? null : { pull: p, run: r });
    show.current = d;
    tuned.current?.(d);
    const off = mount(canvas.current, d), un = moments ? onMoment((m, who) => d.moment(m, who)) : undefined;
    return () => { off(); un?.(); };
  }, [left, right, box, at, moments, Kind]);
  useEffect(() => {
    tuned.current = tune;
    if (show.current) tune?.(show.current);
  });
  const key = cue?.key;
  useEffect(() => {
    if (key !== undefined && cue) show.current?.moment(cue.m, cue.who);
    // Once per key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    first.current = { faces: [fl, fr], pull, run };
    const d = show.current;
    if (!d) return;
    d.setRope(pull === null ? null : { pull, run });
    d.mood = { quiet, close, asleep: [fl === "sleep", fr === "sleep"] };
    d.L.setFace(fl); d.R.setFace(fr);
    wake();
  }, [pull, run, quiet, close, fl, fr, left, right, box, at, moments]);
  const hands = useTouch(canvas, show, (d, x, y) => {
    const got = d.touch(x, y);
    if (!got) return null;
    onTouch?.(got.role, got.kind);
    return d.pea(got.role);
  }, (p) => onTouch?.(p.role, "pet"));
  const r = at.rope, k = pull ?? 0, y = at.ground - 58;
  const [lx, rx] = pull === null || !r ? [at.mid - at.apart, at.mid + at.apart] : [at.mid - r.at + k * r.slide, at.mid + r.at + k * r.slide];
  const lean = pull === null || !r ? 0 : -r.lean, k1 = at.size ?? 1;
  // Where each of them has their feet, as parts of the picture, and the size of one unit (lib/grow.ts).
  const spot = (x: number) => `${(x - box[0]) / box[2]} ${(at.ground - box[1]) / box[3]} ${k1 / box[2]}`;
  return (
    <div className={`duo ${className}`} style={style} aria-hidden {...{ [`data-${left}`]: spot(lx), [`data-${right}`]: spot(rx) }} {...hands}>
      <canvas ref={canvas} />
      <svg viewBox={box.join(" ")}>
        {pull !== null && r && (
          <>
            <path d={`M${lx + r.reach} ${y}H${rx - r.reach}`} stroke="#fff" strokeWidth={9} strokeLinecap="round" />
            <path d={`M${lx + r.reach} ${y}H${rx - r.reach}`} stroke="#c98b4b" strokeWidth={6} strokeDasharray="10 5" />
            <path d={`M${at.mid + k * r.flag} ${y - 6}l-12 34 13-7 9 12 3-36Z`} fill="#ff5d4d" />
          </>
        )}
        <g transform={`translate(${lx} ${at.ground}) rotate(${lean}) scale(${k1})`}><BeanShape role={left} face={fl} look={3} pull={pull !== null} /></g>
        <g transform={`translate(${rx} ${at.ground}) scale(${-k1} ${k1}) rotate(${lean})`}><BeanShape role={right} face={fr} look={3} pull={pull !== null} /></g>
      </svg>
    </div>
  );
}

/** The covered dish. `up` lifts the lid. */
export function Cloche({ role, size = 200, up = false, className = "" }: { role: Role; size?: number; up?: boolean; className?: string }) {
  const [body, shade] = SKIN[role];
  return (
    <svg viewBox="-116 -118 232 136" width={size} className={`cloche ${up ? "cloche-up" : ""} ${className}`} aria-hidden>
      <g className="cloche-lid u-live">
        <circle cx={0} cy={-104} r={11} fill={shade} />
        <path d="M-96 0C-96-58-54-96 0-96S96-58 96 0Z" fill={body} />
        <path d="M-72-14C-70-48-48-70-22-78" stroke="#fff" strokeWidth={11} fill="none" strokeLinecap="round" opacity={0.7} />
      </g>
      <rect x={-112} y={-4} width={224} height={18} rx={9} fill={shade} />
    </svg>
  );
}
