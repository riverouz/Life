/** The size that fits within `max` on the long side, never upscaling. */
export function fitSize(width: number, height: number, max: number): { w: number; h: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(max) || width <= 0 || height <= 0 || max <= 0) {
    return { w: 0, h: 0 };
  }
  const scale = Math.min(1, max / Math.max(width, height));
  return { w: Math.max(1, Math.round(width * scale)), h: Math.max(1, Math.round(height * scale)) };
}

/** First and latest photo of each pose, for a before and after. */
export function beforeAfter<T extends { tag: string; day: string }>(photos: readonly T[], tag: string): { before: T; after: T } | null {
  const pose = photos.filter((p) => p.tag === tag);
  if (pose.length < 2) return null;
  const sorted = [...pose].sort((a, b) => a.day.localeCompare(b.day));
  const before = sorted[0];
  const after = sorted[sorted.length - 1];
  return before.day === after.day ? null : { before, after };
}
