/** Where each page stands in the bar at the bottom, counting the plus in the middle. Every page of one's own is reached from the last. */
const SPOTS: Record<string, number> = { "/": 0, "/chat": 1, "/play": 3, "/me": 4 };
export const spotOf = (path: string): number => SPOTS[path] ?? 4;

/** Which way a page comes in: from the side its tab is on, and a page further in from beyond its tab. */
export function wayTo(from: string, to: string): "on" | "back" | null {
  if (from === to) return null;
  const step = (p: string) => (p in SPOTS ? SPOTS[p] : 5);
  const a = step(from), b = step(to);
  return a === b ? "on" : b > a ? "on" : "back";
}
