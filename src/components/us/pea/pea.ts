import { skinZ, type RGB, type V3 } from "./gl";
import { deform, KEYS, onBody, REST, type Actor, type Key, type Pose, type Sprite } from "./pose";
import type { Role } from "@/lib/duo/types";

export const FACES = ["happy", "laugh", "love", "kiss", "wink", "shock", "cry", "sad", "grumpy", "sleep", "cool", "strong"] as const;
export type Face = (typeof FACES)[number] | "calm" | "grit" | "look";
export const isFace = (x: unknown): x is Face => typeof x === "string" && ([...FACES, "calm", "grit", "look"] as string[]).includes(x);

const shut = (arc: number): Partial<Pose> => ({ upL: 0, upR: 0, loL: 0, loR: 0, arcL: arc, arcR: arc });
const grin: Partial<Pose> = { mw: 13, mu: 1, md: 16, mc: 2.5, mb: 2.5, tongue: 1, puff: 3, browY: 2.5 };

/** What each feeling does to the face and the body while it lasts. */
export const FEEL: Record<Face, Partial<Pose>> = {
  calm: {},
  look: { eye: 1.05, mw: 5.5, mu: 5, md: 5, mc: 0, browY: 4, pupil: 0.64 },
  happy: { ...shut(1), mw: 10.5, mc: 6, puff: 2.5, blush: 1, browY: 1.5 },
  laugh: { ...shut(1), ...grin },
  love: { heart: 1, pupil: 0.84, eye: 1.08, ...grin, blush: 1.35, hlx: -8, hly: -4, hlz: 34, hlb: 10, hrx: -8, hry: -4, hrz: 34, hrb: 10 },
  kiss: { ...shut(-0.4), mw: 4.2, mu: 4.2, md: 4.2, mc: 0, pitch: 0.16, blush: 1.3, browY: 2 },
  wink: { upR: 0, loR: 0, arcR: 0.9, mw: 10, mc: 5.5, mt: 0.12, browL: 3.5, browR: -2, head: 0.12, roll: 0.05, puff: 1.5 },
  shock: { eye: 1.2, pupil: 0.36, mw: 6.5, mu: 9, md: 9, mc: 0, browY: 7, squash: 0.05, hlx: 6, hly: 14, hlz: 24, hrx: 6, hry: 14, hrz: 24 },
  cry: { ...shut(-0.7), slant: -0.5, browA: 0.55, browY: 3, mw: 9.5, mu: 1, md: 9, mc: -6, mb: 2.4, tongue: 0.5, tears: 1, pitch: 0.07, blush: 1.2, hlx: 2, hly: -18, hrx: 2, hry: -18 },
  sad: { upL: 0.78, upR: 0.78, slant: -0.75, browA: 0.5, browY: 2.5, mw: 8, mc: -5, gy: -0.45, pitch: 0.1, squash: -0.035, hlx: 1, hly: -29, hrx: 1, hry: -29 },
  grumpy: { upL: 0.66, upR: 0.66, slant: 0.95, browA: -0.42, browY: -4.5, mw: 8.5, mc: -2.8, mx: 1.5, puff: 3.5, hlx: -20, hly: -9, hlz: 33, hlb: 14, hrx: -22, hry: -14, hrz: 34, hrb: 14, squash: -0.02 },
  sleep: { ...shut(-1), mw: 4, mu: 2.4, md: 2.6, mc: 1, pitch: 0.12, roll: 0.07, browY: -1, blush: 0.9, hlx: 1, hly: -29, hrx: 1, hry: -29 },
  cool: { shades: 1, mw: 10, mc: 4, mt: 0.14, mx: 1.5, pitch: -0.07, hlx: -6, hly: -26, hlz: 16, hlb: 20, hrx: -6, hry: -26, hrz: 16, hrb: 20 },
  strong: { ...shut(0.8), mw: 12, mu: 4.6, md: 4.6, mc: 2, mb: 5, teeth: 1, browA: -0.2, browY: -1, hlx: 19, hly: 24, hlz: 4, hlb: 16, hrx: 19, hry: 24, hrz: 4, hrb: 16, squash: 0.03 },
  grit: { upL: 0.12, upR: 0.12, loL: 0.12, loR: 0.12, arcL: 0.35, arcR: 0.35, slant: 0.35, browA: -0.38, browY: -3, mw: 12.5, mu: 5, md: 5, mc: 0, mb: 6, teeth: 1, blush: 1.2 },
};

/** How quickly each part follows, and how much it wobbles on arrival. */
const SPRING: Partial<Record<Key, [number, number]>> = {
  x: [9, 0.9], z: [9, 0.9], lean: [11, 0.6], squash: [23, 0.3], belly: [30, 1], roll: [13, 0.5], pitch: [14, 0.55], hip: [9, 0.8], head: [13, 0.75],
  jx: [21, 0.2], jz: [21, 0.2], px: [24, 0.2], py: [24, 0.2], pz: [24, 0.22], gx: [42, 1], gy: [42, 1], shades: [15, 0.55], hairA: [17, 0.17], hairP: [17, 0.17],
  heart: [22, 0.8], tears: [6, 1], grip: [15, 1], pupil: [16, 0.6], eye: [22, 0.45], blush: [6, 1], size: [16, 0.6],
};
const LIDS = new Set<Key>(["upL", "upR", "loL", "loR", "arcL", "arcR"]);
const speed = (k: Key): [number, number] => SPRING[k] ?? (LIDS.has(k) ? [44, 0.95] : k[0] === "m" || k === "tongue" || k === "teeth" ? [26, 0.6] : k.startsWith("brow") ? [24, 0.6] : k[0] === "h" ? [17, 0.55] : [24, 0.85]);
const SPEEDS = KEYS.map((k) => [k, ...speed(k)] as const);

export type Bit = Sprite & { v: V3; g: number; spin: number; life: number; age: number; grow: number; sway: number };
export type Air = Bit[];
const RED: RGB = [1, 0.36, 0.36], PINK: RGB = [1, 0.56, 0.6], BLUE: RGB = [0.48, 0.78, 1], WHITE: RGB = [1, 1, 1], SLATE: RGB = [0.42, 0.49, 0.66];
const PARTY: RGB[] = [[1, 0.77, 0.19], [0.25, 0.48, 0.96], [1, 0.42, 0.36], [0.45, 0.8, 0.58], [1, 0.66, 0.72]];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function puff(air: Air, b: Partial<Bit> & { kind: number; at: V3 }): void {
  if (air.length > 90) return;
  air.push({ w: 6, h: 6, turn: 0, col: WHITE, a: 1, v: [0, 0, 0], g: 0, spin: 0, life: 1, age: 0, grow: 0, sway: 0, ...b });
}
export function hearts(air: Air, at: V3, n = 3): void {
  for (let i = 0; i < n; i++) { const s = rnd(5, 9.5); puff(air, { kind: 1, at: [at[0] + rnd(-9, 9), at[1] + rnd(-4, 6), at[2] + 14], w: s, h: s, v: [rnd(-20, 20), rnd(38, 72), 0], life: rnd(1, 1.7), age: -i * 0.09, col: i % 3 === 2 ? PINK : RED, sway: rnd(8, 18) }); }
}
export function confetti(air: Air, at: V3, n = 26): void {
  for (let i = 0; i < n; i++) puff(air, { kind: 5, at: [...at], w: rnd(2.2, 4), h: rnd(3, 6), v: [rnd(-150, 150), rnd(120, 330), 0], g: 420, spin: rnd(-9, 9), turn: rnd(0, 6), life: rnd(1.1, 1.9), col: PARTY[i % 5], sway: 12 });
}
export function sparks(air: Air, at: V3, n = 6): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + rnd(0, 0.5), s = rnd(4, 8); puff(air, { kind: 3, at: [at[0], at[1], at[2] + 20], w: s, h: s, v: [Math.cos(a) * 90, Math.sin(a) * 90, 0], life: 0.42, col: [1, 0.93, 0.6] }); }
}
export function dust(air: Air, x: number, z: number, k = 1): void {
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) puff(air, { kind: 6, at: [x + s * 26, 4 + i * 3, z + 10], w: 6 * k, h: 5 * k, v: [s * rnd(28, 60) * k, rnd(6, 20), 0], life: 0.42, a: 0.5, grow: 16 * k });
}
export function steam(air: Air, at: V3): void {
  puff(air, { kind: 6, at: [at[0] + rnd(-40, 40), at[1], at[2]], w: 9, h: 11, v: [rnd(-6, 6), rnd(40, 66), 0], life: rnd(0.9, 1.4), a: 0.55, grow: 16, sway: 14 });
}
export function drift(air: Air, dt: number): void {
  for (let i = air.length - 1; i >= 0; i--) {
    const b = air[i];
    b.age += dt;
    if (b.age < 0) continue;
    if (b.age > b.life) { air.splice(i, 1); continue; }
    b.v[1] -= b.g * dt;
    if (b.g) { b.v[0] *= 1 - 1.6 * dt; b.v[1] = Math.max(b.v[1], -120); }
    b.at[0] += (b.v[0] + Math.sin(b.age * 5 + b.turn) * b.sway) * dt;
    b.at[1] += b.v[1] * dt;
    b.turn += b.spin * dt;
    b.w += b.grow * dt; b.h += b.grow * dt;
  }
}
export function flying(air: Air): Sprite[] {
  return air.filter((b) => b.age >= 0).map((b) => {
    const t = b.age / b.life, pop = Math.min(1, b.age * 9), out = 1 - Math.max(0, (t - 0.6) / 0.4) ** 2;
    const flip = b.kind === 5 ? Math.abs(Math.cos(b.age * 9 + b.turn)) * 0.85 + 0.15 : 1;
    return { ...b, w: b.w * pop, h: b.h * pop * flip, a: b.a * out };
  });
}

// ------------------------------------------------------------------ gestures
type Move = { len: number; do: (T: Pose, t: number, u: number, me: Pea) => void; at?: [number, (me: Pea) => void][] };
const bump = (u: number) => Math.sin(Math.max(0, Math.min(1, u)) * Math.PI);
/** In, hold, out. */
const hold = (t: number, len: number, a = 0.14, b = 0.2) => Math.max(0, Math.min(1, t / a, (len - t) / b));
const blend = (T: Pose, to: Partial<Pose>, k: number) => { for (const x in to) { const q = x as Key; T[q] += ((to[q] as number) - T[q]) * k; } };

export const MOVES = {
  wave: { len: 1.5, do: (T, t, _u, me) => { const k = hold(t, 1.5), s = me.near; blend(T, s < 0 ? { hlx: 20 + Math.sin(t * 15) * 9, hly: 46, hlz: 10, hlb: 12 } : { hrx: 20 + Math.sin(t * 15) * 9, hry: 46, hrz: 10, hrb: 12 }, k); T.roll += -s * 0.07 * k; if (k > 0.5 && me.face === "calm") blend(T, { ...grin }, 1); } },
  nod: { len: 0.8, do: (T, t) => { T.pitch += Math.sin(t * 15) * 0.11 * hold(t, 0.8); } },
  shake: { len: 0.9, do: (T, t) => { T.head += Math.sin(t * 17) * 0.34 * hold(t, 0.9); } },
  hop: { len: 0.6, at: [[0, (me) => me.jump(26)]], do: (T, t) => { const k = bump(t / 0.55); T.hlx += 9 * k; T.hly += 26 * k; T.hrx += 9 * k; T.hry += 26 * k; } },
  cheer: { len: 1.7, at: [[0, (me) => me.jump(44)], [0.62, (me) => me.jump(34)], [1.18, (me) => me.jump(20)]], do: (T, t) => { const k = hold(t, 1.7, 0.1, 0.25); blend(T, { hlx: 13 + Math.sin(t * 19) * 4, hly: 56, hlz: 4, hlb: 9, hrx: 13 - Math.sin(t * 19) * 4, hry: 56, hrz: 4, hrb: 9 }, k); } },
  party: { len: 2, at: [[0, (me) => { me.jump(44); confetti(me.air, me.spot(0, 110, 10), 26); }], [0.62, (me) => me.jump(36)], [1.2, (me) => me.jump(24)]], do: (T, t) => { const k = hold(t, 2, 0.1, 0.25); blend(T, { hlx: 13 + Math.sin(t * 19) * 4, hly: 56, hlz: 4, hlb: 9, hrx: 13 - Math.sin(t * 19) * 4, hry: 56, hrz: 4, hrb: 9 }, k); } },
  clap: { len: 1.5, do: (T, t) => { const k = hold(t, 1.5), c = Math.abs(Math.sin(t * 13)); blend(T, { hlx: -34 - 5 + c * 13, hly: 2, hlz: 40, hlb: 16, hrx: -34 - 5 + c * 13, hry: 2, hrz: 40, hrb: 16 }, k); T.squash += (0.5 - c) * 0.05 * k; } },
  giggle: { len: 1.05, do: (T, t) => { const k = hold(t, 1.05, 0.06, 0.3); T.squash += Math.sin(t * 34) * 0.055 * k; T.roll += Math.sin(t * 11) * 0.06 * k; T.pitch -= 0.06 * k; } },
  think: { len: 2.6, do: (T, t) => { const k = hold(t, 2.6, 0.2, 0.3); blend(T, { hrx: -26, hry: 0, hrz: 42, hrb: 12, gx: 0.5, gy: 0.75, mx: 4, mw: 6, mc: 0.5, browL: 4, browR: -1, upR: 0.8 }, k); T.head += 0.18 * k; T.roll += 0.07 * k + Math.sin(t * 3) * 0.015; } },
  yawn: { len: 2.1, do: (T, t) => { const k = hold(t, 2.1, 0.5, 0.5); blend(T, { ...shut(-0.5), mw: 9, mu: 11, md: 12, mc: 0, tongue: 1, mb: 2, browY: 6, pitch: -0.12, squash: 0.08, hrx: -26, hry: 12, hrz: 42, hrb: 12, hlx: 14, hly: 34 }, k); } },
  flex: { len: 1.9, do: (T, t) => { const k = hold(t, 1.9), s = Math.sin(t * 7) > 0 ? 1 : 0; T.hly += 6 * k * s; T.hry += 6 * k * (1 - s); T.hlx -= 5 * k * s; T.hrx -= 5 * k * (1 - s); T.squash += Math.sin(t * 44) * 0.012 * k; T.roll += (s ? -0.06 : 0.06) * k; } },
  blow: { len: 1.5, at: [[0.62, (me) => hearts(me.air, me.spot(0, 66, 10), 4)]], do: (T, t) => { if (t < 0.55) blend(T, { hrx: -34, hry: 4, hrz: 44, hrb: 10, ...FEEL.kiss }, Math.min(1, t * 9)); else { const k = hold(t - 0.55, 0.95, 0.06, 0.3); blend(T, { hrx: 6, hry: 10, hrz: 50, hrb: 8, mw: 5, mu: 5, md: 5, mc: 0 }, k); T.pitch += 0.12 * k; } } },
  stomp: { len: 1.2, at: [[0.17, (me) => me.thud(20)], [0.52, (me) => me.thud(-20)], [0.87, (me) => me.thud(20)]], do: (T, t) => { const n = Math.floor(t / 0.35), u = (t % 0.35) / 0.35; if (n < 3) { if (n % 2) T.fly += 13 * bump(u * 2); else T.fry += 13 * bump(u * 2); T.roll += (n % 2 ? 0.07 : -0.07) * bump(u * 2); } } },
  gasp: { len: 0.9, at: [[0, (me) => me.jump(15)]], do: (T, t) => { const k = hold(t, 0.9, 0.05, 0.3); T.pitch -= 0.14 * k; T.squash += 0.07 * k; T.browY += 3 * k; } },
  sigh: { len: 1.9, do: (T, t) => { if (t < 0.7) { T.squash += 0.05 * bump(t / 1.4); T.belly += 0.05 * bump(t / 1.4); } else { const k = hold(t - 0.7, 1.2, 0.2, 0.5); blend(T, { upL: 0.35, upR: 0.35, mw: 5, mu: 3.5, md: 3.5, mc: 0, gy: -0.3 }, k); T.squash -= 0.06 * k; T.pitch += 0.08 * k; } } },
  dizzy: { len: 2.3, do: (T, t) => { const k = hold(t, 2.3, 0.1, 0.4); T.roll += Math.sin(t * 6) * 0.17 * k; T.pitch += Math.cos(t * 6) * 0.1 * k; blend(T, { gx: Math.cos(t * 13) * 0.8, gy: Math.sin(t * 13) * 0.8, pupil: 0.3, eye: 1.12, mw: 8, mu: 2, md: 2.2, mc: Math.sin(t * 9) * 4, slant: 0, heart: 0, upL: 1, upR: 1, loL: 1, loR: 1 }, k); } },
  dance: { len: 3.2, do: (T, t) => { const k = hold(t, 3.2, 0.2, 0.3), b = t * 7.2, s = Math.sin(b); T.roll += s * 0.14 * k; T.hip += Math.sin(b) * 0.35 * k; T.squash += Math.cos(b * 2) * 0.06 * k; T.hlx += (10 + s * 8) * k; T.hly += (32 + s * 20) * k; T.hrx += (10 - s * 8) * k; T.hry += (32 - s * 20) * k; T.fly += Math.max(0, s) * 7 * k; T.fry += Math.max(0, -s) * 7 * k; } },
  peek: { len: 1.3, do: (T, t) => { const k = hold(t, 1.3, 0.12, 0.3); T.roll += me0(T) * 0.16 * k; T.squash += 0.05 * k; T.browY += 4 * k; } },
  tap: { len: 2.2, do: (T, t) => { const k = hold(t, 2.2); T.frz += 3 * k; T.fry += Math.max(0, Math.sin(t * 13)) * 5 * k; blend(T, { gx: 0.7, gy: 0.4, mx: 3, mw: 6, mc: -0.5, hrx: -2, hry: -24, hrz: 14, hrb: 19, hlx: -2, hly: -24, hlz: 14, hlb: 19 }, k); } },
  shy: { len: 1.9, do: (T, t, _u, me) => { const k = hold(t, 1.9, 0.2, 0.4); blend(T, { blush: 1.5, gx: -me.toward * 0.6, gy: -0.5, upL: 0.72, upR: 0.72, mw: 7, mc: 4, hlx: -26, hly: -16, hlz: 38, hlb: 8, hrx: -26, hry: -16, hrz: 38, hrb: 8 }, k); T.head -= me.toward * 0.3 * k; T.roll += Math.sin(t * 6) * 0.05 * k; } },
  sway: { len: 2.8, do: (T, t) => { const k = hold(t, 2.8, 0.4, 0.5); T.roll += Math.sin(t * 4.5) * 0.09 * k; T.head += Math.sin(t * 4.5 - 0.6) * 0.16 * k; } },
  push: { len: 0.8, do: (T, t, _u, me) => { const k = hold(t, 0.8, 0.1, 0.3), s = me.toward; T.roll += s * 0.24 * k; T.hip += s * 0.3 * k; } },
} satisfies Record<string, Move>;
const me0 = (T: Pose) => (T.head >= 0 ? 1 : -1);
export type MoveName = keyof typeof MOVES;

/** What comes with a feeling when it starts, and now and then while it stays. */
const ENTER: Partial<Record<Face, MoveName>> = { laugh: "giggle", love: "sway", kiss: "blow", shock: "gasp", grumpy: "stomp", strong: "flex", happy: "hop", cool: "nod", sad: "sigh" };
const AGAIN: Partial<Record<Face, [MoveName, number]>> = { laugh: ["giggle", 2.4], love: ["sway", 3.6], kiss: ["blow", 3.4], grumpy: ["stomp", 6], strong: ["flex", 2.8], sad: ["sigh", 5], happy: ["sway", 5] };

const G = 1500;
export type PeaOptions = { legs?: boolean; face?: Face; look?: number; air?: Air };

/** One of them, alive. Feelings and gestures set where the body wants to be; springs take it there. */
export class Pea implements Actor {
  pose: Pose = { ...REST };
  alpha = 1;
  legs: boolean;
  pokeAt: V3 = [0, 70, 40];
  hold: [V3 | null, V3 | null] = [null, null];
  hands: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
  air: Air;
  /** Which way the other one is: 1 to the right, -1 to the left. */
  toward = 1;
  /** The hand on the outside, free to wave. */
  near = 1;
  face: Face;
  /** Resting direction, -1 to 1. */
  look: number;
  base: Partial<Pose> = {};
  /** Something in the scene to look at, in scene units, and until when. */
  target: { at: V3; until: number } | null = null;
  time = Math.random() * 50;

  /** What it stands on. */
  floor = 0;

  private v: Record<Key, number> = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<Key, number>;
  private T: Pose = { ...REST };
  private act: { m: Move; t: number; done: number } | null = null;
  private then: MoveName[] = [];
  private mood: { face: Face; until: number } | null = null;
  private blink = rnd(0.6, 3);
  private shutFor = 0;
  private glance = { x: 0, y: 0, until: 0 };
  private stand = { side: 1, until: 0 };
  private vy = 0;
  private wait = -1;
  private power = 0;
  private again = rnd(1.5, 3);
  private tick = 0;
  private walk: { to: number; pace: number; done?: () => void } | null = null;
  private pull: V3 | null = null;
  private pokes: number[] = [];
  private talkTill = 0;
  private rub = { last: 0, way: 0, n: 0, until: 0 };
  private drop = [0.2, 0.7];

  constructor(readonly role: Role, o: PeaOptions = {}) {
    this.legs = o.legs ?? true;
    this.face = o.face ?? "calm";
    this.look = o.look ?? 0;
    this.air = o.air ?? [];
    Object.assign(this.pose, FEEL[this.face]);
    if (this.face !== "calm") this.again = 0.25;
  }

  /** The feeling showing right now: a passing one first. */
  get now(): Face { return this.mood && this.mood.until > this.time ? this.mood.face : this.face; }
  /** How much is going on; the stage slows down when it's little. */
  get busy(): boolean { return !!this.act || !!this.walk || !!this.pull || this.pose.y > this.floor + 0.1 || this.vy !== 0 || Math.abs(this.v.squash) > 0.12 || Math.abs(this.v.roll) > 0.12; }

  get gesturing(): boolean { return !!this.act; }

  setFace(f: Face): void {
    if (f === this.face) return;
    this.face = f;
    if (!this.mood || this.mood.until < this.time) this.enter(f);
  }
  /** A feeling that passes. */
  feel(f: Face, secs = 1.6, enter = true): void {
    const was = this.now;
    this.mood = { face: f, until: this.time + secs };
    if (enter && was !== f) this.enter(f);
  }
  private enter(f: Face) {
    const m = ENTER[f];
    this.shutFor = Math.max(this.shutFor, 0.07);
    if (m) this.do(m);
    else this.v.squash += 1.1;
    this.again = this.time + (AGAIN[f]?.[1] ?? 5);
  }
  do(...names: MoveName[]): void {
    this.then = names.slice(1);
    this.begin(names[0]);
  }
  private begin(name: MoveName) { this.act = { m: MOVES[name], t: 0, done: 0 }; }
  jump(h: number): void {
    if (this.wait >= 0) return;
    this.power = Math.sqrt(2 * G * h);
    this.wait = 0.085;
  }
  thud(k: number): void { this.v.squash -= 2.2; this.v.roll += Math.sign(k) * 0.4; if (this.legs) dust(this.air, this.pose.x, this.pose.z, 0.6); }
  go(x: number, pace = 120, done?: () => void): void { this.walk = { to: x, pace, done }; }
  get walking(): boolean { return !!this.walk; }
  /** Rests its eyes to one side: -1 left, 1 right. */
  turn(look: number): void { this.look = look; this.near = look > 0 ? -1 : 1; this.toward = look < 0 ? -1 : 1; }
  /** Looks at a point in the scene for a while. */
  see(at: V3, secs = 1.4): void { this.target = { at, until: this.time + secs }; }
  spot(x: number, y: number, out = 0): V3 { return onBody(this.pose, [x, y, skinZ(x, y) + out], this.pokeAt); }
  /** Chatters away. */
  talk(secs: number): void { this.talkTill = this.time + secs; }
  /** Knocked from a side. */
  bump(dx: number, dy = 0): void { this.v.roll += dx * 1.7; this.v.squash += -Math.abs(dx) * 1.6 + dy; this.v.jx += dx * 160; }

  // --------------------------------------------------------------- touch
  hit(x: number, y: number): boolean {
    const p = this.pose, dx = (x - p.x) / p.size, dy = (y - p.y) / p.size;
    return Math.abs(dx - p.roll * dy * 0.45) < 52 && dy > -4 && dy < 152;
  }
  press(x: number, y: number): "poke" | "tickle" | "dizzy" {
    const p = this.pose, lx = Math.max(-38, Math.min(38, (x - p.x) / p.size)), ly = Math.max(18, Math.min(122, (y - p.y) / p.size / (1 + p.squash)));
    this.pokeAt = [lx, ly, skinZ(lx, ly)];
    this.pull = [0, 0, -15];
    this.v.pz -= 420;
    this.v.squash -= 1.6;
    this.v.roll += (lx / 40) * 0.9;
    this.v.jx += lx * 2;
    this.pokes = [...this.pokes.filter((t) => this.time - t < 3.2), this.time];
    const n = this.pokes.length;
    this.shutFor = 0.09;
    if (n >= 8) { this.pokes = []; this.feel("look", 2.4, false); this.do("dizzy"); return "dizzy"; }
    if (n >= 3) { this.feel("laugh", 1.7, false); this.do("giggle"); return "tickle"; }
    if (this.now === "sleep") { this.feel("shock", 1.2); return "poke"; }
    this.feel(Math.random() < 0.5 ? "happy" : "laugh", 1.2, false);
    return "poke";
  }
  /** The finger moves while it's down: the skin comes along, and stroking is liked. */
  drag(dx: number, dy: number): "pet" | null {
    if (!this.pull) return null;
    const p = this.pose, l = Math.hypot(dx, dy) || 1, far = 30 * Math.tanh(l / 42);
    this.pull = [(dx / l) * far, (dy / l) * far, l > 14 ? 5 : -10];
    p.lean += 0;
    const way = Math.sign(dx - this.rub.last);
    if (Math.abs(dx - this.rub.last) > 9) {
      if (way !== this.rub.way) { this.rub.way = way; this.rub.n++; }
      this.rub.last = dx;
    }
    if (this.rub.n >= 4 && this.time > this.rub.until) {
      this.rub.until = this.time + 1.1;
      this.feel("love", 2, false);
      hearts(this.air, this.spot(0, 128), 3);
      return "pet";
    }
    return null;
  }
  release(): void {
    if (!this.pull) return;
    const [x, y] = this.pull;
    if (Math.hypot(x, y) > 13) { this.v.squash += y * 0.09; this.v.roll += -x * 0.05; this.v.jx -= x * 9; }
    this.pull = null;
    this.rub = { last: 0, way: 0, n: 0, until: this.rub.until };
  }
  get touched(): boolean { return !!this.pull; }

  // --------------------------------------------------------------- each frame
  step(dt: number, o: { still?: boolean } = {}): void {
    const { pose: p, v, T } = this;
    this.time += dt;
    const t = this.time, face = this.now;
    Object.assign(T, REST, this.base, FEEL[face]);
    T.x = p.x; T.y = p.y; T.z = this.base.z ?? 0;

    if (!o.still) {
      // breath
      const deep = face === "sleep" ? 1.9 : 1, b = Math.sin(t * (face === "sleep" ? 1.5 : 2.5));
      T.squash += b * 0.012 * deep; T.belly += b * 0.014 * deep; T.hly += b * 1.3 * deep; T.hry += b * 1.3 * deep;
      T.pitch += face === "sleep" ? b * 0.025 : 0;
      // weight from one foot to the other
      if (t > this.stand.until) this.stand = { side: -this.stand.side, until: t + rnd(2.6, 5.5) };
      const w = this.stand.side;
      T.roll += w * 0.028 + Math.sin(t * 0.9) * 0.012; T.hip += w * 0.05; T.head += Math.sin(t * 0.63) * 0.03;
      if (face === "cry") { T.squash += Math.max(0, Math.sin(t * 8)) * 0.035; T.pitch += Math.sin(t * 8) * 0.025; T.hlx -= 1; }
      if (face === "grit") { T.squash += Math.sin(t * 42) * 0.01; T.roll += Math.sin(t * 37) * 0.012; }
      if (face === "wink" && t % 3.4 > 2.5) { T.upR = 1; T.loR = 1; }
      if (face === "sleep") { T.roll += Math.sin(t * 0.75) * 0.03; const m = (b + 1) * 1.1; T.mu += m; T.md += m; }
    }

    // where to look
    const rest = this.look;
    T.head += rest * 0.62; T.hip += rest * 0.34; T.gx += rest * 0.42;
    const eyesOpen = T.upL > 0.3;
    if (this.target && this.target.until > t) {
      const s = p.size, [fx, fy] = [p.x + 130 * s * p.roll * 0.3, p.y + 88 * s], dx = (this.target.at[0] - fx) / s, dy = (this.target.at[1] - fy) / s;
      const far = 95 + Math.max(0, this.target.at[2] - p.z);
      const yaw = Math.max(-0.95, Math.min(0.95, Math.atan2(dx, far)));
      T.head = yaw * 0.52; T.hip = yaw * 0.25; T.gx = Math.max(-1, Math.min(1, yaw * 1.05)); T.gy = Math.max(-1, Math.min(1, dy / 95));
      T.pitch += Math.max(-0.13, Math.min(0.13, -dy / 900)); T.roll += Math.max(-0.05, Math.min(0.05, dx / 3600));
    } else if (!o.still && face !== "sleep") {
      if (t > this.glance.until) {
        const far = Math.random() < 0.3;
        this.glance = { x: far ? rnd(-0.6, 0.6) : rnd(-0.12, 0.12), y: far ? rnd(-0.25, 0.4) : rnd(-0.1, 0.12), until: t + (far ? rnd(0.7, 1.6) : rnd(1, 3.2)) };
        if (far && Math.random() < 0.5) this.shutFor = 0.08;
      }
      T.gx += this.glance.x; T.gy += this.glance.y; T.head += this.glance.x * 0.28;
    }

    if (this.talkTill > t && T.mw > 4 && !T.teeth) { const m = Math.max(0, Math.sin(t * 17) * 0.6 + Math.sin(t * 11.3) * 0.5); T.mu = 2 + m * 3; T.md = 2.4 + m * 7; T.mc *= 0.6; T.tongue = 0.8; T.pitch += Math.sin(t * 5.6) * 0.035; }

    // a gesture on top
    if (this.act) {
      const a = this.act;
      a.t += dt;
      const { m } = a;
      m.at?.forEach(([when, fn], i) => { if (a.t >= when && !(a.done & (1 << i))) { a.done |= 1 << i; fn(this); } });
      if (a.t >= m.len) { this.act = null; const n = this.then.shift(); if (n) this.begin(n); } else m.do(T, a.t, a.t / m.len, this);
    } else if (!o.still && t > this.again) {
      const r = AGAIN[face];
      this.again = t + (r ? r[1] + rnd(0, 1.4) : 5);
      if (r) this.begin(r[0]);
    }

    // walking
    if (this.walk) {
      const d = this.walk.to - p.x, s = Math.sign(d), left = Math.abs(d), pace = Math.min(this.walk.pace, 40 + left * 5);
      if (left < 1.2) { const f = this.walk.done; this.walk = null; p.x = T.x; f?.(); } else {
        p.x += s * Math.min(left, pace * dt); T.x = p.x;
        const k = t * 13, c = Math.cos(k), n = Math.sin(k);
        T.hip += s * 0.45; T.head += s * 0.2; T.roll += c * 0.07 + s * 0.05; T.squash += Math.abs(n) * 0.05 - 0.02;
        T.fly += Math.max(0, n) * 10; T.fry += Math.max(0, -n) * 10; T.flx += c * 7 * s; T.frx -= c * 7 * s; T.hlz += c * 14; T.hrz -= c * 14;
      }
    }

    // jumps are thrown, not eased
    if (this.wait >= 0) {
      this.wait -= dt; T.squash -= 0.2; T.pitch += 0.04;
      if (this.wait < 0) { this.vy = this.power; v.squash += 3.4; }
    }
    if (this.vy !== 0 || p.y > this.floor) {
      this.vy -= G * dt; p.y += this.vy * dt;
      const h = Math.min(1, (p.y - this.floor) / 14); T.fly -= 3 * h; T.fry -= 3 * h; T.toes += 0.2 * h;
      if (p.y <= this.floor) { p.y = this.floor; const hard = -this.vy; this.vy = 0; v.squash -= hard * 0.0115; v.hly -= hard * 0.35; v.hry -= hard * 0.35; if (this.legs && hard > 200) dust(this.air, p.x, p.z, hard / 330); }
      T.y = p.y;
    }

    if (this.pull) { [T.px, T.py, T.pz] = this.pull; T.roll += this.pull[0] * 0.006; T.squash += this.pull[1] * 0.0045; }

    // blinks cut across everything
    if (!o.still && eyesOpen && (this.blink -= dt) < 0) { this.shutFor = 0.085; this.blink = Math.random() < 0.18 ? 0.22 : rnd(1.8, 5); }
    if (this.shutFor > 0) { this.shutFor -= dt; if (eyesOpen) { T.upL = T.upR = 0; T.loL = 0.25; T.loR = 0.25; T.arcL = T.arcR = -0.5; T.browY -= 1; } }

    // hair and the soft top trail behind
    const before = { x: p.x, roll: p.roll, head: p.head };
    T.hairA += Math.max(-0.7, Math.min(0.7, v.roll * 0.11 + v.head * 0.05 + (T.x - p.x) * 0)); T.hairP += Math.max(-0.5, Math.min(0.6, -this.vy * 0.0011 + v.squash * 0.02));

    const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n;
    for (const [k, w, z] of SPEEDS) {
      if (k === "x" || k === "y") continue;
      let x = p[k], q = v[k];
      const to = T[k];
      for (let i = 0; i < n; i++) { q += (w * w * (to - x) - 2 * z * w * q) * h; x += q * h; }
      p[k] = x; v[k] = q;
    }
    p.squash = Math.max(-0.42, Math.min(0.4, p.squash));
    v.x = (p.x - before.x) / Math.max(dt, 0.001);
    if (this.walk) v.jx -= v.x * dt * 9;
    v.jx -= (p.roll - before.roll) * 210;

    if (!o.still) this.trim(dt, face);
  }

  /** Tears, z's, sweat and little hearts. */
  private trim(dt: number, face: Face) {
    const p = this.pose, a = this.air;
    this.tick -= dt;
    if (p.tears > 0.4) this.drop = this.drop.map((d, i) => {
      const n = d + dt * 1.15;
      if (n < 1) return n;
      const s = i ? 1 : -1; puff(a, { kind: 2, at: this.spot(s * 27, 46, 5), w: 4, h: 5, v: [s * 26, 26, 0], g: 420, life: 0.5, col: BLUE });
      return 0;
    });
    if (this.tick > 0) return;
    this.tick = 0.2;
    if (face === "sleep") { this.tick = 1.15; const s = this.spot(24, 122, 10); puff(a, { kind: 4, at: s, w: 5, h: 5, v: [13, 21, 0], life: 2.1, col: SLATE, grow: 2.6, sway: 9, a: 0.85 }); }
    else if (face === "love") { this.tick = 0.85; hearts(a, this.spot(rnd(-22, 22), 126), 1); }
    else if (face === "grit") { this.tick = 0.5; const s = rnd(0, 1) > 0.5 ? 1 : -1; puff(a, { kind: 2, at: this.spot(s * 26, 112, 6), w: 3.4, h: 4.6, v: [s * 55, 60, 0], g: 420, life: 0.55, col: BLUE }); }
    else if (face === "cool") { this.tick = 2.6; sparks(a, this.spot(18, 94, 12), 4); }
  }

  /** The drops that hang on the face, drawn with the rest of the air. */
  marks(): Sprite[] {
    const p = this.pose;
    if (p.tears < 0.15) return [];
    return this.drop.map((d, i) => {
      const s = i ? 1 : -1, k = Math.min(1, d * 4) * p.tears, y = 80 - d * d * 32, x = s * (20 + d * 7);
      return { kind: 2, at: this.spot(x, y, 4), w: 4.6 * k, h: 6.4 * k, turn: 0, col: BLUE, a: 0.95 };
    });
  }
  /** Straight to where everything is heading, for a phone that asks for no motion. */
  settle(): void {
    for (let i = 0; i < 60; i++) this.step(0.03, { still: true });
    this.act = null;
  }
  /** The top of the head in the scene. */
  top(): V3 { return onBody(this.pose, [0, 130, 0]); }
}
export { deform };
