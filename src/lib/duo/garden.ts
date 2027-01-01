import { addDays, dayRange, daysBetween, type Day } from "../dates";
import { seeded } from "./games/types";

/**
 * The garden behind the two of them. A day on which both logged something is one flower, and each
 * day between the first flower and the wedding has its own spot. The first ones stand at the
 * front corners of the meadow, the later ones farther up towards the arch, and the last ones on the arch itself.
 * Everything is worked out from the dates, so both phones draw the same garden.
 */
export type Spot = { x: number; y: number; size: number; arch: boolean };

/** The meadow in the scene's own 390 by 452 grid. */
export const ARCH = { x: 195, base: 322, top: 278, r: 34 } as const;
const curve = (a: number, c: number, b: number, t: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b;
/** Where the back hill ends and the sky starts. */
export function hillAt(x: number): number {
  if (x <= 210) {
    // x runs 0, 100, 210 along the curve; near enough to even that a few steps find it.
    let t = x / 210;
    for (let i = 0; i < 6; i++) t -= (curve(0, 100, 210, t) - x) / 210;
    return curve(330, 262, 306, t);
  }
  const t = (x - 210) / 180; // 210, 300, 390 is even
  return curve(306, 350, 284, t);
}

const LOW = 409;
/** Free grass: both sides of the two of them, and the way between them. */
const FREE: readonly [from: number, to: number, top: number][] = [[10, 82, 14], [308, 381, 14], [183, 207, 40]];

const made = new Map<number, Spot[]>();
/** `n` spots in the order they fill. */
export function spots(n: number): Spot[] {
  const count = Number.isFinite(n) ? Math.max(1, Math.min(200, Math.round(n))) : 1;
  const known = made.get(count);
  if (known) return known;
  const onArch = Math.max(1, Math.round(Math.min(18, count * 0.18)));
  const inGrass = count - onArch;
  const rnd = seeded(20_270 + count);
  const grass: Spot[] = [];
  const area = FREE.reduce((sum, [a, b, top]) => sum + (b - a) * (LOW - hillAt((a + b) / 2) - top), 0);
  while (grass.length < inGrass) {
    // The candidate farthest from every flower so far: even, but never in rows.
    let best: Spot | null = null;
    let far = -1;
    for (let k = 0; k < 30; k++) {
      let pick = rnd() * area;
      let zone = FREE[0];
      for (const z of FREE) {
        zone = z;
        pick -= (z[1] - z[0]) * (LOW - hillAt((z[0] + z[1]) / 2) - z[2]);
        if (pick < 0) break;
      }
      const x = zone[0] + rnd() * (zone[1] - zone[0]);
      const top = hillAt(x) + zone[2];
      const y = top + rnd() * (LOW - top);
      const d = Math.min(1e6, ...grass.map((g) => Math.hypot((g.x - x) * 1.35, g.y - y)));
      if (d > far) {
        far = d;
        best = { x, y, size: 0, arch: false };
      }
    }
    grass.push(best!);
  }
  const crowd = Math.min(1.25, Math.max(0.8, Math.sqrt(80 / Math.max(1, inGrass))));
  for (const g of grass) {
    g.x = Math.round(g.x * 10) / 10;
    g.y = Math.round(g.y * 10) / 10;
    // Farther up the hill is farther away.
    g.size = Math.round((0.62 + 0.72 * Math.max(0, (g.y - 300) / (LOW - 300)) ** 1.3) * crowd * 100) / 100;
  }
  // From the front corners inwards and up the hill, one side and then the other, and the way to the arch last.
  const away = (g: Spot) => Math.abs(g.x - ARCH.x) + g.y * 2.4;
  const side = (from: number, to: number) => grass.filter((g) => g.x >= from && g.x < to).sort((p, q) => away(q) - away(p));
  const [left, right, way] = [side(0, 180), side(210, 391), side(180, 210)];
  grass.length = 0;
  for (let i = 0; i < Math.max(left.length, right.length); i++) grass.push(...left.slice(i, i + 1), ...right.slice(i, i + 1));
  grass.push(...way);

  // Round the arch from both feet up, the last one at the very top.
  const arch: Spot[] = [];
  const leg = ARCH.base - ARCH.top - 18;
  const half = leg + (Math.PI * ARCH.r) / 2;
  for (let i = 0; i < onArch; i++) {
    const last = i === onArch - 1;
    const hand = i % 2 ? 1 : -1;
    const along = last ? half : (half * (Math.floor(i / 2) + 0.5)) / (onArch / 2);
    if (along <= leg) arch.push({ x: ARCH.x + hand * (ARCH.r), y: ARCH.base - 18 - along, size: 0.92, arch: true });
    else {
      const a = (along - leg) / ARCH.r;
      arch.push({ x: Math.round((ARCH.x + (last ? 0 : hand) * Math.cos(a) * ARCH.r) * 10) / 10, y: Math.round((ARCH.top - Math.sin(a) * ARCH.r) * 10) / 10, size: last ? 1.3 : 0.98, arch: true });
    }
  }
  const all = [...grass, ...arch];
  made.set(count, all);
  return all;
}

export type Flower = Spot & { day: Day; look: Look };
export type Special = "agreed" | "game" | "plates" | "kebab";
export type Look = { kind: "round" | "tulip" | "button" | "daisy" | Special; petals: string; heart: string };
export type Bloom = { day: Day; kind?: string };
const PAINT: readonly (readonly [petals: string, heart: string])[] = [
  ["#ffffff", "#ffc531"], ["#ffc531", "#f0a500"], ["#ff8a6b", "#fff0c4"], ["#ffd1c2", "#ff8a6b"], ["#ffffff", "#ff8a6b"], ["#ffc531", "#ffffff"], ["#3f7bf6", "#ffe9a8"], ["#ff8a6b", "#ffc531"],
];
const EVERYDAY = ["round", "tulip", "button", "daisy"] as const;
const SPECIAL: readonly string[] = ["agreed", "game", "plates", "kebab"];
export const isSpecial = (kind: string | undefined): kind is Special => !!kind && SPECIAL.includes(kind);
/** Every day has a flower of its own, wherever it's shown, and the kind says what the day held. */
export function lookOf(day: Day, kind?: string): Look {
  const n = daysBetween("2026-01-01", day);
  const r = seeded(n * 7919 + 13);
  const [petals, heart] = PAINT[Math.floor(r() * PAINT.length)];
  const plain = EVERYDAY[Math.floor(r() * 4)];
  return { kind: isSpecial(kind) ? kind : plain, petals, heart };
}

/**
 * All flowers so far. The wedding fills the last spot on the arch, and what grew there stays. After it the meadow
 * is planted anew, a day at a time from the front: each new flower takes the place of an old one, year after year.
 */
export function gardenOf(blooms: readonly Bloom[], wedding: Day | null): Flower[] {
  if (!blooms.length) return [];
  const list = [...blooms].sort((a, b) => a.day.localeCompare(b.day));
  const first = list[0].day;
  const last = wedding && wedding > first ? wedding : addDays(first, 99);
  const span = daysBetween(first, last) + 1;
  const place = spots(span);
  const out: Flower[] = [];
  const after: Bloom[] = [];
  const taken = new Set<number>();
  for (const { day, kind } of list) {
    if (day > last) { if (wedding && day > wedding) after.push({ day, kind }); continue; }
    const i = Math.min(place.length - 1, Math.floor((daysBetween(first, day) * place.length) / span));
    if (taken.has(i)) continue; // more days than spots: two share one
    taken.add(i);
    out.push({ ...place[i], day, look: lookOf(day, kind) });
  }
  if (!after.length || !wedding) return out;
  const own = place.filter((p) => !p.arch), meadow = own.length >= 40 ? own : spots(60).filter((p) => !p.arch);
  const now = new Map<Spot, Flower>();
  for (const { day, kind } of after) {
    const spot = meadow[(daysBetween(wedding, day) - 1) % meadow.length];
    now.set(spot, { ...spot, day, look: lookOf(day, kind) });
  }
  return [...out.filter((f) => ![...now.keys()].some((p) => p.x === f.x && p.y === f.y)), ...now.values()];
}
/** Where a day's flower will stand. */
export function spotFor(day: Day, blooms: readonly Bloom[], wedding: Day | null): Spot | null {
  return gardenOf([...blooms.filter((b) => b.day !== day), { day }], wedding).find((f) => f.day === day) ?? null;
}
/** The flower under a finger, in the scene's grid. The head is what people aim at. */
export function flowerAt(list: readonly Flower[], x: number, y: number, reach = 24): Flower | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  let best: Flower | null = null;
  let near = reach;
  for (const f of list) {
    const d = Math.hypot(f.x - x, (f.arch ? f.y : f.y - 15 * f.size) - y);
    if (d < near) {
      near = d;
      best = f;
    }
  }
  return best;
}

/** The week that is told on Friday and still on Saturday, Saturday to Friday. Null on other days. */
export function recapWeek(today: Day): Day[] | null {
  const wd = new Date(`${today}T00:00:00Z`).getUTCDay();
  if (wd !== 5 && wd !== 6) return null;
  const end = wd === 5 ? today : addDays(today, -1);
  return dayRange(addDays(end, -6), end);
}
