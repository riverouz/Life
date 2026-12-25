import type { Role } from "@/lib/duo/types";
import { armOver, drawBits, drawPea, handOf, INK, path, RED, SKIN, type P2 } from "./draw";
import { add, clapLines, confetti, drift, dust, hearts, note, Pea, type Air, type Face } from "./pea";
import { Duet } from "./shows";
import type { Show } from "./stage";

/**
 * The stickers with something going on in them: one of the two with a thing in its hands, or both together.
 * The characters are the ones from everywhere else (`Pea`, `drawPea`), so they look and breathe the same and wear
 * what they have on. Only the things around them are drawn here, as flat as they are.
 * An id goes to the other phone and stays in the chat, so it is only ever added, never renamed.
 */
type Ctx = CanvasRenderingContext2D;
type Box = Show["box"];
const SUN = "#ffc531", BLUE = "#3f7bf6", MINT = "#8fd0a0", LEAF = "#4fae74", PINK = "#ffd1c2", PEACH = "#ff8a6b", SKY = "#cfe3fb", PALE = "#e8f1fd", WOOD = "#c98b4b", DROP = "#7cc3f7", STEEL = "#8c97b5";
const HEART = "M0 6C-7 1-10-2-10-6A5 5 0 0 1 0-8 5 5 0 0 1 10-6C10-2 7 1 0 6Z";
const DEEP = "#4a5789";
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const sin = Math.sin, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 to 1 and back, soft at both ends, while t is between `from` and `to`. */
const swell = (t: number, from: number, to: number, soft = 0.3) => { const u = Math.max(0, Math.min(1, (t - from) / soft, (to - t) / soft)); return u * u * (3 - 2 * u); };

const fill = (g: Ctx, d: string, col: string) => { g.fillStyle = col; g.fill(path(d)); };
const line = (g: Ctx, d: string, w: number, col = INK) => { g.lineCap = g.lineJoin = "round"; g.lineWidth = w; g.strokeStyle = col; g.stroke(path(d)); };
const disc = (g: Ctx, x: number, y: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const slab = (g: Ctx, x: number, y: number, w: number, h: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
/** Draws with (0,0) at a spot, turned and sized. */
const at = (g: Ctx, [x, y]: P2, turn: number, size: number, draw: () => void) => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(size, size); draw(); g.restore(); };
const hand = (g: Ctx, p: Pea, [x, y]: P2) => disc(g, x, y, 6.6 * p.size, SKIN[p.role][1]);
/** Two lines of steam or smell that wander upwards. */
const steam = (g: Ctx, x: number, y: number, t: number, col = STEEL, n = 2) => {
  for (let i = 0; i < n; i++) {
    const u = (t * 0.55 + i / n) % 1, w = sin(t * 3 + i * 2) * 3;
    g.save(); g.globalAlpha *= sin(u * Math.PI) * 0.75; g.translate(x + (i - (n - 1) / 2) * 11, y - u * 20);
    g.lineCap = "round"; g.lineWidth = 3.4; g.strokeStyle = col; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(5 + w, -5, -5 + w, -10, w, -16); g.stroke(); g.restore();
  }
};

type Spec = {
  face: Face;
  /** Which second of it stands for all of it, where the characters are kept still. */ still: number;
  /** It goes somewhere or offers something, so it is turned towards the other one. */ turns?: boolean;
  /** Sits behind something: no legs to see. */ sits?: boolean;
  step?: (p: Pea, t: number, s: Alone) => void;
  back?: (g: Ctx, p: Pea, t: number) => void;
  front?: (g: Ctx, p: Pea, t: number) => void;
};
/** Something that happens once in every round of `len` seconds, `when` seconds into it. */
const each = (s: Alone, len: number, when: number) => { const a = (s.t - s.dt - when) / len, b = (s.t - when) / len; return Math.floor(b) > Math.floor(a) && b >= 0; };

const check = (g: Ctx, [x, y]: P2, turn: number, yes: boolean) => at(g, [x, y], turn, 1, () => {
  line(g, "M0 4V-22", 7, WOOD);
  disc(g, 0, -45, 26, yes ? LEAF : RED);
  line(g, yes ? "M-11-45l8 9 15-18" : "M-9-54l18 18M9-54l-18 18", 7, "#fff");
});
const drawFlower = (g: Ctx, x: number, y: number, col: string, eye: string) => { for (let i = 0; i < 5; i++) disc(g, x + Math.cos(i * 1.257 - 1.57) * 7.4, y + sin(i * 1.257 - 1.57) * 7.4, 6, col); disc(g, x, y, 5, eye); };

const ALONE = {
  // Good morning, with tea in the glass it belongs in.
  tea: {
    face: "happy", still: 0.6,
    step: (p, t) => { const k = swell(t % 4.4, 1.5, 3.1, 0.42); p.base = { bout: 1, bx: mix(60, 25, k), by: mix(-66, -76, k), roll: 0.05 * k, squash: 0.02 * k }; if (k > 0.6) p.close(0.12); },
    front: (g, p, t) => {
      const k = swell(t % 4.4, 1.5, 3.1, 0.42), h = handOf(p, 1);
      if (k > 0.02) armOver(g, p, 1, h, 12);
      at(g, h, -0.3 * k, 1.12, () => {
        fill(g, "M-20-4H20Q16 5 0 5T-20-4Z", PALE); fill(g, "M-20-4H20L18-1H-18Z", SKY);
        fill(g, "M-10-36C-10-25-4-22-6-15-9-9-9-5-5-4H5C9-5 9-9 6-15 4-22 10-25 10-36Z", PALE);
        fill(g, "M-9.4-31C-8-24-3-22-5-15-7.4-9-7.4-6-4-5.4H4C7.4-6 7.4-9 5-15 3-22 8-24 9.4-31Z", "#b4532a");
        line(g, "M-10-36H10", 2.6, SUN);
      });
      hand(g, p, [h[0], h[1] + 5]);
      if (k < 0.5) steam(g, h[0], h[1] - 46, t);
    },
  },
  night: {
    face: "sleep", still: 1, sits: true,
    step: (p, t) => { p.base = { y: 6, roll: 0.03 + sin(t * 0.85) * 0.02 }; },
    back: (g, _p, t) => {
      g.save(); g.translate(-58, -138 + sin(t * 0.9) * 2); g.rotate(-0.2); fill(g, "M6-20A20 20 0 1 0 19 9 17 17 0 0 1 6-20Z", SUN); g.restore();
      for (const [x, y, s, o] of [[-24, -158, 0.42, 0], [66, -102, 0.34, 2], [-76, -98, 0.3, 4]] as const) { g.save(); g.globalAlpha *= 0.55 + 0.45 * sin(t * 1.6 + o); g.translate(x, y); g.scale(s, s); fill(g, "M0-11L3-3.5 11-3.3 4.7 1.6 7 9.3 0 4.9-7 9.3-4.7 1.6-11-3.3-3-3.5Z", SUN); g.restore(); }
      slab(g, -66, -112, 132, 82, 26, PALE); slab(g, -66, -60, 132, 30, 14, SKY);
    },
    front: (g, p, t) => {
      const up = p.pose.squash * -46 + sin(t * 1.7) * 0.6, y = -46 + up;
      g.beginPath(); g.moveTo(-74, 4); g.lineTo(-74, y + 16); g.quadraticCurveTo(-72, y + 2, -56, y + 2); g.quadraticCurveTo(0, y - 13, 56, y + 2); g.quadraticCurveTo(72, y + 2, 74, y + 16); g.lineTo(74, 4); g.closePath(); g.fillStyle = PEACH; g.fill();
      g.save(); g.clip(); for (const [x, q] of [[-52, -24], [-24, -14], [4, -26], [32, -14], [58, -26], [-38, -2], [-8, 0], [20, 0], [48, 0]]) disc(g, x, q + up * 0.4, 4.2, "#ffb39d"); g.restore();
      g.lineCap = "round"; g.lineWidth = 13; g.strokeStyle = "#fff"; g.beginPath(); g.moveTo(-60, y + 8); g.quadraticCurveTo(0, y - 6, 60, y + 8); g.stroke();
      hand(g, p, [-25, y + 3]); hand(g, p, [25, y + 3]);
    },
  },
  coming: {
    face: "laugh", still: 0.31, turns: true,
    step: (p, t, s) => {
      const k = t * 13, n = sin(k), c = Math.cos(k);
      p.base = { x: 6, roll: 0.17 + c * 0.03, fx: 7, gx: 3, squash: Math.abs(n) * 0.05, y: -Math.abs(c) * 7, fly: Math.max(0, n) * 13, fry: Math.max(0, -n) * 13, flx: c * 13, frx: -c * 13, aout: 0.9, ax: -58 + c * 8, ay: -44 + n * 12, bout: 0.9, bx: 60 + c * 8, by: -50 - n * 12 };
      if (each(s, 0.24, 0)) add(s.air, { kind: "puff", x: -26, y: -4, vx: -rnd(60, 100), vy: -rnd(8, 26), size: 5, life: 0.5, col: SKY });
    },
    back: (g, _p, t) => { for (const [y, l, o] of [[-104, 26, 0], [-70, 34, 0.4], [-36, 24, 0.75]] as const) { const u = (t * 2.1 + o) % 1; g.save(); g.globalAlpha *= sin(u * Math.PI); line(g, `M${-56 - u * 16} ${y}h${-l}`, 5, SKY); g.restore(); } },
  },
  hungry: {
    face: "yum", still: 0.8, sits: true,
    step: (p, t) => { const s = sin(t * 8.5); p.base = { y: -6, aout: 1, ax: -57, ay: -52 - Math.max(0, s) * 9, bout: 1, bx: 57, by: -52 - Math.max(0, -s) * 9, gy: 2 }; },
    front: (g, p, t) => {
      const s = sin(t * 8.5), a = handOf(p, -1), b = handOf(p, 1);
      at(g, a, -0.1, 1, () => { line(g, "M0 10V-24", 5.5, STEEL); line(g, "M-7-40v9q0 7 7 7t7-7v-9M0-40v14", 4.2, STEEL); });
      at(g, b, 0.1, 1, () => { line(g, "M0 10V-14", 5.5, STEEL); fill(g, "M-3.5-12V-42Q8-38 7-12Z", STEEL); });
      hand(g, p, a); hand(g, p, b);
      slab(g, -82, -23, 164, 28, 11, WOOD); slab(g, -82, -23, 164, 9, 4.5, "#dba56a");
      g.save(); g.translate(0, -23 + Math.min(0, -Math.abs(s) * 1.6));
      fill(g, "M-44-9H44Q36 5 0 5T-44-9Z", PALE); fill(g, "M-44-9H44L40-4H-40Z", SKY);
      for (const [x, y] of [[-3, -14], [5, -22]]) { line(g, `M${x - 39} ${y}h76`, 3, STEEL); for (let i = 0; i < 4; i++) slab(g, x - 28 + i * 14.5, y - 5.5, 13, 11, 5.5, i % 2 ? "#8f3f22" : "#a9502c"); }
      disc(g, 31, -13, 6.5, RED); disc(g, -34, -12, 5, LEAF); g.restore();
      steam(g, 0, -58, t);
    },
  },
  flowers: {
    face: "shy", still: 0.7, turns: true,
    step: (p, t, s) => { const k = swell(t % 3.6, 0.7, 2.7, 0.35); p.base = { bout: 1, bx: 54 + k * 10, by: -58 - k * 14, roll: 0.05 * k, x: -14 }; if (each(s, 3.6, 1)) hearts(s.air, [58, -140], 3); },
    front: (g, p, t) => {
      const h = handOf(p, 1);
      at(g, h, 0.22 + sin(t * 2.4) * 0.05, 1.05, () => {
        line(g, "M0 4L-17-38M0 4V-46M0 4L17-38", 4, LEAF);
        for (const [x, y, c, e] of [[-19, -42, PEACH, SUN], [19, -42, SUN, "#fff"], [0, -54, RED, SUN], [-7, -33, "#fff", SUN], [9, -31, PINK, RED]] as const) { if (c === "#fff") disc(g, x, y, 14, PALE); drawFlower(g, x, y, c === "#fff" ? SKY : c, e); }
        fill(g, "M-23-24Q0-13 23-24L6 15Q0 19-6 15Z", BLUE); fill(g, "M-23-24Q0-13 23-24L20-16Q0-5-20-16Z", "#7ea6fa");
      });
      hand(g, p, [h[0], h[1] + 2]);
    },
  },
  heart: {
    face: "happy", still: 0.45,
    step: (p, t, s) => { const b = Math.abs(sin(t * 3.4)); p.base = { y: 8, aout: 1, ax: -46, ay: -140 - b * 5, bout: 1, bx: 46, by: -140 - b * 5, squash: (b - 0.5) * 0.06, gy: -3, fy: -2 }; if (each(s, 1.85, 0.5)) hearts(s.air, [rnd(-40, 40), -176], 2); },
    front: (g, p, t) => {
      const a = handOf(p, -1), b = handOf(p, 1), k = 1 + 0.08 * Math.max(0, sin(t * 6.8));
      at(g, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1], sin(t * 3.4) * 0.05, 4.7 * k, () => { fill(g, HEART, RED); g.lineCap = "round"; g.lineWidth = 1.7; g.strokeStyle = "#ff9b90"; g.beginPath(); g.arc(-4.7, -5.2, 2.7, 3.3, 4.7); g.stroke(); });
      hand(g, p, a); hand(g, p, b);
    },
  },
  yes: {
    face: "laugh", still: 0.5,
    step: (p, t, s) => { const n = t % 3; p.base = { x: -20, bout: 1, bx: 62, by: -70 - swell(n, 0.1, 1.2, 0.2) * 14, roll: 0.04 }; if (each(s, 3, 0.1)) p.do("nod", "nod"); if (each(s, 3, 0.25)) clapLines(s.air, [58, -128]); },
    front: (g, p, t) => { const h = handOf(p, 1); check(g, h, 0.12 + sin(t * 5) * 0.05, true); hand(g, p, h); },
  },
  no: {
    face: "grumpy", still: 0.5,
    step: (p, t, s) => { p.base = { x: -22, bout: 1, bx: 66, by: -70, aout: 1, ax: -50, ay: -40 }; if (each(s, 2.4, 0.1)) p.do("shake"); },
    front: (g, p, t) => { const h = handOf(p, 1); check(g, h, 0.1 + sin(t * 8) * 0.16 * swell(t % 2.4, 0, 1.1, 0.25), false); hand(g, p, h); },
  },
  // A hand on the heart and a bow.
  thanks: {
    face: "shy", still: 1.1, turns: true,
    step: (p, t, s) => { const k = swell(t % 3.8, 0.5, 2.3, 0.42); p.base = { x: -10, roll: 0.05 + 0.24 * k, fx: 5 * k, fy: 7 * k, squash: -0.05 * k, blush: 1.5 }; if (k > 0.4) p.close(0.12); if (each(s, 3.8, 1.2)) hearts(s.air, [54, -112], 3); },
    front: (g, p) => { const to = p.spot(4, -33); at(g, p.spot(-11, -37), 0.05, 1.3, () => fill(g, HEART, RED)); armOver(g, p, 1, to, 7); hand(g, p, to); },
  },
  sorry: {
    face: "please", still: 0.8,
    step: (p, t) => { p.base = { x: -8, bout: 1, bx: 58 + sin(t * 4.6) * 5, by: -76, roll: sin(t * 2.3) * 0.05, squash: -0.05 }; },
    front: (g, p, t) => {
      const h = handOf(p, 1), v = sin(t * 9.2) * 4, u = sin(t * 9.2 + 1.4) * 4;
      at(g, h, 0.12 + sin(t * 4.6) * 0.2, 1, () => {
        line(g, "M0 14V-56", 5.5, WOOD);
        g.beginPath(); g.moveTo(1, -56); g.bezierCurveTo(14, -62 + v, 26, -50 + u, 40, -56 + v); g.lineTo(40, -24 + v); g.bezierCurveTo(26, -18 + u, 14, -30 + v, 1, -24); g.closePath(); g.fillStyle = PALE; g.fill(); g.lineWidth = 3; g.lineJoin = "round"; g.strokeStyle = SKY; g.stroke();
        at(g, [20, -38 + (v + u) / 2], 0, 0.95, () => fill(g, HEART, RED));
      });
      hand(g, p, h);
    },
  },
  waiting: {
    face: "calm", still: 0.5,
    step: (p, t, s) => { p.base = { x: 22, gx: -3.2, gy: 1, fx: -5, roll: -0.05, fry: Math.max(0, sin(t * 12)) * 6 * swell(t % 5, 0, 3, 0.2) }; if (each(s, 5, 3.1)) p.do("yawn"); },
    front: (g, _p, t) => {
      g.save(); g.translate(-46, -34);
      line(g, "M-17 26l-6 9M17 26l6 9", 6, DEEP); disc(g, -19, -28, 9, RED); disc(g, 19, -28, 9, RED);
      disc(g, 0, 0, 33, RED); disc(g, 0, 0, 25, "#fff");
      for (let i = 0; i < 4; i++) at(g, [0, 0], i * 1.571, 1, () => line(g, "M0-20v2", 3.4, STEEL));
      at(g, [0, 0], t * 2.6, 1, () => line(g, "M0 0V-17", 4)); at(g, [0, 0], t * 0.217 + 1, 1, () => line(g, "M0 0V-11", 5)); disc(g, 0, 0, 3.4, INK); g.restore();
    },
  },
  busy: {
    face: "grit", still: 0.4, sits: true,
    step: (p) => { p.base = { y: -8, gy: 3, fy: 3 }; },
    front: (g, p, t) => {
      slab(g, -82, -17, 164, 22, 9, WOOD); slab(g, -82, -17, 164, 7, 3.5, "#dba56a");
      const n = (k: number) => Math.max(0, sin(t * 15 + k)) * 7;
      armOver(g, p, -1, [-49, -24 - n(0)], 6); armOver(g, p, 1, [49, -24 - n(3)], 6);
      slab(g, -40, -58, 80, 44, 8, "#aab6d3"); slab(g, -40, -58, 80, 39, 8, STEEL); at(g, [0, -36], 0, 1.05, () => fill(g, HEART, "#fff"));
      for (const i of [0, 1, 2]) { const u = (t * 0.6 + i / 3) % 1; g.save(); g.globalAlpha *= sin(u * Math.PI); at(g, [58 + sin(u * 5 + i) * 8, -66 - u * 62], sin(t + i) * 0.4, 1, () => { slab(g, -8, -10, 16, 20, 3, SKY); line(g, "M-4-4h8M-4 1h8", 2.2, STEEL); }); g.restore(); }
    },
  },
  gym: {
    face: "grit", still: 1.4,
    step: (p, t, s) => { const n = t % 3.2, k = swell(n, 0.7, 2.4, 0.36), sh = sin(t * 46) * k; p.base = { y: 6, aout: 1, ax: -52 + sh * 0.6, ay: mix(-62, -146, k), bout: 1, bx: 52 + sh * 0.6, by: mix(-62, -146, k), squash: mix(-0.11, 0.05, k) + sh * 0.006 }; if (each(s, 3.2, 2.75)) { p.thud(0.2); dust(s.air, 0, 0, 1); } },
    front: (g, p) => {
      const a = handOf(p, -1), b = handOf(p, 1);
      at(g, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.atan2(b[1] - a[1], b[0] - a[0]), 1, () => { line(g, "M-84 0H84", 5.5, STEEL); for (const s of [-1, 1]) { slab(g, s * 71 - 6, -24, 12, 48, 5, DEEP); slab(g, s * 81 - 4.5, -15, 9, 30, 4, RED); } });
      hand(g, p, a); hand(g, p, b);
    },
  },
  gloomy: {
    face: "sad", still: 0.7,
    step: (p, t) => { p.base = { y: 6, squash: -0.07 + sin(t * 1.4) * 0.01, gy: 2 }; },
    front: (g, _p, t) => {
      for (let i = 0; i < 7; i++) { const u = (t * 1.25 + i * 0.387) % 1, x = -42 + ((i * 37) % 86); g.save(); g.globalAlpha *= Math.min(1, u * 5, (1 - u) * 5); at(g, [x, -134 + u * 124], 0, 0.86, () => fill(g, "M0-10q-9 13 0 17 9-4 0-17Z", DROP)); g.restore(); }
      g.save(); g.translate(sin(t * 0.9) * 5, -140 + sin(t * 1.7) * 2); for (const [x, y, r] of [[-30, 3, 16], [-9, -9, 22], [18, -5, 19], [36, 5, 14]]) disc(g, x, y, r, STEEL); slab(g, -46, 1, 96, 18, 9, STEEL); g.restore();
    },
  },
  angry: {
    face: "grumpy", still: 0.55,
    step: (p, t, s) => { const k = swell(t % 2.8, 0.2, 1.6, 0.2); p.base = { squash: 0.05 * k + sin(t * 46) * 0.014 * k, blush: 1 + k * 0.7, aout: 1, ax: -54, ay: -36, bout: 1, bx: 54, by: -36, fx: sin(t * 46) * k }; if (k > 0.55 && each(s, 0.11, 0)) for (const d of [-1, 1]) add(s.air, { kind: "puff", x: d * 48, y: -98, vx: d * rnd(60, 120), vy: -rnd(26, 52), size: 6, life: 0.6, col: STEEL }); if (each(s, 2.8, 1.8)) p.do("stomp"); },
    front: (g, p, t) => { const at1 = p.spot(26, -118), k = 1 + 0.14 * sin(t * 12); at(g, at1, 0.2, k, () => line(g, "M-9-3q6-1 5-8M9 3q-6 1-5 8M3-9q1 6 8 5M-3 9q-1-6-8-5", 4, RED)); },
  },
  surprise: {
    face: "star", still: 0.75, sits: true,
    step: (p, t, s) => { const n = t % 3.6, k = swell(n, 0.35, 3, 0.2); p.base = { y: mix(74, -20, k), aout: k, ax: -56, ay: -124, bout: k, bx: 56, by: -124 }; if (each(s, 3.6, 0.4)) confetti(s.air, [0, -90], 26); },
    back: (g) => slab(g, -58, -58, 116, 22, 6, "#c94336"),
    front: (g, p, t) => {
      const n = t % 3.6, sh = n < 0.35 || n > 3.1 ? sin(t * 50) * 1.4 : 0;
      slab(g, -58 + sh, -52, 116, 56, 9, RED); slab(g, -10 + sh, -52, 20, 56, 0, SUN);
      const top = p.spot(3, -121), up = Math.min(1, Math.max(0, (-56 - top[1]) / 60));
      at(g, [sh + top[0] * up, Math.min(-56, top[1])], up * (0.13 + p.pose.roll), 1 - up * 0.2, () => { slab(g, -64, -9, 128, 21, 8, "#ff7d6f"); slab(g, -10, -9, 20, 21, 0, SUN); fill(g, "M0-9C-10-28-32-28-28-15-26-8-10-8 0-9 10-8 26-8 28-15 32-28 10-28 0-9Z", SUN); disc(g, 0, -11, 5.5, "#f0a500"); });
    },
  },
  tired: {
    face: "dizzy", still: 0.8,
    step: (p, t, s) => { p.base = { lean: 1.5, x: -62, y: -42 + sin(t * 1.9) * 0.8, belly: 0.05 + sin(t * 1.9) * 0.06, aout: 1, ax: -56, ay: -84, fly: 3 + Math.max(0, sin(t * 1.3)) * 3 }; if (each(s, 4, 2.2)) p.do("sigh"); },
    back: (g) => { g.save(); g.globalAlpha *= 0.6; g.fillStyle = SKY; g.beginPath(); g.ellipse(4, 2, 78, 8, 0, 0, 7); g.fill(); g.restore(); },
    front: (g, _p, t) => { for (let i = 0; i < 4; i++) { const a = t * 2.6 + i * 1.571; at(g, [50 + Math.cos(a) * 31, -104 + sin(a) * 8], a, 0.62 + sin(a) * 0.14, () => fill(g, "M0-11L3-3.5 11-3.3 4.7 1.6 7 9.3 0 4.9-7 9.3-4.7 1.6-11-3.3-3-3.5Z", SUN)); } },
  },
  balloons: {
    face: "laugh", still: 1.2,
    step: (p, t, s) => { const f = sin(t * 1.9); p.base = { x: -12, y: -16 - f * 7, size: 0.84, bout: 1, bx: 52, by: -108, roll: sin(t * 1.4) * 0.07, flx: sin(t * 4) * 4, frx: sin(t * 4 + 2) * 4, fly: -3, fry: -3 }; if (each(s, 4, 0.5)) confetti(s.air, [0, -120], 14); },
    back: (g, p, t) => {
      const h = handOf(p, 1);
      for (const [x, y, c, l, o] of [[-22, -52, RED, "#ff8d82", 0], [24, -50, SUN, "#ffdf8c", 1.6], [2, -72, BLUE, "#86acfb", 3.1]] as const) {
        const bx = h[0] + x + sin(t * 1.6 + o) * 3, by = h[1] + y + sin(t * 1.9 + o) * 2;
        g.lineWidth = 2.4; g.strokeStyle = STEEL; g.beginPath(); g.moveTo(h[0], h[1]); g.quadraticCurveTo((h[0] + bx) / 2 + 4, (h[1] + by) / 2 + 12, bx, by + 22); g.stroke();
        at(g, [bx, by], sin(t * 1.6 + o) * 0.08, 1, () => { g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 18, 21.5, 0, 0, 7); g.fill(); fill(g, "M-5 25L0 19 5 25Z", c); g.lineCap = "round"; g.lineWidth = 4; g.strokeStyle = l; g.beginPath(); g.arc(0, 0, 11.5, 3.4, 4.5); g.stroke(); });
      }
    },
    front: (g, p) => hand(g, p, handOf(p, 1)),
  },
  dance: {
    face: "happy", still: 0.5,
    step: (p, t, s) => { const b = t * 7.4, n = sin(b); p.base = { roll: n * 0.17, fx: n * 5, squash: Math.cos(b * 2) * 0.06, aout: 1, ax: -60 + n * 4, ay: -92 - n * 34, bout: 1, bx: 60 + n * 4, by: -92 + n * 34, fly: Math.max(0, n) * 11, fry: Math.max(0, -n) * 11 }; if (each(s, 0.85, 0.2)) note(s.air, [rnd(0, 1) > 0.5 ? 62 : -66, -112]); },
    back: (g, _p, t) => { const k = Math.floor((t * 7.4) / Math.PI) % 2; for (let i = 0; i < 5; i++) { g.save(); g.globalAlpha *= 0.85; slab(g, -80 + i * 33, -3, 28, 9, 4.5, [SKY, PINK][(i + k) % 2]); g.restore(); } },
  },
  call: {
    face: "wink", still: 0.4,
    step: (p, t) => { const r = swell(t % 2.2, 0.1, 1.2, 0.12); p.base = { x: -18, bout: 1, bx: 63, by: -84, roll: 0.06 + sin(t * 40) * 0.012 * r }; },
    front: (g, p, t) => {
      const h = handOf(p, 1), r = swell(t % 2.2, 0.1, 1.2, 0.12), q = sin(t * 52) * 0.1 * r;
      at(g, h, 0.18 + q, 1, () => { slab(g, -14, -38, 28, 52, 7, DEEP); slab(g, -10.5, -33, 21, 40, 4, MINT); at(g, [0, -12], 0, 0.72, () => fill(g, HEART, "#fff")); });
      hand(g, p, [h[0] + 11, h[1] + 3]); hand(g, p, [h[0] - 11, h[1] + 3]);
      for (const [i, w] of [13, 23].entries()) { g.save(); g.globalAlpha *= r * (0.5 + 0.5 * sin(t * 14 - i)); g.lineCap = "round"; g.lineWidth = 4; g.strokeStyle = LEAF; for (const m of [0, Math.PI]) { g.beginPath(); g.arc(h[0] + (m ? -9 : 11), h[1] - 14, w, m - 0.62, m + 0.62); g.stroke(); } g.restore(); }
    },
  },
} satisfies Record<string, Spec>;

const BOTH = {
  hug: { still: 1.3 }, kiss: { still: 1.35 }, five: { still: 0.98 }, rain: { still: 1 }, sofa: { still: 1 }, miss: { still: 1.1 },
} satisfies Record<string, { still: number }>;

export type PoseId = keyof typeof ALONE | keyof typeof BOTH;
/** In the order of the tray. */
export const POSES = Object.keys(ALONE) as (keyof typeof ALONE)[];
export const PAIRS = Object.keys(BOTH) as (keyof typeof BOTH)[];
export const isPose = (x: unknown): x is PoseId => typeof x === "string" && (Object.hasOwn(ALONE, x) || Object.hasOwn(BOTH, x));
export const isPair = (x: PoseId): boolean => Object.hasOwn(BOTH, x);
/** What a Life that doesn't know the pose yet shows in its place. */
export const FACE_FOR: Record<PoseId, Face> = {
  tea: "happy", night: "sleep", coming: "laugh", hungry: "yum", flowers: "love", heart: "love", yes: "laugh", no: "grumpy", thanks: "shy", sorry: "please", waiting: "calm", busy: "grit", gym: "strong", gloomy: "sad", angry: "grumpy", surprise: "star", tired: "dizzy", balloons: "laugh", dance: "happy", call: "wink",
  hug: "love", kiss: "kiss", five: "laugh", rain: "shy", sofa: "yum", miss: "sad",
};

/** The picture, and the room around it for what flies. */
export const FRAME = { one: [-88, -182, 176, 190] as Box, two: [-126, -178, 252, 186] as Box };
const roomy = ([l, t, w, h]: Box): Box => [l - 22, t - 26, w + 44, h + 36];
export const ROOM = { one: roomy(FRAME.one), two: roomy(FRAME.two) };

class Alone implements Show {
  readonly box = ROOM.one; readonly small = 160;
  t = 0; dt = 0; air: Air = [];
  private pea: Pea; private spec: Spec; private way: 1 | -1;
  constructor(role: Role, id: keyof typeof ALONE, turned: boolean) {
    this.spec = ALONE[id];
    this.way = turned && this.spec.turns ? -1 : 1;
    this.pea = new Pea(role, { face: this.spec.face, legs: !this.spec.sits, air: this.air });
    // In its place from the first picture on, instead of walking into it.
    this.spec.step?.(this.pea, 0, this);
    Object.assign(this.pea.pose, this.pea.base);
  }
  get busy() { return this.air.some((b) => b.kind === "paper") || this.pea.touched; }
  attend() {}
  tapped([x, y]: P2) { x *= this.way; if (!this.pea.hit(x, y)) return; this.pea.press(x, y); setTimeout(() => this.pea.release(), 90); }
  step(dt: number) {
    const was = this.t; this.dt = dt; this.t += dt;
    const p = this.pea;
    this.spec.step?.(p, this.t, this);
    // Where it stands is set outright: only what bends and swings goes through the springs.
    if (p.base.x !== undefined) p.pose.x = p.base.x;
    if (p.base.y !== undefined) p.pose.y = p.ground = p.base.y;
    if (was === 0 && this.spec.face === "happy") p.moody = false;
    p.step(dt); drift(this.air, dt);
  }
  draw(g: Ctx) {
    const { pea, spec, t } = this;
    g.save(); g.scale(this.way, 1);
    spec.back?.(g, pea, t); drawPea(g, pea); spec.front?.(g, pea, t); drawBits(g, this.air);
    g.restore();
  }
}

/** The two together. The one who sent it does the hugging, the kissing and the missing. */
class Together extends Duet {
  readonly small = 160;
  constructor(private readonly by: Role, left: Role, right: Role, private readonly id: keyof typeof BOTH) {
    super(left, right, ROOM.two, { mid: 0, ground: 0, apart: id === "miss" ? 82 : id === "rain" ? 43 : id === "sofa" ? 48 : 60, size: id === "miss" ? 0.86 : id === "rain" ? 0.9 : 1 }, id === "miss" ? ["sad", "sad"] : id === "sofa" ? ["yum", "laugh"] : ["happy", "happy"]);
    this.next = 0.15;
    if (id === "sofa") for (const p of [this.L, this.R]) { p.legs = false; p.ground = p.pose.y = -20; }
  }
  protected pair(): [Pea, Pea] { const a = this.pea(this.by); return [a, this.other(a)]; }
  attend() {}
  tapped(at: P2) { const got = this.touch(at[0], at[1]); if (got) setTimeout(() => this.pea(got.role).release(), 90); }
  skit() {
    if (this.id === "hug" || this.id === "kiss" || this.id === "five") { super.skit(this.id); return; }
    this.next = Infinity;
  }
  step(dt: number) {
    const { L, R, t } = this;
    super.step(dt, 0);
    if (this.next !== Infinity) this.next = Math.min(this.next, this.t + 0.5);
    if (this.id === "rain") {
      const [a, b] = this.pair();
      a.base = { bout: 1, bx: 40, by: -112, roll: 0.03 + sin(t * 1.8) * 0.03 }; b.base = { roll: 0.08 + sin(t * 1.8 + 1) * 0.03 };
      if (Math.floor(t / 3.4) > Math.floor((t - dt) / 3.4)) hearts(this.air, [0, -128], 2);
    }
    if (this.id === "sofa") {
      const dip = (o: number) => swell((t + o) % 3, 0.2, 1.5, 0.4);
      L.base = { roll: 0.05, gy: -1.5, bout: 1, bx: mix(46, 10, dip(0)), by: mix(-22, -58, dip(0)) }; R.base = { roll: 0.05, gy: -1.5, bout: 1, bx: mix(46, 10, dip(1.5)), by: mix(-22, -58, dip(1.5)) };
    }
    if (this.id === "miss") { L.base = { bout: 1, bx: 54, by: -84 + sin(t * 2) * 5, roll: 0.09 }; R.base = { bout: 1, bx: 54, by: -84 + sin(t * 2 + 1) * 5, roll: 0.09 }; }
  }
  draw(g: Ctx) {
    const { L, R, t } = this;
    if (this.id === "rain") {
      const [a] = this.pair(), h = handOf(a, 1), top: P2 = [mix(h[0], 0, 0.7), -157 + sin(t * 1.8) * 1.5];
      for (let i = 0; i < 13; i++) {
        const u = (t * 1.35 + i * 0.41) % 1, x = -118 + ((i * 59) % 238), stop = Math.abs(x) < 84 ? -128 - (84 - Math.abs(x)) * 0.35 : -4, y = -186 + u * 190;
        if (y < stop) at(g, [x, y], 0, 0.55, () => fill(g, "M0-10q-9 13 0 17 9-4 0-17Z", DROP));
      }
      super.draw(g);
      g.lineCap = "round"; g.lineWidth = 5; g.strokeStyle = DEEP; g.beginPath(); g.moveTo(h[0], h[1] + 9); g.lineTo(top[0], top[1] + 4); g.stroke();
      at(g, top, sin(t * 1.8) * 0.02, 1, () => { fill(g, "M-88 32C-84-8-46-24 0-24S84-8 88 32Q73 20 58 32 44 20 29 32 15 20 0 32-15 20-29 32-44 20-58 32-73 20-88 32Z", RED); fill(g, "M-29 32C-28 0-14-20 0-24 14-20 28 0 29 32 15 20 0 32-15 20-29 32Z", "#ff8d82"); line(g, "M0-24v-7", 5, DEEP); });
      hand(g, a, h);
      return;
    }
    if (this.id === "sofa") {
      slab(g, -112, -92, 224, 92, 26, "#5f8ff8"); slab(g, -4, -84, 8, 60, 4, "#4a7df0");
      super.draw(g);
      slab(g, -106, -30, 212, 34, 13, BLUE); slab(g, -122, -56, 34, 62, 16, "#5f8ff8"); slab(g, 88, -56, 34, 62, 16, "#5f8ff8");
      for (const p of [L, R]) { const h = handOf(p, 1); armOver(g, p, 1, h, 4); }
      for (const [x, y] of [[-15, -46], [-5, -51], [6, -50], [15, -45], [-9, -43], [1, -44], [10, -42]]) disc(g, x, y + sin(t * 3 + x) * 0.5, 6.4, "#fff0c2");
      fill(g, "M-24-42H24L17 0H-17Z", "#fff"); fill(g, "M-24-42H-12L-8 0H-17ZM-4-42H4L3 0H-3ZM12-42H24L17 0H8Z", RED);
      return;
    }
    if (this.id === "miss") {
      const [a, b] = this.pair(), s = a === L ? 1 : -1, u = (t % 2.6) / 2.6, e = u * u * (3 - 2 * u), from = handOf(a, 1), to = handOf(b, 1);
      g.save(); g.lineCap = "round"; g.lineWidth = 4; g.strokeStyle = SKY; g.setLineDash([1, 10]); g.beginPath(); g.moveTo(from[0] + s * 8, from[1] - 6); g.quadraticCurveTo(0, -176, to[0] - s * 8, to[1] - 6); g.stroke(); g.restore();
      super.draw(g);
      const x = mix(mix(from[0], 0, e), mix(0, to[0], e), e), y = mix(mix(from[1], -176, e), mix(-176, to[1], e), e);
      at(g, [x, y - 4], sin(t * 6) * 0.14, 1.7 * swell(u, 0, 1, 0.1), () => fill(g, HEART, RED));
      if (u > 0.96) b.feel("love", 0.9, false);
      return;
    }
    super.draw(g);
  }
}

/** `turned` is towards the left of the screen, where the other one is when I write in English and they do in Arabic. */
export const poseShow = (id: PoseId, by: Role, turned: boolean): Show => {
  if (!isPair(id)) return new Alone(by, id as keyof typeof ALONE, turned);
  const other: Role = by === "bride" ? "groom" : "bride";
  return turned ? new Together(by, other, by, id as keyof typeof BOTH) : new Together(by, by, other, id as keyof typeof BOTH);
};
/** One picture of it, for where nothing moves. */
export function poseStill(show: Show, id: PoseId): void {
  const until = isPair(id) ? BOTH[id as keyof typeof BOTH].still : ALONE[id as keyof typeof ALONE].still;
  for (let t = 0; t < until; t += 1 / 60) show.step(1 / 60, 0);
}
