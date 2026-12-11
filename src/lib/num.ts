/**
 * Read a number typed on any keyboard. An Arabic keyboard can type ٧٥٫٥ (or Persian ۷۵٫۵),
 * and a comma is a decimal point in many places; all of these read as 75.5.
 * Behaves like Number() otherwise, so "" is still 0 and junk is NaN.
 */
export function normalizeNum(text: string): string {
  return text
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, ".")
    .replace(/٬/g, "");
}

export function readNum(text: string): number {
  return Number(normalizeNum(text));
}
