import { wornBy } from "@/lib/duo/wear";
import { deform, KEYS, onBody, REST, toLocal, type Actor, type Bit, type Eyes, type Key, type Mouth, type P2, type Pose } from "./draw";
import type { Role, Wear } from "@/lib/duo/types";

export const FACES = ["happy", "laugh", "love", "kiss", "wink", "shock", "cry", "sad", "grumpy", "sleep", "cool", "strong", "star", "lol", "silly", "shy", "please", "yum", "dizzy"] as const;
export type Face = (typeof FACES)[number] | "calm" | "grit" | "look";
export const isFace = (x: unknown): x is Face => typeof x === "string" && ([...FACES, "calm", "grit", "look"] as string[]).includes(x);

/** The faces as they were drawn. */
export const LOOKS: Record<Face, { eyes: [Eyes, Eyes]; mouth: Mouth; brow?: "sad" | "grumpy" }> = {
  calm: { eyes: ["open", "open"], mouth: "smile" },
  look: { eyes: ["open", "open"], mouth: "o" },
  happy: { eyes: ["arc", "arc"], mouth: "smile" },
  laugh: { eyes: ["arc", "arc"], mouth: "laugh" },
  love: { eyes: ["heart", "heart"], mouth: "laugh" },
  kiss: { eyes: ["shut", "shut"], mouth: "kiss" },
  wink: { eyes: ["open", "shut"], mouth: "smile" },
  shock: { eyes: ["wide", "wide"], mouth: "o" },
  cry: { eyes: ["shut", "shut"], mouth: "sad" },
  sad: { eyes: ["open", "open"], mouth: "sad", brow: "sad" },
  grumpy: { eyes: ["open", "open"], mouth: "flat", brow: "grumpy" },
  sleep: { eyes: ["shut", "shut"], mouth: "tiny" },
  cool: { eyes: ["shades", "shades"], mouth: "smile" },
  strong: { eyes: ["arc", "arc"], mouth: "grit" },
  grit: { eyes: ["tight", "tight"], mouth: "grit" },
  star: { eyes: ["star", "star"], mouth: "laugh" },
  lol: { eyes: ["tight", "tight"], mouth: "laugh" },
  silly: { eyes: ["wide", "shut"], mouth: "tongue" },
  shy: { eyes: ["arc", "arc"], mouth: "tiny" },
  please: { eyes: ["puppy", "puppy"], mouth: "tiny", brow: "sad" },
  yum: { eyes: ["arc", "arc"], mouth: "tongue" },
  dizzy: { eyes: ["cross", "cross"], mouth: "wave" },
};

/** How quickly each part follows, and how much it wobbles when it arrives. */
const SPRING: Partial<Record<Key, [number, number]>> = {
  lean: [11, 0.6], squash: [21, 0.3], belly: [30, 1], roll: [13, 0.42], jx: [20, 0.2], px: [24, 0.2], py: [24, 0.2], fx: [15, 0.7], fy: [15, 0.7], gx: [38, 1], gy: [38, 1],
  mouth: [30, 0.4], talk: [40, 1], hair: [15, 0.16], hairUp: [17, 0.22], wide: [18, 0.5], flex: [22, 0.45], shades: [16, 0.55], blush: [9, 1], brow: [24, 0.5], size: [16, 0.6],
  aout: [15, 0.75], bout: [15, 0.75],
};
const SPEEDS = KEYS.filter((k) => k !== "x" && k !== "y").map((k) => [k, ...(SPRING[k] ?? ([19, 0.6] as const))] as const);

const PARTY = ["#ffc531", "#3f7bf6", "#ff5d4d", "#8fd0a0", "#ffd1c2"];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export type Air = Bit[];
export function add(air: Air, b: Partial<Bit> & Pick<Bit, "kind" | "x" | "y">): void {
  if (air.length < 80) air.push({ vx: 0, vy: 0, g: 0, size: 8, turn: 0, spin: 0, sway: 0, age: 0, life: 1, col: "#fff", ...b });
}
export const hearts = (air: Air, [x, y]: P2, n = 3) => { for (let i = 0; i < n; i++) add(air, { kind: "heart", x: x + rnd(-9, 9), y: y + rnd(-5, 5), vx: rnd(-18, 18), vy: -rnd(38, 70), size: rnd(6, 10), life: rnd(1, 1.7), age: -i * 0.09, sway: rnd(8, 18), col: i % 3 === 2 ? "#ff8a6b" : "#ff5d4d" }); };
export const confetti = (air: Air, [x, y]: P2, n = 24) => { for (let i = 0; i < n; i++) add(air, { kind: "paper", x, y, vx: rnd(-150, 150), vy: -rnd(120, 330), g: 420, size: rnd(5, 8), turn: rnd(0, 6), spin: rnd(-9, 9), life: rnd(1.1, 1.9), sway: 12, col: PARTY[i % 5] }); };
export const dust = (air: Air, x: number, y: number, k = 1) => { for (const s of [-1, 1]) for (let i = 0; i < 2; i++) add(air, { kind: "puff", x: x + s * 26, y: y - 3 - i * 3, vx: s * rnd(28, 60) * k, vy: -rnd(6, 20), size: 3.5 * k, life: 0.42 }); };
export const clapLines = (air: Air, [x, y]: P2) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + 0.5; add(air, { kind: "dash", x: x + Math.cos(a) * 9, y: y + Math.sin(a) * 9, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, turn: a, size: 4, life: 0.32, col: "#ffc531" }); } };
export const note = (air: Air, [x, y]: P2) => add(air, { kind: "note", x: x + rnd(-6, 6), y, vx: rnd(4, 16), vy: -rnd(26, 40), size: rnd(8, 11), life: 1.5, sway: 14, turn: rnd(-0.2, 0.2), col: Math.random() < 0.5 ? "#7a56c9" : "#ff5d4d" });
export function drift(air: Air, dt: number): void {
  for (let i = air.length - 1; i >= 0; i--) {
    const b = air[i];
    b.age += dt;
    if (b.age < 0) continue;
    if (b.age > b.life) { air.splice(i, 1); continue; }
    b.vy = Math.min(b.vy + b.g * dt, 130);
    if (b.g) b.vx *= 1 - 1.6 * dt;
    b.x += (b.vx + Math.sin(b.age * 5 + b.turn) * b.sway) * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
  }
}

// ------------------------------------------------------------------ gestures
type Move = { len: number; do: (T: Pose, t: number, me: Pea) => void; at?: [number, (me: Pea) => void][] };
const bump = (u: number) => Math.sin(Math.max(0, Math.min(1, u)) * Math.PI);
const hold = (t: number, len: number, a = 0.14, b = 0.22) => Math.max(0, Math.min(1, t / a, (len - t) / b));
const both = (T: Pose, x: number, y: number, k: number, d = 0) => { T.aout = T.bout = k; T.ax = -x - d; T.bx = x - d; T.ay = y + d * 0.6; T.by = y - d * 0.6; };
export const MOVES = {
  wave: { len: 1.5, do: (T, t) => { const k = hold(t, 1.5); T.aout = k; T.ax = -62 + Math.sin(t * 15) * 9; T.ay = -112; T.roll += 0.1 * k; } },
  nod: { len: 0.8, do: (T, t) => { const s = Math.sin(t * 15) * hold(t, 0.8); T.fy += s * 5; T.squash -= Math.max(0, s) * 0.05; } },
  shake: { len: 0.9, do: (T, t) => { T.fx += Math.sin(t * 17) * 8 * hold(t, 0.9); T.roll += Math.sin(t * 17 - 0.6) * 0.05 * hold(t, 0.9); } },
  hop: { len: 0.6, at: [[0, (me) => me.jump(24)]], do: () => {} },
  cheer: { len: 1.7, at: [[0, (me) => me.jump(40)], [0.62, (me) => me.jump(32)], [1.18, (me) => me.jump(20)]], do: (T, t) => both(T, 60, -122, hold(t, 1.7, 0.1), Math.sin(t * 19) * 5) },
  party: { len: 2, at: [[0, (me) => { me.jump(40); confetti(me.air, me.spot(0, -110)); }], [0.62, (me) => me.jump(34)], [1.2, (me) => me.jump(22)]], do: (T, t) => both(T, 60, -122, hold(t, 2, 0.1), Math.sin(t * 19) * 5) },
  giggle: { len: 1.05, do: (T, t) => { const k = hold(t, 1.05, 0.06, 0.3); T.squash += Math.sin(t * 34) * 0.055 * k; T.roll += Math.sin(t * 11) * 0.08 * k; T.fy -= 2 * k; } },
  think: { len: 2.4, do: (T, t) => { const k = hold(t, 2.4, 0.2, 0.3); T.gx += 2.6 * k; T.gy -= 3.6 * k; T.fx += 4 * k; T.fy -= 3 * k; T.roll += 0.1 * k + Math.sin(t * 3) * 0.02; } },
  yawn: { len: 2, do: (T, t) => { const k = hold(t, 2, 0.5, 0.5); T.talk = Math.max(T.talk, k * 1.25); T.squash += 0.09 * k; T.fy -= 4 * k; both(T, 58, -100, k * 0.9); }, at: [[0.2, (me) => me.close(1.4)]] },
  flexing: { len: 1.9, do: (T, t) => { const k = hold(t, 1.9), s = Math.sin(t * 9); T.flex = 1 + 0.32 * Math.max(0, s) * k; T.squash += Math.sin(t * 44) * 0.01 * k; T.roll += s * 0.05 * k; } },
  blow: { len: 1.4, at: [[0.35, (me) => hearts(me.air, me.spot(4, -68), 4)]], do: (T, t) => { const u = bump(t / 0.7); T.fx += 5 * u; T.roll += 0.12 * u; T.mouth = 1 + 0.5 * u; } },
  stomp: { len: 1.2, at: [[0.17, (me) => me.thud(1)], [0.52, (me) => me.thud(-1)], [0.87, (me) => me.thud(1)]], do: (T, t) => { const n = Math.floor(t / 0.35), u = bump(((t % 0.35) / 0.35) * 2); if (n < 3) { if (n % 2) T.fly += 12 * u; else T.fry += 12 * u; T.roll += (n % 2 ? 0.08 : -0.08) * u; } } },
  gasp: { len: 0.9, at: [[0, (me) => me.jump(14)]], do: (T, t) => { const k = hold(t, 0.9, 0.05, 0.3); T.squash += 0.08 * k; T.fy -= 4 * k; } },
  sigh: { len: 1.9, do: (T, t) => { if (t < 0.7) { T.squash += 0.07 * bump(t / 1.4); T.belly += 0.06 * bump(t / 1.4); } else { const k = hold(t - 0.7, 1.2, 0.2, 0.5); T.squash -= 0.075 * k; T.fy += 4 * k; } } },
  dizzy: { len: 2.3, do: (T, t) => { const k = hold(t, 2.3, 0.1, 0.4); T.roll += Math.sin(t * 6) * 0.22 * k; T.gx = Math.cos(t * 13) * 3.4; T.gy = Math.sin(t * 13) * 3.4; T.fx += Math.sin(t * 6 + 1) * 5 * k; } },
  dance: { len: 3.2, do: (T, t) => { const k = hold(t, 3.2, 0.2, 0.3), s = Math.sin(t * 7.2); T.roll += s * 0.18 * k; T.fx += s * 4 * k; T.squash += Math.cos(t * 14.4) * 0.06 * k; both(T, 60, -92, k, s * 14); T.fly += Math.max(0, s) * 8 * k; T.fry += Math.max(0, -s) * 8 * k; } },
  tap: { len: 2.2, do: (T, t) => { const k = hold(t, 2.2); T.fry += Math.max(0, Math.sin(t * 13)) * 5 * k; T.gx += 2.6 * k; T.gy -= 2 * k; T.roll -= 0.05 * k; } },
  shy: { len: 1.9, do: (T, t) => { const k = hold(t, 1.9, 0.2, 0.4); T.blush = 1 + 0.45 * k; T.gx -= 3 * k; T.gy += 2 * k; T.fx -= 5 * k; T.fy += 2 * k; T.roll += (-0.06 + Math.sin(t * 6) * 0.05) * k; } },
  sway: { len: 2.8, do: (T, t) => { const k = hold(t, 2.8, 0.4, 0.5); T.roll += Math.sin(t * 4.5) * 0.12 * k; T.fx += Math.sin(t * 4.5 - 0.6) * 3 * k; } },
  stretch: { len: 2.2, do: (T, t) => { const k = hold(t, 2.2, 0.5, 0.5); T.squash += 0.13 * k; T.fy -= 5 * k; T.roll += Math.sin(t * 2.8) * 0.08 * k; both(T, 46, -140, k); } },
  bounce: { len: 1.5, do: (T, t) => { const k = hold(t, 1.5, 0.15, 0.3), s = Math.abs(Math.sin(t * 8.4)); T.squash += (s - 0.5) * 0.17 * k; T.roll += Math.sin(t * 8.4) * 0.07 * k; both(T, 50, -64, k * 0.8, s * 8); } },
  wiggle: { len: 1.3, do: (T, t) => { const k = hold(t, 1.3), s = Math.sin(t * 19); T.roll += s * 0.1 * k; T.fx -= s * 4 * k; T.belly += Math.abs(s) * 0.06 * k; } },
  peek: { len: 2.4, do: (T, t) => { const k = hold(t, 2.4, 0.25, 0.3), s = t < 1.2 ? 1 : -1; T.roll += 0.24 * s * k; T.fx += 6 * s * k; T.gx = 3.4 * s * k; T.squash -= 0.05 * k; } },
  hum: { len: 3, at: [0.2, 0.9, 1.6, 2.3].map((w) => [w, (me: Pea) => note(me.air, me.spot(30, -112))] as [number, (me: Pea) => void]), do: (T, t) => { const k = hold(t, 3, 0.3, 0.4), s = Math.sin(t * 6.3); T.roll += s * 0.11 * k; T.fy += Math.abs(s) * 4 * k; T.fly += Math.max(0, s) * 6 * k; } },
  tip: { len: 1.5, do: (T, t) => { const k = hold(t, 1.5, 0.25, 0.35); T.bout = k; T.bx = 38; T.by = -128 - bump((t - 0.4) / 0.6) * 12; T.hairUp += bump((t - 0.4) / 0.6) * 0.5; T.fy += 4 * bump((t - 0.4) / 0.6); T.roll += 0.06 * k; } },
  clap: { len: 1.5, do: (T, t) => { const k = hold(t, 1.5, 0.1), s = Math.abs(Math.sin(t * 12)); T.aout = T.bout = k; T.ax = -10 - s * 26; T.bx = 10 + s * 26; T.ay = T.by = -52; T.squash += (0.5 - s) * 0.05 * k; } },
  push: { len: 0.8, do: (T, t) => { const k = hold(t, 0.8, 0.1, 0.3); T.roll += 0.3 * k; T.fx += 5 * k; T.bout = k; T.bx = 76; T.by = -62; } },
} satisfies Record<string, Move>;
export type MoveName = keyof typeof MOVES;
const ENTER: Partial<Record<Face, MoveName>> = { laugh: "giggle", love: "sway", kiss: "blow", shock: "gasp", grumpy: "stomp", strong: "flexing", happy: "hop", cool: "nod", sad: "sigh", star: "cheer", lol: "giggle", silly: "wiggle", shy: "shy", please: "sway", yum: "nod", dizzy: "dizzy" };
const AGAIN: Partial<Record<Face, [MoveName, number]>> = { laugh: ["giggle", 2.6], love: ["sway", 3.6], kiss: ["blow", 3], grumpy: ["stomp", 6], strong: ["flexing", 2.8], sad: ["sigh", 5], happy: ["sway", 5.5], star: ["bounce", 3], lol: ["giggle", 1.9], silly: ["wiggle", 2.6], shy: ["shy", 3.4], please: ["sway", 3.6], yum: ["nod", 3.4], dizzy: ["dizzy", 3] };
/** What one of them gets up to when nothing is going on, and what its clothes put into its head. */
const IDLE: MoveName[] = ["stretch", "bounce", "wiggle", "peek", "think", "sway", "tap", "yawn"];
const WITH: Partial<Record<string, MoveName>> = { phones: "hum", tophat: "tip", sunhat: "tip", wizard: "tip", cap: "tip", crown: "tip", cape: "flexing", tutu: "dance", kit: "bounce", medal: "flexing", halo: "sway", frog: "hop", bunny: "hop", chick: "nod", beret: "tip", bell: "shake", bee: "wiggle", wings: "bounce", camera: "peek", pyjamas: "yawn", patch: "stomp", sprout: "sway" };

const G = 1500;
export type PeaOptions = { legs?: boolean; face?: Face; look?: number; air?: Air; flip?: 1 | -1; x?: number; y?: number;
  /** Opens its eyes now and then between smiles, so a happy one can still look around and blink. */
  moody?: boolean;
  /** 1 is the size of the drawing. */
  size?: number };

/** One of them, alive. Feelings and gestures set where the drawing wants to be; springs take it there. */
export class Pea implements Actor {
  pose: Pose = { ...REST };
  flip: 1 | -1;
  legs: boolean;
  dim = 1;
  pokeAt: P2 = [0, -70];
  eyes: [Eyes, Eyes]; lids: [number, number] = [1, 1]; mouthKind: Mouth; browKind: "sad" | "grumpy" | null = null;
  extra: "cry" | "sleep" | "lol" | null = null; arms: "none" | "flex" | "pull" = "none";
  clock = 0;
  /** Tried on in the wardrobe. Null: what this one really has on. */
  dress: Wear | null = null;
  /** Finds something to do by itself: one that stands alone, whole, with nobody to play with. */
  idles = false;
  air: Air;
  face: Face;
  /** Where the eyes rest, in the units of the drawing: 3 is towards its front. */
  look: number;
  /** The ground it stands on. */
  ground: number;
  base: Partial<Pose> = {};
  size: number;
  pulling = false;
  moody: boolean;
  target: { at: P2; until: number } | null = null;
  time = Math.random() * 50;

  private v = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<Key, number>;
  private T: Pose = { ...REST };
  private act: { m: Move; t: number; done: number } | null = null;
  private then: MoveName[] = [];
  private mood: { face: Face; until: number } | null = null;
  private drawn: Face;
  private swap = 0; // eyes squeeze shut, change, and open again
  private blink = rnd(0.8, 2.6);
  private shutFor = 0;
  private glance = { x: 0, y: 0, until: 0 };
  private stand = { side: 1, until: 0 };
  private vy = 0;
  private wait = -1;
  private power = 0;
  private again: number;
  private eased = 0;
  private tick = 0;
  private walk: { to: number; pace: number } | null = null;
  private pull: P2 | null = null;
  private pokes: number[] = [];
  private talkTill = 0;
  private rub = { last: 0, way: 0, n: 0, until: 0 };

  constructor(readonly role: Role, o: PeaOptions = {}) {
    this.legs = o.legs ?? true; this.moody = o.moody ?? false;
    this.face = this.drawn = o.face ?? "calm";
    this.look = o.look ?? 0;
    this.air = o.air ?? [];
    this.flip = o.flip ?? 1;
    this.ground = o.y ?? 0;
    this.size = this.pose.size = o.size ?? 1;
    this.pose.x = o.x ?? 0; this.pose.y = this.ground; this.pose.gx = this.look;
    this.eyes = [...LOOKS[this.face].eyes]; this.mouthKind = LOOKS[this.face].mouth;
    this.wear(this.face);
    this.again = this.time + rnd(1.2, 2.6);
  }
  private wear(f: Face) {
    const l = LOOKS[f];
    this.drawn = f;
    this.eyes = [...l.eyes]; this.mouthKind = l.mouth; this.browKind = l.brow ?? null;
    this.extra = f === "cry" || f === "sleep" || f === "lol" ? f : null;
    this.arms = this.pulling ? "pull" : f === "strong" ? "flex" : "none";
  }

  get now(): Face { return this.mood && this.mood.until > this.time ? this.mood.face : this.face; }
  get busy(): boolean { return !!this.act || !!this.walk || !!this.pull || this.swap > 0 || this.pose.y < this.ground - 0.1 || Math.abs(this.v.squash) > 0.14 || Math.abs(this.v.roll) > 0.14; }
  get gesturing(): boolean { return !!this.act; }
  get walking(): boolean { return !!this.walk; }
  get touched(): boolean { return !!this.pull; }

  setFace(f: Face): void {
    if (f === this.face) return;
    this.face = f;
    if (!this.mood || this.mood.until < this.time) this.enter(f);
  }
  feel(f: Face, secs = 1.6, enter = true): void {
    const was = this.now;
    this.mood = { face: f, until: this.time + secs };
    if (enter && was !== f) this.enter(f);
  }
  private enter(f: Face) {
    const m = ENTER[f];
    if (m) this.do(m); else this.v.squash += 1.1;
    this.again = this.time + (AGAIN[f]?.[1] ?? 5);
  }
  rest(look: number): void { this.look = look; }
  wakeUp(): void { this.mood = null; }
  do(...names: MoveName[]): void { this.then = names.slice(1); this.begin(names[0]); }
  private whim(): MoveName {
    const on = this.dress ?? wornBy(this.role), its = [on.hat, on.neck, on.body, on.face].flatMap((x) => (x && WITH[x]) || []);
    return its.length && Math.random() < 0.45 ? its[Math.floor(Math.random() * its.length)] : IDLE[Math.floor(Math.random() * IDLE.length)];
  }
  private begin(name: MoveName) { this.act = { m: MOVES[name], t: 0, done: 0 }; }
  jump(h: number): void { if (this.wait >= 0) return; this.power = Math.sqrt(2 * G * h); this.wait = 0.085; }
  thud(s: number): void { this.v.squash -= 2; this.v.roll += s * 0.4; if (this.legs) dust(this.air, this.pose.x, this.ground, 0.7); }
  go(x: number, pace = 120): void { this.walk = { to: x, pace }; }
  see(at: P2, secs = 1.4): void { this.target = { at, until: this.time + secs }; }
  talk(secs: number): void { this.talkTill = this.time + secs; }
  close(secs: number): void { this.shutFor = Math.max(this.shutFor, secs); }
  /** Knocked, in its own direction: positive from behind. */
  bump(d: number, dy = 0): void { this.v.roll += d * 2; this.v.squash += dy - Math.abs(d) * 1.4; this.v.jx += d * 150; }
  spot(x: number, y: number): P2 { return onBody(this, [x, y]); }
  top(): P2 { return onBody(this, [0, -134]); }

  // --------------------------------------------------------------- touch
  hit(x: number, y: number): boolean { const [lx, ly] = toLocal(this, [x, y]); return Math.abs(lx) < 54 && ly < 6 && ly > -156; }
  press(x: number, y: number): "poke" | "tickle" | "dizzy" {
    const [lx, ly] = toLocal(this, [x, y]);
    this.pokeAt = [Math.max(-38, Math.min(38, lx)), Math.max(-122, Math.min(-18, ly))];
    this.pull = [0, 0];
    this.v.squash -= 2.1; this.v.roll += (lx / 40) * -0.9; this.v.px -= Math.sign(lx || 1) * 125;
    this.pokes = [...this.pokes.filter((t) => this.time - t < 3.2), this.time];
    const n = this.pokes.length;
    if (n >= 8) { this.pokes = []; this.feel("shock", 2.4, false); this.do("dizzy"); return "dizzy"; }
    if (n >= 3) { this.feel("laugh", 1.7, false); this.do("giggle"); return "tickle"; }
    if (this.now === "sleep") { this.feel("shock", 1.2); return "poke"; }
    this.feel(Math.random() < 0.5 ? "happy" : "laugh", 1.2, false);
    return "poke";
  }
  drag(dx: number, dy: number): "pet" | null {
    if (!this.pull) return null;
    const l = Math.hypot(dx, dy) || 1, far = 25 * Math.tanh(l / 40);
    this.pull = [((dx * this.flip) / l) * far, (dy / l) * far];
    const way = Math.sign(dx - this.rub.last);
    if (Math.abs(dx - this.rub.last) > 9) { if (way !== this.rub.way) { this.rub.way = way; this.rub.n++; } this.rub.last = dx; }
    if (this.rub.n >= 4 && this.time > this.rub.until) { this.rub.until = this.time + 1.1; this.feel("love", 2, false); hearts(this.air, this.spot(0, -128)); return "pet"; }
    return null;
  }
  release(): void {
    if (!this.pull) return;
    const [x, y] = this.pull;
    if (Math.hypot(x, y) > 13) { this.v.squash -= y * 0.09; this.v.roll -= x * 0.06; this.v.jx -= x * 9; }
    this.pull = null; this.rub = { last: 0, way: 0, n: 0, until: this.rub.until };
  }

  // --------------------------------------------------------------- each frame
  step(dt: number): void {
    const { pose: p, v, T } = this;
    this.time += dt; this.clock += dt;
    const t = this.time;
    if (this.moody && this.face === "happy" && (!this.mood || this.mood.until < t)) {
      if (!this.eased) this.eased = t + rnd(1.6, 3);
      else if (t > this.eased) { this.feel("calm", rnd(3.5, 6), false); this.eased = 0; }
    }
    const face = this.now;
    // A change of face happens behind closed eyes, so the drawing never blends into something it isn't.
    if (face !== this.drawn && this.swap <= 0) this.swap = 0.13;
    if (this.swap > 0) { const was = this.swap; this.swap -= dt; if (was > 0.065 && this.swap <= 0.065) { this.wear(face); p.mouth = 0.45; p.brow = 0; p.wide = 0.5; if (face === "cool") p.shades = 0; } }
    if (this.pulling !== (this.arms === "pull")) this.arms = this.pulling ? "pull" : face === "strong" ? "flex" : "none";

    Object.assign(T, REST, this.base);
    T.size *= this.size;
    T.x = p.x; T.y = p.y;
    // hands wait where they were last, just hidden
    if (!(this.base.aout ?? 0)) { T.ax = p.ax; T.ay = p.ay; } if (!(this.base.bout ?? 0)) { T.bx = p.bx; T.by = p.by; }

    // Breathing: the whole body fills and sinks, the belly most.
    const deep = face === "sleep" ? 1.75 : face === "shock" ? 0.6 : 1, b = Math.sin(t * (face === "sleep" ? 1.7 : 2.5));
    T.squash += b * 0.032 * deep; T.belly += b * 0.036 * deep; T.fy -= b * 1.3 * deep;
    // Weight moves from one foot to the other.
    if (t > this.stand.until) this.stand = { side: -this.stand.side, until: t + rnd(2.4, 4.8) };
    T.roll += this.stand.side * 0.032 + Math.sin(t * 0.9) * 0.016;
    if (face === "cry") { const s = Math.max(0, Math.sin(t * 8)); T.squash += s * 0.04; T.fy += 2 - s * 2; }
    if (face === "sad") { T.squash -= 0.03; T.fy += 2; T.gy += 2; }
    if (face === "sleep") { T.roll += Math.sin(t * 0.75) * 0.05; T.fy += 2; }
    if (face === "grit") { T.squash += Math.sin(t * 42) * 0.01; T.roll += Math.sin(t * 5.5) * 0.028; }
    if (face === "shy") { T.blush = 1.5; T.fy += 2; }
    if (face === "please") { T.wide = 1 + Math.sin(t * 5) * 0.05; T.gy -= 1.5; T.fy -= 2; }
    if (face === "star") T.wide = 1 + Math.sin(t * 8) * 0.1;
    if (face === "love") T.wide = 1 + Math.sin(t * 7) * 0.12;
    if (this.talkTill > t) T.talk = Math.max(0, Math.sin(t * 17) * 0.6 + Math.sin(t * 11.3) * 0.5) + 0.1;

    // Where it looks.
    const open = this.eyes[0] === "open" || this.eyes[0] === "wide";
    T.gx += this.look; T.fx += this.look * 0.35;
    if (this.target && this.target.until > t) {
      const [lx, ly] = toLocal(this, this.target.at), dx = Math.max(-1, Math.min(1, lx / 130)), dy = Math.max(-1, Math.min(1, (ly + 88) / 130));
      T.gx = dx * 3.4; T.gy = dy * 3.6; T.fx = dx * 6; T.fy += dy * 4; T.roll += dx * 0.05;
    } else if (face !== "sleep") {
      if (t > this.glance.until) {
        const far = Math.random() < 0.4;
        this.glance = { x: far ? rnd(-3.4, 3.4) : 0, y: far ? rnd(-2.6, 1.6) : 0, until: t + (far ? rnd(0.7, 1.5) : rnd(1.2, 3)) };
      }
      if (this.glance.x || this.glance.y) { T.gx = this.glance.x; T.gy += this.glance.y; T.fx += this.glance.x * 1.1 - this.look * 0.35; T.fy += this.glance.y * 0.6; }
    }

    if (this.act) {
      const a = this.act, { m } = a;
      a.t += dt;
      m.at?.forEach(([when, fn], i) => { if (a.t >= when && !(a.done & (1 << i))) { a.done |= 1 << i; fn(this); } });
      if (a.t >= m.len) { this.act = null; const n = this.then.shift(); if (n) this.begin(n); } else m.do(T, a.t, this);
    } else if (t > this.again) { const r = AGAIN[face]; this.again = t + (r ? r[1] + rnd(0, 1.4) : rnd(6, 11));
      if (r) this.begin(r[0]);
      else if (this.idles && face === "calm" && !this.pulling && !this.walk && !this.pull && !Object.keys(this.base).length) this.begin(this.whim());
    }

    if (this.walk) {
      const d = this.walk.to - p.x, s = Math.sign(d), left = Math.abs(d), front = s * this.flip;
      if (left < 1.2) this.walk = null;
      else {
        const step = Math.min(left, Math.min(this.walk.pace, 40 + left * 5) * dt), k = t * 14, n = Math.sin(k), c = Math.cos(k);
        p.x += s * step; T.x = p.x; v.jx -= front * step * 7;
        T.fx += front * 5; T.gx = front * 3; T.roll += c * 0.08 + front * 0.05; T.squash += Math.abs(n) * 0.05 - 0.02;
        T.fly += Math.max(0, n) * 9; T.fry += Math.max(0, -n) * 9; T.flx += c * 6 * front; T.frx -= c * 6 * front;
      }
    }

    if (this.wait >= 0) { this.wait -= dt; T.squash -= 0.2; if (this.wait < 0) { this.vy = this.power; v.squash += 3.2; } }
    if (this.vy !== 0 || p.y < this.ground) {
      this.vy -= G * dt; p.y -= this.vy * dt;
      const h = Math.min(1, (this.ground - p.y) / 14); T.flx -= 3 * h; T.frx += 3 * h; T.fly -= 3 * h; T.fry -= 3 * h;
      if (p.y >= this.ground) { p.y = this.ground; const hard = -this.vy; this.vy = 0; v.squash -= hard * 0.0115; if (this.legs && hard > 200) dust(this.air, p.x, this.ground, hard / 330); }
    }
    if (this.pull) { [T.px, T.py] = this.pull; T.roll += this.pull[0] * 0.007; T.squash -= this.pull[1] * 0.0045; }

    T.hair += Math.max(-0.6, Math.min(0.6, -v.roll * 0.16 - v.fx * 0.004)); T.hairUp += Math.max(-0.35, Math.min(0.35, this.vy * -0.0008 - v.squash * 0.05));
    const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n;
    for (const [k, w, z] of SPEEDS) {
      let x = p[k], q = v[k];
      for (let i = 0; i < n; i++) { q += (w * w * (T[k] - x) - 2 * z * w * q) * h; x += q * h; }
      p[k] = x; v[k] = q;
    }
    p.squash = Math.max(-0.4, Math.min(0.38, p.squash));

    // Lids: a blink, a change of face, or a jolt.
    if (open && this.swap <= 0 && (this.blink -= dt) < 0) { this.shutFor = Math.max(this.shutFor, 0.09); this.blink = Math.random() < 0.2 ? 0.24 : rnd(1.6, 4.2); }
    this.shutFor -= dt;
    const to = (i: number) => { const e = this.eyes[i]; return this.swap > 0 || (this.shutFor > 0 && e !== "shades" && e !== "shut") ? 0.08 : 1; };
    this.lids = this.lids.map((x, i) => x + (to(i) - x) * Math.min(1, dt * (to(i) < 1 ? 48 : 26))) as [number, number];

    this.tick -= dt;
    if (this.tick < 0) {
      this.tick = 0.9;
      if (face === "love") hearts(this.air, this.spot(rnd(-22, 22), -128), 1);
      if (face === "grit") { const s = rnd(0, 1) > 0.5 ? 1 : -1; this.tick = 0.7; const at = this.spot(s * 34, -118); add(this.air, { kind: "dash", x: at[0], y: at[1], vx: s * 34, vy: -34, turn: -s * 0.8, size: 3.5, life: 0.35, col: "#7cc3f7" }); }
    }
  }
}
export { deform };
