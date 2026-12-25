import { photoUrl, PHOTOS, smallKey } from "./store";

/**
 * Small copies of photos for pages that show many at once. A month of plates at full size is well over a
 * hundred megabytes once the phone has opened them all; at this size it's one.
 */
const SIDE = 176;
const urls = new Map<string, Promise<string | null>>();
let busy = 0;
const waiting: (() => void)[] = [];
/** Two at a time, so a page full of them never holds up a finger. */
async function turn<T>(job: () => Promise<T>): Promise<T> {
  if (busy >= 2) await new Promise<void>((go) => waiting.push(go));
  busy++;
  try {
    return await job();
  } finally {
    busy--;
    waiting.shift()?.();
  }
}

async function shrinkTo(url: string): Promise<Blob | null> {
  const src = await (await fetch(url)).blob();
  const whole = await createImageBitmap(src);
  const cut = Math.min(whole.width, whole.height);
  const c = document.createElement("canvas");
  c.width = c.height = SIDE;
  const g = c.getContext("2d");
  if (!g) return null;
  g.imageSmoothingQuality = "high";
  g.drawImage(whole, (whole.width - cut) / 2, (whole.height - cut) / 2, cut, cut, 0, 0, SIDE, SIDE);
  whole.close();
  return new Promise((done) => c.toBlob(done, "image/webp", 0.82));
}

export function thumbUrl(path: string): Promise<string | null> {
  const known = urls.get(path);
  if (known) return known;
  const job = turn(async () => {
    const box = "caches" in window ? await caches.open(PHOTOS).catch(() => null) : null;
    const hit = await box?.match(smallKey(path));
    if (hit) return URL.createObjectURL(await hit.blob());
    const url = await photoUrl(path);
    const small = url ? await shrinkTo(url).catch(() => null) : null;
    if (!small) {
      urls.delete(path);
      return url;
    }
    await box?.put(smallKey(path), new Response(small)).catch(() => {});
    return URL.createObjectURL(small);
  });
  urls.set(path, job);
  return job;
}
