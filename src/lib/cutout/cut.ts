import { readNet, run, SIDE, type Net } from "./net";

/**
 * From a photo to a sticker, all of it on the phone: what to keep of it (the people in it, what a finger drew around,
 * a heart, a circle), clean edges, a white rim around them.
 */
export type P = [number, number];
/** How much of each pixel stays, 0 to 1. */
export type Mask = { w: number; h: number; a: Float32Array };
export type Made = { blob: Blob; w: number; h: number };
export type Shape = "cut" | "heart" | "circle";
/** The long side of the photo it works on, and of the finished sticker. */
export const WORK = 720, OUT = 480;

// ------------------------------------------------------------------ the people in it
const BOX = "cut-1"; // not "life-…": those go with every new version of the app
let net: Promise<Net> | null = null;
async function piece(path: string): Promise<Response> {
  const box = "caches" in window ? await caches.open(BOX).catch(() => null) : null;
  const hit = await box?.match(path);
  if (hit) return hit;
  const got = await fetch(path);
  if (!got.ok) throw new Error(path);
  await box?.put(path, got.clone()).catch(() => {});
  return got;
}
/** Fetched once and kept, so the next ones are cut without a signal. */
export const ready = (): Promise<Net> => (net ??= Promise.all([piece("/cut/net.json").then((r) => r.json()), piece("/cut/net.bin").then((r) => r.arrayBuffer())]).then(([plan, bin]) => readNet(plan, bin)).catch((e) => { net = null; throw e; }));

type Area = { x: number; y: number; w: number; h: number };
async function look(n: Net, photo: HTMLCanvasElement, at: Area): Promise<Float32Array> {
  const c = canvas(SIDE, SIDE), g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(photo, at.x, at.y, at.w, at.h, 0, 0, SIDE, SIDE);
  const px = g.getImageData(0, 0, SIDE, SIDE).data, rgb = new Float32Array(SIDE * SIDE * 3);
  for (let i = 0, k = 0; i < px.length; i += 4) { rgb[k++] = px[i] / 255; rgb[k++] = px[i + 1] / 255; rgb[k++] = px[i + 2] / 255; }
  return run(n, rgb);
}
/** Everybody in the photo, or null when there is nobody. Somebody far away is looked at a second time, from closer. */
export async function people(photo: HTMLCanvasElement): Promise<Mask | null> {
  const n = await ready(), { width: w, height: h } = photo;
  let at: Area = { x: 0, y: 0, w, h }, a = await look(n, photo, at);
  const b = bounds(a, SIDE, SIDE, 0.5);
  if (!b || share(a) < 0.012) return null;
  const near: Area = { x: (b.x0 / SIDE) * w, y: (b.y0 / SIDE) * h, w: ((b.x1 - b.x0 + 1) / SIDE) * w, h: ((b.y1 - b.y0 + 1) / SIDE) * h };
  if (Math.max(near.w / w, near.h / h) < 0.72) {
    const pad = Math.max(near.w, near.h) * 0.16, x = Math.max(0, near.x - pad), y = Math.max(0, near.y - pad);
    const close: Area = { x, y, w: Math.min(w, near.x + near.w + pad) - x, h: Math.min(h, near.y + near.h + pad) - y };
    const again = await look(n, photo, close);
    if (share(again) > 0.08) { at = close; a = again; }
  }
  return clean(stretch(a, at, w, h));
}
const share = (a: Float32Array) => { let n = 0; for (const v of a) if (v > 0.5) n++; return n / a.length; };

/** Laid back over the whole photo, with a firm edge that is still soft for a pixel or two. */
export function stretch(a: Float32Array, at: Area, w: number, h: number, side = SIDE): Mask {
  const out = new Float32Array(w * h);
  for (let y = Math.max(0, Math.floor(at.y)); y < Math.min(h, at.y + at.h); y++) {
    const v = Math.max(0, Math.min(side - 1.001, ((y + 0.5 - at.y) / at.h) * side - 0.5)), y0 = v | 0, fy = v - y0;
    for (let x = Math.max(0, Math.floor(at.x)); x < Math.min(w, at.x + at.w); x++) {
      const u = Math.max(0, Math.min(side - 1.001, ((x + 0.5 - at.x) / at.w) * side - 0.5)), x0 = u | 0, fx = u - x0, i = y0 * side + x0;
      const s = (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + side] * (1 - fx) + a[i + side + 1] * fx) * fy;
      const k = Math.max(0, Math.min(1, (s - 0.36) / 0.3));
      out[y * w + x] = k * k * (3 - 2 * k);
    }
  }
  return { w, h, a: out };
}

/** Drops the crumbs beside the people and closes the pinholes in them. */
export function clean(m: Mask, crumb = 0.2): Mask {
  const { w, h } = m, a = m.a.slice(), of = new Int32Array(w * h), size: number[] = [0], edge: boolean[] = [false], todo = new Int32Array(w * h);
  // Patches of kept and of dropped pixels, numbered.
  for (let s = 0; s < a.length; s++) {
    if (of[s]) continue;
    const on = a[s] > 0.5, id = size.length;
    let n = 0, end = 1, rim = false;
    todo[0] = s; of[s] = id;
    for (let q = 0; q < end; q++) {
      const i = todo[q], x = i % w, y = (i / w) | 0;
      n++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) rim = true;
      if (x > 0 && !of[i - 1] && a[i - 1] > 0.5 === on) { of[i - 1] = id; todo[end++] = i - 1; }
      if (x < w - 1 && !of[i + 1] && a[i + 1] > 0.5 === on) { of[i + 1] = id; todo[end++] = i + 1; }
      if (y > 0 && !of[i - w] && a[i - w] > 0.5 === on) { of[i - w] = id; todo[end++] = i - w; }
      if (y < h - 1 && !of[i + w] && a[i + w] > 0.5 === on) { of[i + w] = id; todo[end++] = i + w; }
    }
    size.push(n); edge.push(rim);
    // A gap in the middle of somebody is a hole only when it's small: the one inside a bent arm stays.
    if (!on) size[id] = rim || n > w * h * 0.004 ? 0 : -1;
  }
  const most = Math.max(0, ...size.slice(1).filter((_, i) => i >= 0));
  for (let i = 0; i < a.length; i++) {
    const n = size[of[i]];
    if (n === -1) a[i] = 1;
    else if (n > 0 && n < most * crumb) a[i] = 0;
    else if (n === 0 && a[i] > 0 && lonely(of, size, i, w, h, most * crumb)) a[i] = 0;
  }
  return { w, h, a };
}
/** The soft fringe around a crumb goes with it. */
function lonely(of: Int32Array, size: number[], i: number, w: number, h: number, least: number): boolean {
  const x = i % w, y = (i / w) | 0;
  for (let r = Math.max(0, y - 3); r <= Math.min(h - 1, y + 3); r++) for (let q = Math.max(0, x - 3); q <= Math.min(w - 1, x + 3); q++) if (size[of[r * w + q]] >= least) return false;
  return true;
}

export function bounds(a: Float32Array, w: number, h: number, over = 0.5): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x] > over) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

// ------------------------------------------------------------------ a finger's own line
/** Rounds off what a finger drew: evenly spaced points, each the middle of its neighbours. */
export function smooth(line: readonly P[], n = 96): P[] {
  const ring = [...line, line[0]], far = [0];
  for (let i = 1; i < ring.length; i++) far.push(far[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]));
  const all = far[far.length - 1], pts: P[] = [];
  for (let k = 0, i = 1; k < n; k++) {
    const d = (all * k) / n;
    while (i < far.length - 1 && far[i] < d) i++;
    const u = (d - far[i - 1]) / (far[i] - far[i - 1] || 1);
    pts.push([ring[i - 1][0] + (ring[i][0] - ring[i - 1][0]) * u, ring[i - 1][1] + (ring[i][1] - ring[i - 1][1]) * u]);
  }
  return pts.map((_, i) => { let x = 0, y = 0; for (let k = -2; k <= 2; k++) { const p = pts[(i + k + n) % n]; x += p[0] / 5; y += p[1] / 5; } return [x, y] as P; });
}
export const areaOf = (r: readonly P[]): number => Math.abs(r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y; }, 0)) / 2;

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export function ringPath(r: readonly P[]): Path2D {
  const p = new Path2D(), mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const s = mid(r[r.length - 1], r[0]);
  p.moveTo(s[0], s[1]);
  r.forEach((a, i) => { const m = mid(a, r[(i + 1) % r.length]); p.quadraticCurveTo(a[0], a[1], m[0], m[1]); });
  p.closePath();
  return p;
}
export function fromPath(path: Path2D, w: number, h: number): Mask {
  const g = canvas(w, h).getContext("2d", { willReadFrequently: true })!;
  g.fill(path);
  const px = g.getImageData(0, 0, w, h).data, a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3] / 255;
  return { w, h, a };
}
/** Inside the line only the people, when it was drawn around somebody. Around anything else the line itself is the edge. */
export function within(line: Mask, found: Mask | null): Mask {
  if (!found) return line;
  let all = 0, hit = 0;
  const a = new Float32Array(line.a.length);
  for (let i = 0; i < a.length; i++) { a[i] = line.a[i] * found.a[i]; all += line.a[i]; hit += a[i]; }
  // Drawn all on somebody: then the finger's line is the edge.
  return hit > all * 0.35 && hit < all * 0.93 ? clean({ w: line.w, h: line.h, a }) : line;
}

// ------------------------------------------------------------------ the sticker
export async function open(blob: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob), k = Math.min(1, WORK / Math.max(bmp.width, bmp.height)), c = canvas(bmp.width * k, bmp.height * k), g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  // A see-through picture gets a white ground, as it would on paper.
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}
/** Only what stays of the photo, the rest see-through. */
export function lift(photo: HTMLCanvasElement, m: Mask): HTMLCanvasElement {
  const c = canvas(m.w, m.h), g = c.getContext("2d")!, im = g.createImageData(m.w, m.h), px = im.data;
  for (let i = 0; i < m.a.length; i++) px[i * 4 + 3] = m.a[i] * 255;
  g.putImageData(im, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.drawImage(photo, 0, 0);
  return c;
}
/** The rim, as parts of the sticker's long side: the white, and the thin line that shows it on white. */
export const RIM = 0.026, LINE = 0.0045;
/** `piece` is what `lift` gave. Cropped to it, with a white rim all around. */
export function rim(piece: HTMLCanvasElement, m: Mask, out = OUT): HTMLCanvasElement | null {
  const b = bounds(m.a, m.w, m.h, 0.08);
  if (!b || b.x1 - b.x0 < 12 || b.y1 - b.y0 < 12) return null;
  const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, r = out * RIM, line = out * LINE, pad = Math.ceil(r + line + 1), k = (out - pad * 2) / Math.max(w, h);
  const W = Math.round(w * k), H = Math.round(h * k), c = canvas(W + pad * 2, H + pad * 2), g = c.getContext("2d")!;
  const tint = (col: string) => { const s = canvas(W, H), q = s.getContext("2d")!; q.imageSmoothingQuality = "high"; q.drawImage(piece, b.x0, b.y0, w, h, 0, 0, W, H); q.globalCompositeOperation = "source-in"; q.fillStyle = col; q.fillRect(0, 0, W, H); return s; };
  const ring = (s: HTMLCanvasElement, far: number) => { for (let i = 0; i < 40; i++) { const t = (i / 40) * 2 * Math.PI; g.drawImage(s, pad + Math.cos(t) * far, pad + Math.sin(t) * far); } };
  ring(tint("#c9d3e6"), r + line);
  const white = tint("#fff");
  ring(white, r); ring(white, r * 0.5);
  g.imageSmoothingQuality = "high";
  g.drawImage(piece, b.x0, b.y0, w, h, pad, pad, W, H);
  return c;
}
export async function pack(c: HTMLCanvasElement): Promise<Made> {
  const as = (type: string) => new Promise<Blob | null>((done) => c.toBlob(done, type, 0.86));
  const blob = (await as("image/webp")) ?? (await as("image/png"));
  if (!blob) throw new Error("blob");
  return { blob, w: c.width, h: c.height };
}

/** A heart or a circle in a square of side 1. */
export function shapePath(shape: "heart" | "circle", side: number, x = 0, y = 0): Path2D {
  const p = new Path2D(), s = side;
  if (shape === "circle") p.arc(x + s / 2, y + s / 2, s / 2, 0, 7);
  else {
    p.moveTo(x + s * 0.5, y + s * 0.97);
    p.bezierCurveTo(x + s * 0.36, y + s * 0.87, x, y + s * 0.62, x, y + s * 0.315);
    p.bezierCurveTo(x, y + s * 0.13, x + s * 0.13, y + s * 0.03, x + s * 0.275, y + s * 0.03);
    p.bezierCurveTo(x + s * 0.375, y + s * 0.03, x + s * 0.46, y + s * 0.085, x + s * 0.5, y + s * 0.175);
    p.bezierCurveTo(x + s * 0.54, y + s * 0.085, x + s * 0.625, y + s * 0.03, x + s * 0.725, y + s * 0.03);
    p.bezierCurveTo(x + s * 0.87, y + s * 0.03, x + s, y + s * 0.13, x + s, y + s * 0.315);
    p.bezierCurveTo(x + s, y + s * 0.62, x + s * 0.64, y + s * 0.87, x + s * 0.5, y + s * 0.97);
  }
  p.closePath();
  return p;
}
