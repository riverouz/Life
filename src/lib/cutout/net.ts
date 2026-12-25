/**
 * Finds the people in a photo, on the phone itself: no photo is ever sent anywhere for this.
 *
 * The model is Google's MediaPipe Selfie Segmentation (Apache 2.0): 256 by 256 pixels in, for each of them how surely
 * it belongs to a person out. `public/cut/net.json` is its list of steps and `net.bin` its weights as half floats,
 * together 220 kB, fetched when the first photo is cut. The ten kinds of steps it needs are written out below,
 * because the usual runtime weighs six megabytes.
 */
type Step = { op: "conv" | "dw" | "avg" | "up" | "add" | "mul" | "tconv" | "relu" | "hs" | "sig"; o: number; i: number[]; /** Height, width, channels. */ s: [number, number, number]; k?: number; st?: number; w?: [number, number]; b?: [number, number] };
export type Net = { steps: Step[]; last: Map<number, number>; weights: Float32Array };
export const SIDE = 256;

/** Half floats to ordinary ones. */
export function widen(src: Uint16Array): Float32Array {
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) {
    const h = src[i], e = (h >> 10) & 31, f = h & 1023, s = h & 0x8000 ? -1 : 1;
    out[i] = e === 0 ? s * f * 2 ** -24 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * 2 ** (e - 15);
  }
  return out;
}
export function readNet(plan: { steps: unknown[] }, bin: ArrayBuffer): Net {
  const steps = plan.steps as Step[], last = new Map<number, number>();
  steps.forEach((s, n) => s.i.forEach((t) => last.set(t, n)));
  return { steps, last, weights: widen(new Uint16Array(bin)) };
}

type T = { d: Float32Array; h: number; w: number; c: number };
/** How far the window hangs over the edge at the top and the left ("same" padding). */
const hang = (size: number, k: number, st: number) => Math.max((Math.ceil(size / st) - 1) * st + k - size, 0) >> 1;

function conv(x: T, s: Step, W: Float32Array): Float32Array {
  const [H, V, C] = s.s, k = s.k!, st = s.st!, n = x.c, w = W.subarray(s.w![0], s.w![0] + s.w![1]), b = s.b![0], out = new Float32Array(H * V * C), d = x.d;
  const one = k * k * n;
  if (k === 1 && st === 1) {
    for (let p = 0, at = 0, to = 0; p < H * V; p++, at += n) for (let c = 0, f = 0; c < C; c++) {
      let sum = W[b + c];
      for (let i = 0; i < n; i++) sum += d[at + i] * w[f++];
      out[to++] = sum;
    }
    return out;
  }
  const top = hang(x.h, k, st), left = hang(x.w, k, st);
  for (let r = 0, to = 0; r < H; r++) for (let q = 0; q < V; q++) for (let c = 0; c < C; c++) {
    let sum = W[b + c];
    for (let a = 0; a < k; a++) {
      const y = r * st - top + a;
      if (y < 0 || y >= x.h) continue;
      for (let e = 0; e < k; e++) {
        const z = q * st - left + e;
        if (z < 0 || z >= x.w) continue;
        const at = (y * x.w + z) * n, f = c * one + (a * k + e) * n;
        for (let i = 0; i < n; i++) sum += d[at + i] * w[f + i];
      }
    }
    out[to++] = sum;
  }
  return out;
}
function depthwise(x: T, s: Step, W: Float32Array): Float32Array {
  const [H, V, C] = s.s, k = s.k!, st = s.st!, w = s.w![0], b = s.b![0], out = new Float32Array(H * V * C), d = x.d;
  const top = hang(x.h, k, st), left = hang(x.w, k, st);
  for (let r = 0; r < H; r++) for (let q = 0; q < V; q++) {
    const to = (r * V + q) * C;
    for (let c = 0; c < C; c++) out[to + c] = W[b + c];
    for (let a = 0; a < k; a++) {
      const y = r * st - top + a;
      if (y < 0 || y >= x.h) continue;
      for (let e = 0; e < k; e++) {
        const z = q * st - left + e;
        if (z < 0 || z >= x.w) continue;
        const at = (y * x.w + z) * C, f = w + (a * k + e) * C;
        for (let c = 0; c < C; c++) out[to + c] += d[at + c] * W[f + c];
      }
    }
  }
  return out;
}
/** Stretches to twice the size, blending between the middles of the pixels. */
function up(x: T, s: Step): Float32Array {
  const [H, V, C] = s.s, out = new Float32Array(H * V * C), d = x.d;
  for (let r = 0; r < H; r++) {
    const y = Math.max(0, ((r + 0.5) * x.h) / H - 0.5), y0 = Math.floor(y), y1 = Math.min(x.h - 1, y0 + 1), fy = y - y0;
    for (let q = 0; q < V; q++) {
      const z = Math.max(0, ((q + 0.5) * x.w) / V - 0.5), z0 = Math.floor(z), z1 = Math.min(x.w - 1, z0 + 1), fz = z - z0;
      const a = (y0 * x.w + z0) * C, b = (y0 * x.w + z1) * C, e = (y1 * x.w + z0) * C, f = (y1 * x.w + z1) * C, to = (r * V + q) * C;
      for (let c = 0; c < C; c++) out[to + c] = (d[a + c] * (1 - fz) + d[b + c] * fz) * (1 - fy) + (d[e + c] * (1 - fz) + d[f + c] * fz) * fy;
    }
  }
  return out;
}
/** Every pixel becomes a square of four that don't overlap. */
function spread(x: T, s: Step, W: Float32Array): Float32Array {
  const [H, V] = s.s, n = x.c, w = s.w![0], b = W[s.b![0]], out = new Float32Array(H * V), d = x.d;
  for (let r = 0; r < H; r++) for (let q = 0; q < V; q++) {
    const at = ((r >> 1) * x.w + (q >> 1)) * n, f = w + ((r & 1) * 2 + (q & 1)) * n;
    let sum = b;
    for (let i = 0; i < n; i++) sum += d[at + i] * W[f + i];
    out[r * V + q] = sum;
  }
  return out;
}
function step(s: Step, x: T, y: T | undefined, W: Float32Array): Float32Array {
  const d = x.d;
  switch (s.op) {
    case "conv": return conv(x, s, W);
    case "dw": return depthwise(x, s, W);
    case "up": return up(x, s);
    case "tconv": return spread(x, s, W);
    case "avg": {
      const out = new Float32Array(x.c);
      for (let i = 0; i < d.length; i++) out[i % x.c] += d[i];
      return out.map((v) => v / (x.h * x.w));
    }
    case "relu": return d.map((v) => (v > 0 ? v : 0));
    case "hs": return d.map((v) => (v * Math.min(6, Math.max(0, v + 3))) / 6);
    case "sig": return d.map((v) => 1 / (1 + Math.exp(-v)));
    default: {
      // One of the two may be a single pixel that counts for all of them.
      const [a, b] = d.length >= y!.d.length ? [d, y!.d] : [y!.d, d], n = b.length, out = new Float32Array(a.length), sum = s.op === "add";
      for (let i = 0; i < a.length; i++) out[i] = sum ? a[i] + b[n === a.length ? i : i % n] : a[i] * b[n === a.length ? i : i % n];
      return out;
    }
  }
}

/** `rgb` is 256 by 256 by 3, from 0 to 1. It lets go of the phone every few milliseconds, so nothing on the screen stops. */
export async function run(net: Net, rgb: Float32Array, pause: () => Promise<void> = () => new Promise((r) => setTimeout(r))): Promise<Float32Array> {
  const held = new Map<number, T>([[0, { d: rgb, h: SIDE, w: SIDE, c: 3 }]]);
  let end: Float32Array = rgb, since = performance.now();
  for (const [n, s] of net.steps.entries()) {
    end = step(s, held.get(s.i[0])!, held.get(s.i[1]), net.weights);
    held.set(s.o, { d: end, h: s.s[0], w: s.s[1], c: s.s[2] });
    for (const t of s.i) if (net.last.get(t) === n) held.delete(t);
    if (performance.now() - since > 12) { await pause(); since = performance.now(); }
  }
  return end;
}
