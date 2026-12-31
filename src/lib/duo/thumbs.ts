import { onPhotoCleanup, photoUrl, PHOTOS, smallKey } from "./store";

/**
 * Small copies of photos for pages that show many at once. A month of plates at full size is well over a
 * hundred megabytes once the phone has opened them all; at this size it's one.
 */
const SIDE = 176;
const MAX_THUMB_URLS = 120;
const urls = new Map<string, Promise<string | null>>();
function putThumbUrl(key: string, job: Promise<string | null>): void {
  if (urls.has(key)) urls.delete(key);
  urls.set(key, job);
  while (urls.size > MAX_THUMB_URLS) {
    const oldest = urls.keys().next().value;
    if (!oldest) break;
    const evicted = urls.get(oldest);
    urls.delete(oldest);
    void evicted?.then((u) => { if (u?.startsWith("blob:")) URL.revokeObjectURL(u); }).catch(() => {});
  }
}
function forgetThumb(path: string): void {
  const prev = urls.get(path);
  if (!prev) return;
  urls.delete(path);
  void prev.then((u) => { if (u?.startsWith("blob:")) URL.revokeObjectURL(u); }).catch(() => {});
}
function clearThumbs(): void {
  for (const job of urls.values()) {
    void job.then((u) => { if (u?.startsWith("blob:")) URL.revokeObjectURL(u); }).catch(() => {});
  }
  urls.clear();
}
onPhotoCleanup((path) => (path ? forgetThumb(path) : clearThumbs()));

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

const shrinkTo = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) return null;
  return small(await res.blob());
};
async function small(src: Blob): Promise<Blob | null> {
  const whole = await createImageBitmap(src);
  try {
    if (whole.width <= 0 || whole.height <= 0) return null;
    const cut = Math.min(whole.width, whole.height);
    const c = document.createElement("canvas");
    c.width = c.height = SIDE;
    const g = c.getContext("2d");
    if (!g) return null;
    g.imageSmoothingQuality = "high";
    g.drawImage(whole, (whole.width - cut) / 2, (whole.height - cut) / 2, cut, cut, 0, 0, SIDE, SIDE);
    return await new Promise<Blob | null>((done) => c.toBlob(done, "image/webp", 0.82));
  } finally {
    whole.close();
  }
}

export function thumbUrl(path: string): Promise<string | null> {
  const known = urls.get(path);
  if (known) {
    urls.delete(path);
    urls.set(path, known);
    return known;
  }
  const job = turn(async () => {
    const box = "caches" in window ? await caches.open(PHOTOS).catch(() => null) : null;
    const hit = await box?.match(smallKey(path)).catch(() => undefined);
    if (hit) return URL.createObjectURL(await hit.blob());
    const url = await photoUrl(path);
    const tiny = url ? await shrinkTo(url).catch(() => null) : null;
    if (!tiny) {
      urls.delete(path);
      return url;
    }
    await box?.put(smallKey(path), new Response(tiny)).catch(() => {});
    return URL.createObjectURL(tiny);
  });
  putThumbUrl(path, job);
  return job;
}

/** The same small copy of a photo that is only on this phone. A photo never changes, so its id is enough to know it by. */
export function ownThumb(id: string, blob: Blob): Promise<string | null> {
  const path = `own/${id}`, known = urls.get(path);
  if (known) {
    urls.delete(path);
    urls.set(path, known);
    return known;
  }
  const job = turn(async () => {
    const box = "caches" in window ? await caches.open(PHOTOS).catch(() => null) : null;
    const hit = await box?.match(smallKey(path)).catch(() => undefined);
    if (hit) return URL.createObjectURL(await hit.blob());
    const tiny = await small(blob).catch(() => null);
    if (!tiny) { urls.delete(path); return null; }
    await box?.put(smallKey(path), new Response(tiny)).catch(() => {});
    return URL.createObjectURL(tiny);
  });
  putThumbUrl(path, job);
  return job;
}
