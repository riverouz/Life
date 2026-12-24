/** The month's story asks about another day than the page does, so a few answers are kept, not only one. */
const KEPT = 3;

/**
 * A sum that remembers its last answers: asked again with the very same things, by whichever part of the
 * page, it hands back the same object without counting again.
 */
export function keepLast<A extends readonly unknown[], T>(sum: (...a: A) => T): (...a: A) => T {
  let had: { a: A; x: T }[] = [];
  return (...a) => {
    const same = had.find((h) => h.a.length === a.length && h.a.every((v, i) => Object.is(v, a[i])));
    if (same) return same.x;
    const x = sum(...a);
    had = [{ a, x }, ...had].slice(0, KEPT);
    return x;
  };
}
