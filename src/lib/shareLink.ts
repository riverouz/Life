import type { Day } from "./dates";

/**
 * The countdown page for someone else (his fiancée): the date, an optional title and the
 * wedding-day plan, packed into the link itself. Nothing is stored anywhere, and nothing
 * about health (weight, sleep, mood, meals) can go in, because the type has no room for it.
 */
export interface SharedCountdown {
  /** Wedding date. */
  d: Day;
  /** Optional title, like "Mohammed & Sara". */
  n?: string;
  l: "en" | "ar";
  /** Wedding-day plan: [time, what happens]. */
  p: [string, string][];
}

export const SHARE_PAGE = "https://life-habits.vercel.app/w.html";

function toB64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(code: string): string {
  const b64 = code.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (code.length % 4)) % 4);
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function isValidDay(d: string): boolean {
  if (!DAY.test(d)) return false;
  const [y, m, day] = d.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === day;
}

export function cleanShared(raw: unknown): SharedCountdown | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.d !== "string" || !isValidDay(o.d)) return null;
  const p = Array.isArray(o.p)
    ? o.p
        .filter((x): x is [string, string] => Array.isArray(x) && typeof x[0] === "string" && TIME.test(x[0]) && typeof x[1] === "string" && x[1].trim().length > 0)
        .slice(0, 20)
        .map(([t, label]) => [t, label.trim().slice(0, 60)] as [string, string])
    : [];
  const n = typeof o.n === "string" && o.n.trim() ? o.n.trim().slice(0, 40) : undefined;
  return { d: o.d, ...(n ? { n } : {}), l: o.l === "ar" ? "ar" : "en", p };
}

export function shareLink(c: SharedCountdown): string {
  const clean = cleanShared(c);
  if (!clean) throw new Error("bad countdown");
  return `${SHARE_PAGE}#c=${toB64Url(JSON.stringify(clean))}`;
}

export function readShareLink(url: string): SharedCountdown | null {
  const m = /#c=([A-Za-z0-9_-]+)/.exec(url);
  if (!m) return null;
  try {
    return cleanShared(JSON.parse(fromB64Url(m[1])));
  } catch {
    return null;
  }
}
