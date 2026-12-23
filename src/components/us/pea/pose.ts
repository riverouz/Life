import { INK, Painter, SKIN, skinZ, type RGB, type V3 } from "./gl";
import type { Role } from "@/lib/duo/types";

/** Everything about a body that can move. Left and right are as you see them on the screen. */
export const REST = {
  // where it stands
  x: 0, y: 0, z: 0, lean: 0, size: 1,
  // the soft body
  squash: 0, belly: 0, roll: 0, pitch: 0, hip: 0, head: 0, jx: 0, jz: 0, puff: 0,
  px: 0, py: 0, pz: 0,
  // eyes: lids (1 open), where the lids meet (1 smiling, -1 resting), slant (1 cross, -1 sad)
  upL: 1, upR: 1, loL: 1, loR: 1, arcL: 0, arcR: 0, slant: 0, eye: 1, gx: 0, gy: 0, pupil: 0.6, heart: 0,
  browY: 0, browL: 0, browR: 0, browA: 0,
  // mouth
  mw: 9, mu: 2, md: 2.2, mc: 5, mb: 2, teeth: 0, tongue: 0, mx: 0, my: 0, mt: 0, blush: 0.75,
  // hands, from the shoulder: out, up, forward, and how far the elbow swings
  hlx: 7, hly: -25, hlz: 8, hlb: 6, hrx: 7, hry: -25, hrz: 8, hrb: 6,
  // feet, from where they stand
  flx: 0, fly: 0, flz: 0, frx: 0, fry: 0, frz: 0, toes: 0.5,
  hairA: 0, hairP: 0,
  shades: 0, tears: 0, sweat: 0, grip: 0,
};
export type Pose = typeof REST;
export type Key = keyof Pose;
export const KEYS = Object.keys(REST) as Key[];

const SH: V3 = [40, 60, 6]; // the shoulder on the resting body
export const EYE_AT = [16.5, 88] as const;

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const widthOf = (squash: number) => 1 / Math.sqrt(Math.max(0.3, 1 + squash));

/** The same bending the shader does, for hands, tears and touch. */
export function deform(p: Pose, v: V3, pokeAt: V3 = [0, 0, 0]): V3 {
  let [x, y, z] = v;
  const t = Math.max(0, Math.min(1.35, y / 130));
  const d = (x - pokeAt[0]) ** 2 + (y - pokeAt[1]) ** 2 + (z - pokeAt[2]) ** 2, k = Math.exp(-d / 420);
  x += p.px * k; y += p.py * k; z += p.pz * k;
  const w = widthOf(p.squash) * (1 + p.belly * Math.exp(-(((y - 44) / 30) ** 2)));
  x *= w; z *= w;
  const yaw = p.hip + (p.head - p.hip) * smooth(0.12, 0.62, t), c = Math.cos(yaw), s = Math.sin(yaw);
  [x, z] = [x * c + z * s, z * c - x * s];
  y *= 1 + p.squash;
  x += p.jx * t * t; z += p.jz * t * t;
  const H = 130 * (1 + p.squash), r = p.roll * t, q = p.pitch * t, over = y - H * t;
  const sx = H * p.roll * t * t * 0.5 + over * Math.sin(r), sy = H * t * (1 - (r * r + q * q) / 6) + over, sz = H * p.pitch * t * t * 0.5 + over * Math.sin(q);
  return [sx + x * Math.cos(r), sy - x * Math.sin(r) - z * Math.sin(q), sz + z * Math.cos(q)];
}
export function toWorld(p: Pose, v: V3): V3 {
  const [x, y, z] = [v[0] * p.size, v[1] * p.size, v[2] * p.size], c = Math.cos(p.lean), s = Math.sin(p.lean);
  return [x * c + y * s + p.x, y * c - x * s + p.y, z + p.z];
}
export const onBody = (p: Pose, v: V3, at?: V3): V3 => toWorld(p, deform(p, v, at));
export const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export type View = { cx: number; cy: number; w: number; h: number; cam: number; night: number };
export type Actor = {
  role: Role; pose: Pose; alpha: number; legs: boolean; pokeAt: V3;
  /** Where each hand is held in the scene, when something is in it. `pose.grip` blends towards it. */
  hold: [V3 | null, V3 | null];
  /** Where the hands ended up last frame. */
  hands: [V3, V3];
};

function world(g: Painter, view: View) {
  g.set("u_view", view.cx, view.cy, 2 / view.w, 2 / view.h);
  g.set("u_cam", view.cam);
}
const FLAT_BODY = [["u_a", 1, 1, 0, 1], ["u_b", 0, 0, 0, 0], ["u_c", 0, 0, 0, 0], ["u_pokeAt", 0, 0, 0], ["u_poke", 0, 0, 0], ["u_root", 0, 0, 0, 0]] as const;
function still(g: Painter) {
  for (const [k, ...v] of FLAT_BODY) g.set(k, ...v);
}
function moving(g: Painter, a: Actor) {
  const p = a.pose;
  g.set("u_a", widthOf(p.squash), 1 + p.squash, p.belly, p.size);
  g.set("u_b", p.roll, p.pitch, p.hip, p.head);
  g.set("u_c", p.jx, p.jz, p.puff, 0);
  g.set("u_pokeAt", ...a.pokeAt);
  g.set("u_poke", p.px, p.py, p.pz);
  g.set("u_root", p.x, p.y, p.z, p.lean);
}
const at = (g: Painter, pos: V3, scl: V3, rot: V3, lobe: V3 = [0, 0, 0]) => {
  g.set("u_pos", ...pos); g.set("u_scl", ...scl); g.set("u_rot", ...rot); g.set("u_lobe", ...lobe);
};
const paint = (g: Painter, base: RGB, shade: RGB, gloss: number, night: number, alpha: number, stripes = 0) => {
  g.set("u_base", ...base); g.set("u_shade", ...shade); g.set("u_mat", gloss, night, alpha, stripes);
};
const DARK = INK.map((c) => c * 0.55) as RGB;

function limb(g: Painter, p0: V3, p1: V3, p2: V3, p3: V3, r0: number, r1: number, bulge: number) {
  g.set("u_p0", ...p0); g.set("u_p1", ...p1); g.set("u_p2", ...p2); g.set("u_p3", ...p3);
  g.set("u_rad", r0, r1, bulge, 1);
  g.draw("tube");
}

export function drawShadow(g: Painter, view: View, a: Actor, strength = 0.26) {
  const p = a.pose;
  const up = Math.max(0, p.y), k = Math.max(0.35, 1 - up / 220) * p.size;
  g.use("sprite");
  world(g, view); still(g);
  g.set("u_kind", 0);
  g.set("u_col", ...(view.night > 0.5 ? ([0.02, 0.03, 0.1] as RGB) : ([0.08, 0.16, 0.24] as RGB)), strength * a.alpha * (1 - up / 260));
  g.set("u_at", p.x + 6, 0.2, p.z - 4);
  g.set("u_size", 62 * k * widthOf(p.squash), 30 * k, 0, 1);
  g.draw("quad");
}

export function drawPea(g: Painter, view: View, a: Actor) {
  const p = a.pose, c = SKIN[a.role], n = view.night, al = a.alpha;

  // legs and shoes stay on the ground while the body moves over them
  if (a.legs) {
    const feet = [-1, 1].map((s): V3 => {
      const [fx, fy, fz] = s < 0 ? [p.flx, p.fly, p.flz] : [p.frx, p.fry, p.frz];
      const cy = Math.cos(p.hip), sy = Math.sin(p.hip), x = s * 18 + fx, z = fz;
      return [p.x + (x * cy + z * sy) * p.size, p.y + fy * p.size, p.z + (z * cy - x * sy) * p.size];
    });
    g.use("tube");
    world(g, view); still(g);
    paint(g, INK, DARK, 0.1, n, al);
    feet.forEach((f, i) => {
      const s = i ? 1 : -1, hip = onBody(p, [s * 17, 17, 0]);
      const m = mix3(hip, f, 0.5);
      limb(g, hip, [m[0] + s * 1.5, m[1] + 1, m[2] + 1.5], [m[0] + s * 1.5, m[1] - 1, m[2] + 1.5], [f[0], f[1] + 5, f[2]], 3.9 * p.size, 3.7 * p.size, 0);
    });
    g.use("plain");
    world(g, view); still(g);
    paint(g, INK, DARK, 0.4, n, al);
    feet.forEach((f, i) => {
      const s = i ? 1 : -1, turn = p.hip + s * p.toes;
      const [fly] = [i ? p.fry : p.fly];
      at(g, [f[0] + Math.sin(turn) * 5 * p.size, f[1] + 4.6 * p.size, f[2] + Math.cos(turn) * 5 * p.size], [6.9 * p.size, 4.6 * p.size, 10.5 * p.size], [Math.min(0.5, fly * 0.02), turn, 0]);
      g.draw("ball");
    });
  }

  g.use("body");
  world(g, view); moving(g, a);
  at(g, [0, 0, 0], [1, 1, 1], [0, 0, 0]);
  paint(g, c.base, c.shade, 0.3, n, al);
  g.set("u_ink", ...INK);
  g.set("u_blush", ...c.blush);
  g.set("u_m1", p.mw, Math.max(p.mu, 1.7), Math.max(p.md, 1.8), p.mc);
  g.set("u_m2", Math.max(1.4, p.mb), p.teeth, p.tongue, p.mx);
  g.set("u_f", Math.max(0, p.blush), 1, 67 + p.my, p.mt);
  g.draw("body");

  // hair, brows and glasses
  g.use("plain");
  world(g, view); moving(g, a);
  paint(g, c.hair, c.shade, 0.12, n, al);
  const [ha, hp] = [p.hairA, p.hairP];
  if (a.role === "bride") {
    at(g, [-1, 126, 0], [8.6, 31, 5.2], [hp - 0.05, 0.25, 0.3 + ha], [1, 0.1 + ha * 0.6, hp * 0.8]); g.draw("lobe");
    at(g, [1.5, 126, 0], [7.8, 27, 5], [hp + 0.1, -0.2, -1.02 + ha * 1.25], [1, 0.22 + ha * 0.7, hp * 0.8]); g.draw("lobe");
  } else {
    at(g, [-11, 119, -1], [8.8, 22, 7.6], [hp - 0.1, 0, 0.62 + ha], [1, 0.3 + ha * 0.7, hp * 0.7]); g.draw("tuft");
    at(g, [12, 119, -1], [8.8, 21, 7.6], [hp - 0.1, 0, -0.68 + ha], [1, -0.28 + ha * 0.7, hp * 0.7]); g.draw("tuft");
    at(g, [0, 122, 2], [9.8, 25, 8.2], [hp + 0.12, 0, 0.06 + ha * 1.1], [1, 0.3 + ha * 0.8, hp * 0.7]); g.draw("tuft");
  }
  paint(g, c.brow, c.brow.map((x) => x * 0.8) as RGB, 0.05, n, al);
  for (const s of [-1, 1]) {
    const y = 105.5 + p.browY + (s < 0 ? p.browL : p.browR), x = s * 16.5;
    at(g, [x, y, skinZ(16, Math.min(y, 122)) + 0.6], [5.9, 2.3, 2.4], [0.3, s * 0.42, s * -p.browA + s * -0.1]);
    g.draw("ball");
  }
  if (p.shades > 0.02) {
    const y = 88 + (1 - p.shades) * 70, z = skinZ(16, 88) + 5.5;
    paint(g, INK, DARK, 0.75, n, al * Math.min(1, p.shades * 3));
    for (const s of [-1, 1]) { at(g, [s * 16, y, z], [14, 10.8, 3.4], [-0.08, s * 0.34, s * -0.05]); g.draw("ball"); }
    at(g, [0, y + 4, z + 5], [7, 1.9, 1.8], [0, 0, 0]); g.draw("ball");
  }

  g.use("eye");
  world(g, view); moving(g, a);
  paint(g, c.base, c.shade, 0.3, n, al);
  g.set("u_ink", ...INK);
  for (const s of [-1, 1]) {
    const L = s < 0;
    at(g, [s * EYE_AT[0], EYE_AT[1], skinZ(16.5, 88) - 2.6], [9.9 * p.eye, 12 * p.eye, 7.4], [-0.14, s * 0.36, 0]);
    g.set("u_e1", L ? p.upL : p.upR, L ? p.loL : p.loR, L ? p.arcL : p.arcR, p.slant);
    g.set("u_e2", p.gx - s * 0.1, p.gy, p.pupil, p.heart);
    g.set("u_side", s);
    g.draw("ball");
  }

  // arms last: they start inside the body, so the join never shows
  g.use("tube");
  world(g, view); still(g);
  paint(g, c.base.map((x, i) => x * 0.55 + c.shade[i] * 0.45) as RGB, c.shade, 0.2, n, al);
  for (const s of [-1, 1]) {
    const L = s < 0, i = L ? 0 : 1;
    const [ox, oy, oz, bow] = L ? [p.hlx, p.hly, p.hlz, p.hlb] : [p.hrx, p.hry, p.hrz, p.hrb];
    const sh = onBody(p, [s * (SH[0] - 5), SH[1], SH[2]]);
    let hand = onBody(p, [s * (SH[0] + ox), SH[1] + oy, SH[2] + oz]);
    const held = a.hold[i];
    if (held && p.grip > 0.001) hand = mix3(hand, held, Math.min(1, p.grip));
    a.hands[i] = hand;
    const out = onBody(p, [s * (SH[0] + 10 + bow), SH[1] - 5 + oy * 0.12, SH[2] + 2 + oz * 0.1]);
    const el: V3 = [hand[0] * 0.72 + sh[0] * 0.28 + (out[0] - sh[0]) * 0.3, hand[1] * 0.72 + sh[1] * 0.28 - Math.abs(bow) * 0.35, hand[2] * 0.75 + sh[2] * 0.25];
    limb(g, sh, out, el, hand, 5.9 * p.size, 5.6 * p.size, 2.9 * p.size);
  }
}

export type Sprite = { kind: number; at: V3; w: number; h: number; turn: number; col: RGB; a: number };
export function drawSprites(g: Painter, view: View, list: Sprite[]) {
  if (!list.length) return;
  g.use("sprite");
  world(g, view); still(g);
  for (const s of list) {
    g.set("u_kind", s.kind); g.set("u_col", ...s.col, s.a); g.set("u_at", ...s.at); g.set("u_size", s.w, s.h, s.turn, 0);
    g.draw("quad");
  }
}

export function drawRope(g: Painter, view: View, a: V3, b: V3, sag: number) {
  g.use("tube");
  world(g, view); still(g);
  paint(g, [0.85, 0.62, 0.36], [0.6, 0.38, 0.18], 0.05, view.night, 1, 13);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d: V3 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len, 0];
  const a2: V3 = [a[0] - d[0] * 9, a[1] - d[1] * 9, a[2]], b2: V3 = [b[0] + d[0] * 9, b[1] + d[1] * 9, b[2]];
  const m1 = mix3(a2, b2, 0.33), m2 = mix3(a2, b2, 0.67);
  m1[1] -= sag; m2[1] -= sag;
  limb(g, a2, m1, m2, b2, 3.2, 3.2, 0);
}

/** The covered dish: `lift` raises the lid, `tip` leans it. */
export function drawCloche(g: Painter, view: View, role: Role, o: { x: number; y: number; k: number; lift: number; tip: number; slide: number; squash: number }, part: "all" | "plate" | "lid" = "all") {
  const c = SKIN[role];
  g.use("plain");
  world(g, view); still(g);
  paint(g, c.shade.map((x, i) => x * 0.6 + c.base[i] * 0.4) as RGB, c.shade.map((x) => x * 0.75) as RGB, 0.3, view.night, 1);
  if (part !== "lid") { at(g, [o.x, o.y + 9 * o.k, 0], [o.k, o.k, o.k], [0, 0, 0]); g.draw("plate"); }
  if (part === "plate") return;
  const q = 1 + o.squash, w = widthOf(o.squash);
  paint(g, c.base, c.shade, 0.95, view.night, 1);
  const pos: V3 = [o.x + o.slide, o.y + (13 + o.lift) * o.k, 0];
  at(g, pos, [o.k * w, o.k * q, o.k * w], [0, 0, o.tip]); g.draw("dome");
  paint(g, c.hair, c.shade, 0.5, view.night, 1);
  const up = 101 * o.k * q;
  at(g, [pos[0] - Math.sin(o.tip) * up, pos[1] + Math.cos(o.tip) * up, 0], [11.5 * o.k, 11.5 * o.k, 11.5 * o.k], [0, 0, 0]); g.draw("ball");
}
