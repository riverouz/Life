import type { Post } from "./types";

export type DoodleStroke = { c: string; w?: number; pts: [number, number][] };
export type CheckItem = { t: string; done: boolean };
export type EtaMeta = { mins: number; at: string };

/** Simplifies polyline points via Ramer-Douglas-Peucker so doodle JSON fits comfortably inside duo_posts.meta (<= 4000 bytes). */
export function simplifyPoints(pts: readonly [number, number][], eps = 2.5): [number, number][] {
  if (pts.length <= 2) return pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
  const [ax, ay] = pts[0];
  const [bx, by] = pts[pts.length - 1];
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  let maxD = -1, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD > eps) {
    const left = simplifyPoints(pts.slice(0, idx + 1), eps);
    const right = simplifyPoints(pts.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [[Math.round(ax), Math.round(ay)], [Math.round(bx), Math.round(by)]];
}

export function compactDoodle(strokes: readonly DoodleStroke[], maxBytes = 2800): DoodleStroke[] {
  let eps = 2;
  const pack = (s: DoodleStroke): DoodleStroke => ({ c: s.c, ...(s.w && s.w !== 4 ? { w: s.w } : {}), pts: simplifyPoints(s.pts, eps) });
  let out = strokes.filter((s) => s.pts.length >= 2).map(pack);
  while (JSON.stringify(out).length > maxBytes && eps < 20) {
    eps *= 1.6;
    out = out.map(pack).filter((s) => s.pts.length >= 2);
  }
  while (JSON.stringify(out).length > maxBytes && out.length > 1) {
    out = out.slice(0, -1);
  }
  return out;
}

export function parseChecklist(meta: Record<string, unknown>): CheckItem[] {
  const raw = meta.items;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const o = x as { t?: unknown; done?: unknown };
      if (typeof o.t !== "string" || !o.t.trim()) return null;
      return { t: o.t.trim(), done: Boolean(o.done) };
    })
    .filter((x): x is CheckItem => x !== null);
}

export function parseEta(meta: Record<string, unknown>): EtaMeta | null {
  const e = meta.eta as { mins?: unknown; at?: unknown } | undefined;
  if (!e || typeof e.mins !== "number" || typeof e.at !== "string") return null;
  if (!Number.isFinite(e.mins) || e.mins <= 0) return null;
  return { mins: Math.round(e.mins), at: e.at };
}

export function etaRemaining(eta: EtaMeta, nowMs = Date.now()): { leftMin: number; arrived: boolean; arrival: Date } {
  const start = Date.parse(eta.at);
  const arrival = new Date((Number.isFinite(start) ? start : nowMs) + eta.mins * 60_000);
  const diff = Math.ceil((arrival.getTime() - nowMs) / 60_000);
  return { leftMin: Math.max(0, diff), arrived: diff <= 0, arrival };
}

export function isLinkPost(p: Post): boolean {
  return !p.gone_at && typeof p.body === "string" && /https?:\/\/\S+/i.test(p.body);
}

export function isWhisper(p: Post): boolean {
  return !p.gone_at && p.meta.whisper === true;
}

export function isPinned(p: Post): boolean {
  return !p.gone_at && p.meta.pinned === true;
}
