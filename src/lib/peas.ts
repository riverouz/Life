/**
 * Whether the two characters move. They are the point of the app, so they move on every phone,
 * also one with its animations turned off; this switch, kept on the phone, is what makes them still.
 */
const KEY = "peas-still";
const subs = new Set<() => void>();
let still: boolean | null = null;

export function peasMove(): boolean {
  if (typeof window === "undefined") return true;
  if (still === null) try { still = localStorage.getItem(KEY) === "1"; } catch { still = false; }
  return !still;
}
export function setPeasMove(on: boolean): void {
  still = !on;
  try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, "1"); } catch {}
  document.documentElement.toggleAttribute("data-peas-still", !on);
  subs.forEach((f) => f());
}
export const onPeasMove = (f: () => void): (() => void) => (subs.add(f), () => void subs.delete(f));
