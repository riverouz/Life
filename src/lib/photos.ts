"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type Photo } from "./db";
import type { Day } from "./dates";
import { newId } from "./entries";
import { fitSize } from "./photoSize";

export { fitSize };

/** Shrinks a camera photo to at most `max` px on its long side, as a JPEG. Keeps phones light. */
export async function shrink(file: Blob, max = 1280, quality = 0.82): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const { w, h } = fitSize(bmp.width, bmp.height, max);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return new Promise((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", quality));
}

export async function addPhoto(kind: string, day: Day, tag: string, file: Blob): Promise<string> {
  const blob = await shrink(file);
  const id = newId();
  await db.photos.put({ id, kind, day, tag, blob, at: new Date().toISOString() });
  return id;
}

export async function removePhoto(id: string) {
  await db.photos.delete(id);
}

/** Photos of one kind, oldest first. `undefined` while loading. */
export function usePhotos(kind: string): Photo[] | undefined {
  return useLiveQuery(async () => {
    const rows = await db.photos.where("kind").equals(kind).toArray();
    return rows.sort((a, b) => a.day.localeCompare(b.day) || a.at.localeCompare(b.at));
  }, [kind]);
}

/** A blob as an <img> src, released when it's no longer shown. */
export function useBlobUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}
