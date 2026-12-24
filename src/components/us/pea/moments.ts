import { onLive, peekDuo, sendLive, subscribeDuo, type State } from "@/lib/duo/store";
import { localDay } from "@/lib/dates";
import { duelScore } from "@/lib/duo/rules";
import { fromThem } from "@/lib/duo/meet";
import type { Role } from "@/lib/duo/types";
import type { Moment } from "./shows";

/** What just happened between the two phones, told to whoever is on screen to act it out. */
type Fn = (m: Moment, who?: Role) => void;
const fns = new Set<Fn>();
export const onMoment = (f: Fn): (() => void) => (fns.add(f), () => void fns.delete(f));
export const moment: Fn = (m, who) => fns.forEach((f) => f(m, who));

const FRESH = 120_000;
/** Compares two states and names the one thing worth acting out. Exported for its test. */
export function newsBetween(a: State, b: State, now = Date.now()): [Moment, string | null] | null {
  if (a.phase !== "paired") return b.phase === "paired" && a.phase === "alone" ? ["party", null] : null;
  if (b.phase !== "paired" || a.couple?.id !== b.couple?.id) return null;
  const fresh = (iso: string | null | undefined) => !!iso && now - Date.parse(iso) < FRESH;
  if (a.reveals !== b.reveals) {
    for (const r of b.reveals) {
      const was = a.reveals.find((x) => x.id === r.id);
      if (fresh(r.opened_at) && !was?.opened_at) return ["open", null];
      const who = r.done.find((u) => !was?.done.includes(u));
      if (who && fresh(was ? new Date(now).toISOString() : r.created_at)) return [r.kind === "meal" ? "plate" : "answer", who];
    }
  }
  if (a.goals !== b.goals && b.goals.some((g) => fresh(g.done_at) && a.goals.some((x) => x.id === g.id && !x.done_at))) return ["goal", null];
  if (a.duels !== b.duels) {
    const d = b.duels.find((x) => fresh(x.closed_at) && x.winner && a.duels.some((y) => y.id === x.id && !y.closed_at));
    if (d) return ["win", d.winner];
  }
  if (a.games !== b.games) {
    for (const g of b.games) {
      const was = a.games.find((x) => x.id === g.id);
      if (fresh(g.over_at) && was && !was.over_at) return g.winner ? ["win", g.winner] : ["open", null];
    }
  }
  if (a.moves !== b.moves && a.moves.length) {
    const m = b.moves.find((x) => fresh(x.at) && x.user_id !== b.me && !a.moves.some((y) => y.game_id === x.game_id && y.n === x.n));
    if (m) return ["game", m.user_id];
  }
  if (a.posts !== b.posts && a.posts.length) {
    const seen = new Set(a.posts.map((p) => p.id));
    const p = [...b.posts].reverse().find((x) => !seen.has(x.id) && fresh(x.created_at) && ["text", "photo", "sticker", "voice", "todo", "workout"].includes(x.kind));
    if (p) return [p.kind === "photo" ? "photo" : "message", p.author];
  }
  if (a.adds !== b.adds && a.adds.length) {
    const g = b.adds.find((x) => fresh(x.at) && !a.adds.some((y) => y.id === x.id));
    if (g) return ["message", g.user_id];
  }
  const them = b.members.find((m) => m.user_id !== b.me)?.user_id ?? null;
  if (!a.here.on && b.here.on) return ["here", them];
  if (!a.here.typing && b.here.typing) return ["typing", them];
  if (a.duelDays !== b.duelDays && a.duelDays.length) {
    const d = b.duels.find((x) => x.accepted_at && !x.closed_at);
    if (d) {
      const day = localDay(new Date(now).toISOString()), [p, q] = [duelScore(d, a.duelDays, b.me, day), duelScore(d, b.duelDays, b.me, day)];
      if (Math.sign(p.pull) !== Math.sign(q.pull) && q.pull !== 0) return ["game", q.pull > 0 ? b.me : them];
    }
  }
  return null;
}

let on = false;
let prev: State | null = null;
let lastSent = 0;
const roleIn = (s: State, user: string | null) => s.members.find((m) => m.user_id === user)?.role;
export function watchMoments(): void {
  if (on) return;
  on = true;
  prev = peekDuo();
  subscribeDuo(() => {
    const next = peekDuo(), was = prev;
    prev = next;
    if (!was || !fns.size || document.visibilityState !== "visible") return;
    const got = newsBetween(was, next);
    if (got) moment(got[0], roleIn(next, got[1]));
  });
  // A poke on one phone lands on the other while both are open. Nothing is stored.
  onLive("pea", (p) => {
    if (fromThem(p.kind)) return;
    const s = peekDuo(), them = s.members.find((m) => m.user_id !== s.me)?.role;
    if (them) moment(p.kind === "pet" ? "here" : "poke", them);
  });
}
export function sendPoke(kind: string): void {
  const now = Date.now();
  if (now - lastSent < 900) return;
  lastSent = now;
  sendLive("pea", { kind });
}
