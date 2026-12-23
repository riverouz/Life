import { hillAt } from "./garden";

/**
 * The wedding goes up on the hill behind the two of them. Every piece has its own day, counted back
 * from the wedding, so both phones see the same hill and something new stands there every few days:
 * first the lights, bulb by bulb, then the chairs, the cake, and at the end the guests.
 * It keeps to the skyline and the sky above it; the meadow below belongs to the garden.
 */
export const BUILD_FROM = 100;
/** `at` is how many days before the wedding it turns up. */
export type Bulb = { at: number; x: number; y: number; hue: number };
export type Chair = { at: number; x: number; y: number; back: boolean; right: boolean };
export type Guest = { at: number; x: number; y: number; who: number; right: boolean };

/** The wire's two ends on each side: the pole's top, and the top of the arch. The right side mirrors the left. */
export const POLE = { x: 12, top: 196, foot: 340 } as const;
const HANG = [POLE.x, POLE.top + 4, 98, 250, 195, 234] as const;
export const WIRE = `M${HANG[0]} ${HANG[1]}Q${HANG[2]} ${HANG[3]} ${HANG[4]} ${HANG[5]}`;
const on = (a: number, c: number, b: number, t: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b;
const mirror = (x: number, right: boolean) => (right ? 390 - x : x);

const A_SIDE = 9;
/** From both poles towards the arch, one bulb every second day. */
export const BULBS: readonly Bulb[] = Array.from({ length: A_SIDE * 2 }, (_, i) => {
  const step = Math.floor(i / 2), right = i % 2 === 1, t = (step + 0.62) / A_SIDE;
  return { at: 99 - i * 2, x: mirror(on(HANG[0], HANG[2], HANG[4], t), right), y: on(HANG[1], HANG[3], HANG[5], t), hue: step % 3 };
});

const SEATS: readonly (readonly [x: number, back: boolean])[] = [[75, true], [64, false], [53, true], [42, false], [31, true]];
const seatAt = (i: number) => {
  const [x, back] = SEATS[Math.floor(i / 2)], right = i % 2 === 1;
  return { x: mirror(x, right), y: Math.round(hillAt(mirror(x, right)) + (back ? 4 : 19)), back, right };
};
/** Nearest the arch first, one on each side. */
export const CHAIRS: readonly Chair[] = Array.from({ length: 10 }, (_, i) => ({ at: 64 - i * 3, ...seatAt(i) }));
/** They find their chairs in the last month. */
const COMING = [30, 27, 24, 20, 17, 13, 10, 7, 4, 1] as const;
export const GUESTS: readonly Guest[] = COMING.map((at, i) => {
  const s = seatAt(i);
  return { at, x: s.x, y: s.y, right: s.right, who: i };
});
/** The table, then the three tiers from the bottom up, then the two of them on top. */
export const CAKE = { x: 371, y: Math.round(hillAt(371)) + 32, at: [35, 28, 21, 14, 3] } as const;
export const GIFTS = { x: 21, y: Math.round(hillAt(21)) + 24, at: [32, 18, 9] } as const;

/** What stands on the hill with this many days left. After the wedding it stays a week, then only the lights do. */
export function standing(left: number | null): (at: number) => boolean {
  if (left === null || left > BUILD_FROM) return () => false;
  return (at) => (left < -7 ? at > 64 : at >= left);
}
/** Whether a piece turned up since this phone last looked. */
export const isNew = (at: number, seen: number | null, left: number | null): boolean => left !== null && at >= left && (seen === null || at < seen);
