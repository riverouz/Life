import type { Role, Wear } from "@/lib/duo/types";
import { asleepIn, pieceOf, wornBy, type Bit as Cut, type Piece } from "@/lib/duo/wear";

/**
 * The same flat drawing as `BeanShape`, line for line, but able to bend: the outline goes through
 * `deform`, so a breath, a poke or a jump moves the drawing itself. Same axes as the drawing:
 * feet at (0,0), up is negative, and each of them faces its own +x.
 */
export type P2 = [number, number];
export const INK = "#1b2445", RED = "#ff5d4d";
export const SKIN: Record<Role, [string, string]> = { bride: ["#ffc531", "#f0a500"], groom: ["#3f7bf6", "#2456c9"] };
const HEART = "M0 6C-7 1-10-2-10-6A5 5 0 0 1 0-8 5 5 0 0 1 10-6C10-2 7 1 0 6Z";

/** Shared with the still drawing. */
export const STAR = "M0-11L3-3.5 11-3.3 4.7 1.6 7 9.3 0 4.9-7 9.3-4.7 1.6-11-3.3-3-3.5Z", TONGUE = "M-6-65.5h13v5q0 7-6.5 7t-6.5-7Z", TEAR = "M0 0q-7 13 0 17 8-4 0-17Z";

/** Every movable part, at rest. At rest the drawing is the original one. */
export const REST = {
  x: 0, y: 0, lean: 0, size: 1,
  squash: 0, belly: 0, roll: 0, jx: 0, px: 0, py: 0,
  /** The face slides over the body when it turns or nods. */
  fx: 0, fy: 0, gx: 0, gy: 0, wide: 1, mouth: 1, talk: 0, blush: 1, brow: 1,
  hair: 0, hairUp: 1,
  /** Hands, behind the body until `out` brings them forward: a towards its back, b towards its front. */
  ax: -52, ay: -58, aout: 0, bx: 52, by: -58, bout: 0,
  flx: 0, fly: 0, frx: 0, fry: 0, flex: 1, shades: 1,
};
export type Pose = typeof REST;
export type Key = keyof Pose;
export const KEYS = Object.keys(REST) as Key[];

type Seg = { m: P2; c: [P2, P2, P2][] };
/** Reads the few path commands the outlines use, and cuts each curve in two so it bends evenly. */
export function outline(d: string): Seg[] {
  const out: Seg[] = [];
  const parts = d.match(/[a-zA-Z][^a-zA-Z]*/g) ?? [];
  let at: P2 = [0, 0], last: P2 = [0, 0];
  const cut = (a: P2, b: P2, c: P2, e: P2) => {
    const mid = (p: P2, q: P2): P2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const ab = mid(a, b), bc = mid(b, c), ce = mid(c, e), l = mid(ab, bc), r = mid(bc, ce), m = mid(l, r);
    out[out.length - 1].c.push([ab, l, m], [r, ce, e]);
    at = e; last = c;
  };
  for (const part of parts) {
    const n = (part.slice(1).match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number), k = part[0];
    if (k === "M") { at = last = [n[0], n[1]]; out.push({ m: at, c: [] }); }
    else if (k === "C") for (let i = 0; i < n.length; i += 6) cut(at, [n[i], n[i + 1]], [n[i + 2], n[i + 3]], [n[i + 4], n[i + 5]]);
    else if (k === "S") for (let i = 0; i < n.length; i += 4) cut(at, [2 * at[0] - last[0], 2 * at[1] - last[1]], [n[i], n[i + 1]], [n[i + 2], n[i + 3]]);
    else if (k === "q" || k === "Q") for (let i = 0; i < n.length; i += 4) {
      const o: P2 = k === "q" ? at : [0, 0], s = at, q: P2 = [n[i] + o[0], n[i + 1] + o[1]], e: P2 = [n[i + 2] + o[0], n[i + 3] + o[1]];
      cut(s, [s[0] + (2 / 3) * (q[0] - s[0]), s[1] + (2 / 3) * (q[1] - s[1])], [e[0] + (2 / 3) * (q[0] - e[0]), e[1] + (2 / 3) * (q[1] - e[1])], e);
    }
  }
  return out;
}
const BODY = outline("M-46-54C-48-104-30-130 0-130S48-104 46-54C45-22 30-10 0-10S-45-22-46-54Z");
const SHADE = outline("M-46-54C-45-22-30-10 0-10S45-22 46-54C38-30 24-24 0-24S-38-30-46-54Z");
const HAIR: Record<Role, Seg[][]> = {
  bride: [outline("M-4-128q-16-20-2-26 12 2 6 26Z"), outline("M0-128q14-18 24-8-2 12-24 8Z")],
  groom: [outline("M-22-124q6-16 16-6 6-16 14-3 12-9 14 8-20-9-44 1Z")],
};
const FLEX = [outline("M-42-56q-20-2-20-20 0-10 8-12"), outline("M42-56q20-2 20-20 0-10-8-12")];
const PULL = [outline("M34-50Q48-44 56-52"), outline("M30-40Q44-32 58-40")];

export type Eyes = "open" | "arc" | "shut" | "tight" | "heart" | "wide" | "shades" | "star" | "puppy" | "cross";
export type Mouth = "smile" | "laugh" | "o" | "sad" | "flat" | "tiny" | "kiss" | "grit" | "tongue" | "wave";
export type Actor = {
  role: Role; pose: Pose; flip: 1 | -1; legs: boolean; pokeAt: P2;
  eyes: [Eyes, Eyes]; lids: [number, number]; mouthKind: Mouth; browKind: "sad" | "grumpy" | null;
  extra: "cry" | "sleep" | "lol" | null; arms: "none" | "flex" | "pull"; clock: number; dim: number;
  /** Tried on, in place of what this one has on. */
  dress?: Wear | null;
};

export const widthOf = (squash: number) => 1 / Math.sqrt(Math.max(0.35, 1 + squash));
export function deform(p: Pose, v: P2, poke: P2): P2 {
  let [x, y] = v;
  const h = -y, t = Math.max(0, Math.min(1.35, h / 130)), k = Math.exp(-((x - poke[0]) ** 2 + (y - poke[1]) ** 2) / 520);
  x += p.px * k; y += p.py * k;
  x *= widthOf(p.squash) * (1 + p.belly * Math.exp(-(((h - 46) / 34) ** 2)));
  y *= 1 + p.squash;
  const a = p.roll * t;
  return [x * Math.cos(a) + 65 * p.roll * t * t + p.jx * t * t, y + x * Math.sin(a) + 11 * p.roll * p.roll * t * t * t];
}
/** From the drawing to the scene. */
export function toScene(a: Pick<Actor, "pose" | "flip">, v: P2): P2 {
  const p = a.pose, x = v[0] * p.size, y = v[1] * p.size, c = Math.cos(p.lean), s = Math.sin(p.lean);
  return [p.x + a.flip * (x * c - y * s), p.y + x * s + y * c];
}
export function toLocal(a: Pick<Actor, "pose" | "flip">, v: P2): P2 {
  const p = a.pose, x = (v[0] - p.x) * a.flip, y = v[1] - p.y, c = Math.cos(p.lean), s = Math.sin(p.lean);
  return [(x * c + y * s) / p.size, (y * c - x * s) / p.size];
}
export const onBody = (a: Actor, v: P2): P2 => toScene(a, deform(a.pose, v, a.pokeAt));
/** Where the end of an arm is: -1 the one at its back, 1 the one at its front. The same sum as in `drawPea`. */
export function handOf(a: Actor, side: -1 | 1): P2 {
  const p = a.pose, s = deform(p, [side * 30, -58], a.pokeAt), [x, y, out] = side < 0 ? [p.ax, p.ay, p.aout] : [p.bx, p.by, p.bout];
  return toScene(a, [s[0] + (x - s[0]) * out, s[1] + (y - s[1]) * out]);
}
/** An arm laid over the body, for what is held in front of it: from the shoulder to a spot in the scene. */
export function armOver(g: Ctx, a: Actor, side: -1 | 1, to: P2, bow = 9): void {
  const s = onBody(a, [side * 37, -55]), k = a.pose.size;
  g.save();
  g.lineCap = "round"; g.lineWidth = 12 * k; g.strokeStyle = SKIN[a.role][1];
  g.beginPath(); g.moveTo(s[0], s[1]); g.quadraticCurveTo((s[0] + to[0]) / 2 + side * a.flip * bow, (s[1] + to[1]) / 2 + 9, to[0], to[1]); g.stroke();
  g.restore();
}

type Ctx = CanvasRenderingContext2D;
const paths = new Map<string, Path2D>();
const soft = new Map<string, Seg[]>();
const cloth = (d: string) => { let o = soft.get(d); if (!o) soft.set(d, (o = outline(d))); return o; };
export const path = (d: string) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };

export function drawPea(g: Ctx, a: Actor): void {
  const p = a.pose, [body, shade] = SKIN[a.role];
  const bend = (v: P2) => deform(p, v, a.pokeAt);
  const trace = (segs: Seg[], via: (v: P2) => P2 = bend) => {
    g.beginPath();
    for (const s of segs) {
      const m = via(s.m);
      g.moveTo(m[0], m[1]);
      for (const [b, c, e] of s.c) { const [q, r, z] = [via(b), via(c), via(e)]; g.bezierCurveTo(q[0], q[1], r[0], r[1], z[0], z[1]); }
    }
  };
  const stroke = (w: number, col = INK) => { g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
  g.save();
  g.globalAlpha *= a.dim;
  g.translate(p.x, p.y);
  g.scale(a.flip * p.size, p.size);
  g.rotate(p.lean);
  g.lineCap = "round"; g.lineJoin = "round";

  const own = a.dress ?? wornBy(a.role), on = a.extra === "sleep" ? asleepIn(own) : own;
  const hat = pieceOf(on.hat), specs = pieceOf(on.face), neck = pieceOf(on.neck), top = pieceOf(on.body);
  const wide = widthOf(p.squash) * (1 + p.belly * 0.4), high = 1 + p.squash;
  const ink = ([, col, w]: Cut, d?: Path2D) => {
    if (w) { g.lineWidth = w; g.strokeStyle = col; if (d) g.stroke(d); else g.stroke(); } else { g.fillStyle = col; if (d) g.fill(d); else g.fill(); }
  };
  /** Clothes: soft ones bend with the body, the rest ride on it as one piece, held at (0, y). */
  const lay = (bits: readonly Cut[] | undefined, y: number, turn = 0, lift = 0, slide = 0) => {
    if (!bits) return;
    const at = bend([p.fx * slide, y + p.fy * slide]);
    g.save();
    g.translate(at[0], at[1] - lift); g.rotate((p.roll * -y) / 130 + turn); g.scale(wide, high); g.translate(0, -y);
    for (const b of bits) ink(b, path(b[0]));
    g.restore();
  };
  const put_on = (c: Piece | undefined, y: number) => { if (c?.soft) for (const b of c.bits) { trace(cloth(b[0])); ink(b); } else lay(c?.bits, y); };
  // What hangs behind follows late, like the hair.
  lay(hat?.back, -118, p.hair * 0.12); lay(top?.back, -56, p.hair * 0.14);

  // a hand that isn't in front grows out from behind the body
  for (const [x, y, out, side] of [[p.ax, p.ay, p.aout, -1], [p.bx, p.by, p.bout, 1]] as const) {
    if (out < 0.03) continue;
    const s = bend([side * 30, -58]), h: P2 = [s[0] + (x - s[0]) * out, s[1] + (y - s[1]) * out];
    const e: P2 = [(s[0] + h[0]) / 2 + side * 9 * out, (s[1] + h[1]) / 2 + 7 * out];
    g.beginPath(); g.moveTo(s[0], s[1]); g.quadraticCurveTo(e[0], e[1], h[0], h[1]); stroke(12, shade);
  }
  if (a.legs) {
    g.beginPath();
    for (const s of [-1, 1]) {
      const hip = bend([s * 18, -14]), fx = s < 0 ? p.flx : p.frx, fy = s < 0 ? p.fly : p.fry;
      g.moveTo(hip[0], Math.min(hip[1], -5 - fy)); g.lineTo(s * 18 + fx, -3 - fy); g.lineTo(s * 27 + fx, -3 - fy);
    }
    stroke(7);
  }
  trace(BODY); g.fillStyle = body; g.fill();
  trace(SHADE); g.fillStyle = shade; g.fill();
  put_on(top, -32); put_on(neck, -44);
  const root = a.role === "bride" ? -128 : -122;
  if (!hat?.tops) HAIR[a.role].forEach((s, i) => {
    trace(s, ([x, y]) => { const up = Math.max(0, root - y); return bend([x + p.hair * up * (i ? 1.25 : 1), root + (y - root) * p.hairUp]); });
    g.fillStyle = shade; g.fill();
  });

  // A hat hops off the head a little when they land or leap.
  lay(hat?.bits, -116, p.hair * 0.09, Math.max(0, (p.hairUp - 1) * 34), 0.3);

  // The face rides on the body: each piece keeps its own drawing and is only moved, turned and squeezed.
  const w = wide, tall = high;
  const put = (x: number, y: number, k: number, draw: () => void, sx = 1, sy = 1) => {
    const at = bend([x + p.fx * k, y + p.fy * k]);
    g.save();
    g.translate(at[0], at[1]); g.rotate((p.roll * -y) / 130); g.scale(w * sx, tall * sy); g.translate(-x, -y);
    draw();
    g.restore();
  };
  g.globalAlpha *= 0.75;
  g.fillStyle = "#ff8a6b";
  for (const x of [-31, 33]) put(x, -72, 0.8, () => { g.beginPath(); g.arc(x, -72, 6 * p.blush, 0, 7); g.fill(); });
  g.globalAlpha /= 0.75;

  if (a.eyes[0] === "shades") put(0, -97 - (1 - p.shades) * 46, 1, () => { g.fillStyle = INK; g.fill(path("M-30-97h60v5h-3q-1 14-12 14t-13-14h-4q-2 14-13 14t-12-14h-3Z")); });
  else [-15, 17].forEach((x, i) => put(x, -88, 1, () => {
    const kind = a.eyes[i];
    g.beginPath();
    if (a.lids[i] < 0.3) { g.moveTo(x - 7.5, -87.5); g.quadraticCurveTo(x, -84.5, x + 7.5, -87.5); stroke(4); }
    else if (kind === "arc") { g.moveTo(x - 8, -85); g.quadraticCurveTo(x, -96, x + 8, -85); stroke(4); }
    else if (kind === "shut") { g.moveTo(x - 8, -90); g.quadraticCurveTo(x, -81, x + 8, -90); stroke(4); }
    else if (kind === "tight") { const s = x < 0 ? 1 : -1; g.moveTo(x - 6 * s, -94); g.lineTo(x + 6 * s, -88); g.lineTo(x - 6 * s, -82); stroke(4); }
    else if (kind === "heart") { g.save(); g.translate(x, -86); g.scale(p.wide, p.wide); g.fillStyle = RED; g.fill(path(HEART)); g.restore(); }
    else if (kind === "star") { g.save(); g.translate(x, -87); g.scale(p.wide * 1.1, p.wide * 1.1); g.fillStyle = "#fff"; g.lineWidth = 3; g.strokeStyle = "#ff9f2e"; g.fill(path(STAR)); g.stroke(path(STAR)); g.restore(); }
    else if (kind === "cross") { g.moveTo(x - 7, -95); g.lineTo(x + 7, -81); g.moveTo(x + 7, -95); g.lineTo(x - 7, -81); stroke(4); }
    else if (kind === "puppy") {
      g.arc(x, -88, 12, 0, 7); g.fillStyle = "#fff"; g.fill();
      g.beginPath(); g.arc(x + p.gx * 0.4, -87 + p.gy * 0.4, 9 * p.wide, 0, 7); g.fillStyle = INK; g.fill();
      g.beginPath(); g.arc(x + 3.5, -91.5, 3.4, 0, 7); g.arc(x - 3, -83.5, 1.8, 0, 7); g.fillStyle = "#fff"; g.fill();
    }
    else {
      const big = kind === "wide";
      if (big) g.arc(x, -88, 11.5, 0, 7); else g.ellipse(x, -88, 8.5, 10.5, 0, 0, 7);
      g.fillStyle = "#fff"; g.fill();
      g.beginPath(); g.arc(x + Math.max(-3.4, Math.min(3.4, p.gx)), (big ? -88 : -87) + Math.max(-4, Math.min(4, p.gy)), big ? 4 : 5, 0, 7); g.fillStyle = INK; g.fill();
    }
  }, 1, a.lids[i] < 0.3 ? 1 : a.lids[i]));

  if (a.browKind && p.brow > 0.05) put(1, -104, 1, () => {
    const sad = a.browKind === "sad", d = (1 - p.brow) * 6;
    g.beginPath();
    if (sad) { g.moveTo(-24, -103 - d); g.lineTo(-10, -108 - d); g.moveTo(26, -103 - d); g.lineTo(12, -108 - d); }
    else { g.moveTo(-25, -107 - d); g.lineTo(-10, -101 - d); g.moveTo(27, -107 - d); g.lineTo(12, -101 - d); }
    stroke(4);
  });

  const m = a.mouthKind, my = { laugh: -67, grit: -70, o: -66, sad: -66, flat: -66, tiny: -65, kiss: -65, smile: -68, tongue: -66, wave: -66 }[m];
  put(0, my, 1, () => {
    if (p.talk > 0.08) { g.beginPath(); g.ellipse(0, -66, 6 + p.talk * 1.5, 1.8 + p.talk * 6, 0, 0, 7); g.fillStyle = INK; g.fill(); return; }
    g.beginPath();
    if (m === "laugh") { g.fillStyle = INK; g.fill(path("M-13-74h26q-2 17-13 17t-13-17Z")); g.fillStyle = "#ff6b6b"; g.fill(path("M-6-60q6-6 12 0-6 5-12 0Z")); }
    else if (m === "grit") { g.roundRect(-13, -76, 26, 11, 5); g.fillStyle = "#fff"; g.fill(); stroke(3.5); g.beginPath(); g.moveTo(-4, -76); g.lineTo(-4, -65); g.moveTo(5, -76); g.lineTo(5, -65); g.lineCap = "butt"; stroke(2.5); g.lineCap = "round"; }
    else if (m === "o") { g.ellipse(0, -66, 6, 8, 0, 0, 7); g.fillStyle = INK; g.fill(); }
    else if (m === "kiss") { g.translate(2, -65); g.scale(0.75, 0.75); g.fillStyle = RED; g.fill(path(HEART)); }
    else if (m === "sad") { g.moveTo(-8, -63); g.quadraticCurveTo(0, -72, 8, -63); stroke(4); }
    else if (m === "flat") { g.moveTo(-8, -66); g.lineTo(8, -66); stroke(4); }
    else if (m === "tiny") { g.moveTo(-4, -67); g.quadraticCurveTo(0, -63, 4, -67); stroke(4); }
    else if (m === "tongue") { g.fillStyle = "#ff6b6b"; g.fill(path(TONGUE)); g.moveTo(-11, -69); g.quadraticCurveTo(0, -61, 11, -69); stroke(4); }
    else if (m === "wave") { g.moveTo(-11, -66); g.quadraticCurveTo(-5.5, -72, 0, -66); g.quadraticCurveTo(5.5, -60, 11, -66); stroke(4); }
    else { g.moveTo(-8, -70); g.quadraticCurveTo(0, -62, 8, -70); stroke(4); }
  }, 1 + (1 - p.mouth) * 0.35, Math.max(0.1, p.mouth));

  if (specs && a.eyes[0] !== "shades") put(1, -88, 1, () => { for (const b of specs.bits) ink(b, path(b[0])); });
  if (a.extra === "cry") for (const [i, x] of [-27, 30].entries()) {
    // Each tear swells under the eye, then runs down the cheek and off.
    const u = (a.clock * 0.72 + i * 0.5) % 1, run = u < 0.45 ? 0 : ((u - 0.45) / 0.55) ** 2, k = u < 0.18 ? u / 0.18 : 1;
    put(x + Math.sign(x) * run * 9, -82 + run * 52, 1, () => {
      g.translate(x + Math.sign(x) * run * 9, -82 + run * 52); g.scale(k, k); g.globalAlpha *= 1 - Math.max(0, (run - 0.75) * 4);
      g.fillStyle = "#7cc3f7"; g.fill(path("M0 0q-7 13 0 17 8-4 0-17Z")); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(path("M0 0q-7 13 0 17 8-4 0-17Z"));
    });
  }
  if (a.extra === "lol") for (const x of [-37, 39]) put(x, -84, 1, () => { g.translate(x, -88 + Math.abs(Math.sin(a.clock * 7)) * 5); g.rotate(x < 0 ? 0.5 : -0.5); g.fillStyle = "#7cc3f7"; g.fill(path(TEAR)); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(path(TEAR)); });
  if (a.extra === "sleep") for (const [d, by] of [["M30-128h13l-13 15h13", 0], ["M49-146h9l-9 11h9", 0.5]] as const) {
    const u = (a.clock * 0.3 + by) % 1, lift = Math.sin(u * 6.28) * 3.2;
    g.save(); g.translate(p.roll * 60, lift + p.squash * -120); g.globalAlpha *= 0.72 + 0.28 * Math.sin(u * 6.28 + 1.2); g.lineWidth = 3.5; g.strokeStyle = INK; g.stroke(path(d)); g.restore();
  }
  if (a.arms !== "none") {
    const set = a.arms === "flex" ? FLEX : PULL;
    set.forEach((s, i) => {
      trace(s, (v) => {
        const [x, y] = bend(v);
        if (a.arms === "flex") { const far = Math.max(0, (Math.abs(v[0]) - 42) / 20), up = 1 + (p.flex - 1) * (i ? 1 : 0.8); return [x + (x > 0 ? 1 : -1) * far * (up - 1) * 26, y + Math.max(0, -56 - v[1]) * (1 - up)]; }
        return [x, y];
      });
      stroke(12, shade);
    });
  }
  g.restore();
}

export type Bit = { kind: "heart" | "paper" | "puff" | "dash" | "note"; x: number; y: number; vx: number; vy: number; g: number; size: number; turn: number; spin: number; sway: number; age: number; life: number; col: string };
export function drawBits(g: Ctx, list: Bit[]): void {
  for (const b of list) {
    if (b.age < 0) continue;
    const u = b.age / b.life, s = b.size * Math.min(1, b.age * 9);
    g.save();
    g.globalAlpha *= (b.kind === "puff" ? 0.7 : 1) * (1 - Math.max(0, (u - 0.6) / 0.4) ** 2);
    g.translate(b.x, b.y); g.rotate(b.turn);
    g.fillStyle = b.col;
    if (b.kind === "heart") { g.scale(s / 10, s / 10); g.fill(path(HEART)); }
    else if (b.kind === "paper") { g.scale(1, Math.abs(Math.cos(b.age * 9 + b.turn)) * 0.8 + 0.2); g.fillRect(-s / 2, -s * 0.75, s, s * 1.5); }
    else if (b.kind === "note") { g.scale(s / 10, s / 10); g.fill(path("M-2 8a5 4 0 1 1-3-3.7V-9L7-12V-6L-2-3.7Z")); }
    else if (b.kind === "puff") { g.beginPath(); g.arc(0, 0, s + b.age * 14, 0, 7); g.fill(); }
    else { g.lineCap = "round"; g.lineWidth = 3.5; g.strokeStyle = b.col; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); }
    g.restore();
  }
}

/** The rope and its flag, as they were drawn. */
export function drawRope(g: Ctx, a: P2, b: P2, flag: number, turn: number, sag: number): void {
  const line = () => { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2, b[0], b[1]); };
  g.save();
  g.lineCap = "round"; g.lineWidth = 9; g.strokeStyle = "#fff"; line(); g.stroke();
  g.lineCap = "butt"; g.lineWidth = 6; g.strokeStyle = "#c98b4b"; g.setLineDash([10, 5]); line(); g.stroke();
  g.setLineDash([]);
  g.translate(flag, (a[1] + b[1]) / 2 - 6 + sag); g.rotate(turn); g.fillStyle = RED; g.fill(path("M0 0l-12 34 13-7 9 12 3-36Z"));
  g.restore();
}
