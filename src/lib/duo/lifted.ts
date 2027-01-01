/** What this phone has already seen opening, so plates and envelopes open in front of each of them once, whoever was second. */
const KEY = "life-duo-lifted";
export function sawOpen(id: string): boolean {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) && raw.includes(id);
  } catch {
    return false;
  }
}
export function markOpen(id: string): void {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    const list = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
    localStorage.setItem(KEY, JSON.stringify([id, ...list.filter((x) => x !== id)].slice(0, 60)));
  } catch {}
}
