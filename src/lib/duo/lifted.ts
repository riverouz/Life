/** What this phone has already seen opening, so plates and envelopes open in front of each of them once, whoever was second. */
const KEY = "life-duo-lifted";
export function sawOpen(id: string): boolean {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]).includes(id);
  } catch {
    return false;
  }
}
export function markOpen(id: string): void {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
    localStorage.setItem(KEY, JSON.stringify([id, ...list.filter((x) => x !== id)].slice(0, 60)));
  } catch {}
}
