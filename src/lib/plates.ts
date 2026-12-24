import { addDays, type Day } from "./dates";
import { db, type Photo } from "./db";
import { DuoError, rpc } from "./duo/client";
import { partOf } from "./duo/rules";
import { peekDuo, refresh, upload } from "./duo/store";
import type { MealSlot, Member, Reveal } from "./duo/types";
import { newId } from "./entries";
import { shrink } from "./photos";

/**
 * One photo per meal, taken once. It stays on this phone as the day's meal, and when plates are
 * shared the same picture also goes under the lid for the other one.
 */
export async function keepMeal(day: Day, slot: MealSlot, file: Blob, plate: boolean): Promise<() => Promise<void>> {
  const blob = await shrink(file);
  const before = (await db.photos.where("day").equals(day).toArray()).filter((p) => p.kind === "meal" && p.tag === slot);
  const row: Photo = { id: newId(), kind: "meal", day, tag: slot, blob, at: new Date().toISOString(), ...(plate ? { plate: "send" as const } : {}) };
  await db.photos.put(row);
  await db.photos.bulkDelete(before.map((p) => p.id));
  return async () => {
    await db.photos.delete(row.id);
    await db.photos.bulkPut(before);
  };
}

/** Puts a photo under the lid. The answer says whether both are in now. */
export async function seal(day: Day, slot: MealSlot, file: Blob): Promise<Reveal> {
  const photo = await upload(file);
  const now = await rpc<Reveal>("reveal_put", { p_kind: "meal", p_day: day, p_slot: slot, p_photo: photo });
  refresh(["reveals", "parts", "posts"], 0);
  return now;
}

/** Whether a meal photo goes under the lid by itself. */
export const platesShared = (me: Member | undefined): boolean => !!me?.share.food;

/** The moment Undo has to take a photo back before it's sent. */
const HOLD_MS = 6000;
type Opened = { day: Day; slot: MealSlot };
let onOpen: ((o: Opened) => void) | null = null;
export const onPlatesOpen = (fn: ((o: Opened) => void) | null) => void (onOpen = fn);
export function sendSoon(today: Day): void {
  setTimeout(() => void sendPlates(today).then((o) => o && onOpen?.(o)), HOLD_MS + 200);
}

let busy = false;
/** Sends the meals that are still waiting for a signal. Returns the plate that both have filled, if any. */
export async function sendPlates(today: Day): Promise<Opened | null> {
  if (busy || peekDuo().phase !== "paired") return null;
  busy = true;
  let opened: Opened | null = null;
  try {
    // Yesterday's too: a dinner photographed with no signal, or just before midnight, still goes under its lid.
    for (const p of (await db.photos.where("day").anyOf([addDays(today, -1), today]).toArray()).filter((x) => x.kind === "meal" && x.plate === "send" && Date.now() - Date.parse(x.at) >= HOLD_MS)) {
      const s = peekDuo();
      const slot = p.tag as MealSlot;
      const r = s.reveals.find((x) => x.kind === "meal" && x.day === p.day && x.slot === slot);
      // Both lids are already up: the photo is kept as my meal and nothing more is sent.
      if (!r?.opened_at && !r?.eaten_at) {
        const theirsIn = !!r && !!partOf(s.parts, r, s.members.find((m) => m.user_id !== s.me)?.user_id);
        const now = await seal(p.day, slot, p.blob).catch((e: unknown) => {
          // Refused for good: it stays my meal, and the ones after it still go.
          if (e instanceof DuoError && e.code !== "offline") return null;
          throw e;
        });
        if (now?.opened_at && (theirsIn || r?.done.length)) opened = { day: p.day, slot };
      }
      await db.photos.update(p.id, { plate: "sent" });
    }
  } catch {
    // No signal: the next open tries again.
  } finally {
    busy = false;
  }
  return opened;
}
