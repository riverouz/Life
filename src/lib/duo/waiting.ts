import type { Cake, Game, Reveal } from "./types";

/**
 * What has waited for me long enough to be worth a gentle word, the longest first. A plate that was
 * eaten comes before everything, because that is news.
 */
export type Waiting = { at: number } & ({ k: "eaten" | "plate"; r: Reveal } | { k: "cake"; cake: Cake } | { k: "game"; g: Game });
const HOUR = 3_600_000;
/** How long a plate stays alone under its lid. The database does the eating (duo.eat). */
export const PLATE_HOURS = 12;

export function waitingFor(
  s: { me: string | null; reveals: readonly Reveal[]; cakes: readonly Cake[] },
  games: readonly Game[],
  now: number,
  { seen, on }: { seen: (id: string) => boolean; /** The meal Home already leads with. */ on?: { day: string; slot: string } },
): Waiting[] {
  const eaten: Waiting[] = [], rest: Waiting[] = [];
  for (const r of s.reveals) {
    if (r.kind !== "meal" || r.opened_at) continue;
    const at = Date.parse(r.created_at);
    if (r.eaten_at) {
      if (now - Date.parse(r.eaten_at) < 48 * HOUR && !seen(`eaten-${r.id}`)) eaten.push({ k: "eaten", r, at });
    } else if (s.me && r.done.length && !r.done.includes(s.me) && now - at < PLATE_HOURS * HOUR && !(on && on.day === r.day && on.slot === r.slot)) rest.push({ k: "plate", r, at });
  }
  for (const c of s.cakes) if (c.theirs_in && !c.mine && !c.done_at && c.in_at && now - Date.parse(c.in_at) > HOUR) rest.push({ k: "cake", cake: c, at: Date.parse(c.in_at) });
  for (const g of games) if (g.moves > 0 && now - Date.parse(g.moved_at) > HOUR) rest.push({ k: "game", g, at: Date.parse(g.moved_at) });
  return [...eaten.sort((a, b) => b.at - a.at), ...rest.sort((a, b) => a.at - b.at)];
}

/** The hours in which this phone may be told: from an hour after waking up, at ten at the earliest, to well before bed and never past nine. */
export function nudgeHours(wake: string, bed: string): [from: number, to: number] {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const from = Math.max(600, Math.min(m(wake) + 60, 960)), late = m(bed);
  return [from, Math.max(from + 60, Math.min(1260, late > 720 ? late - 90 : 1260))];
}
