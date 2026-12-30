import { daysBetween, type Day } from "../dates";

export type RoomItem = {
  id: string;
  en: string;
  ar: string;
  unlock: string; // human hint
  need: (stats: RoomStats) => boolean;
};

export type RoomStats = {
  games: number;
  posts: number;
  goals: number;
  days: number;
};

export const ROOM_ITEMS: readonly RoomItem[] = [
  { id: "rug", en: "Warm rug", ar: "زولية دافية", unlock: "Start", need: () => true },
  { id: "lamp", en: "Cozy lamp", ar: "مصباح دافي", unlock: "10 messages", need: (s) => s.posts >= 10 },
  { id: "plant", en: "Window plant", ar: "نبتة حلوة", unlock: "1 game", need: (s) => s.games >= 1 },
  { id: "tea", en: "Tea tray", ar: "صينية شاي", unlock: "3 games", need: (s) => s.games >= 3 },
  { id: "books", en: "Bookshelf", ar: "مكتبة صغيرة", unlock: "1 goal", need: (s) => s.goals >= 1 },
  { id: "frames", en: "Wall frames", ar: "إطارات صور", unlock: "7 days", need: (s) => s.days >= 7 },
];

export const ROOM_PETS = [
  { id: "none", en: "No pet", ar: "بدون" },
  { id: "cat", en: "Cat", ar: "بزونة" },
  { id: "bird", en: "Bird", ar: "عصفور" },
  { id: "bunny", en: "Bunny", ar: "أرنب" },
] as const;

export type RoomPet = (typeof ROOM_PETS)[number]["id"];

export function countRoomActiveDays(o: {
  blooms: readonly { day: string }[];
  days: readonly { day: string }[];
  reveals: readonly { day: string }[];
  today: Day;
  wedding?: string | null;
}): number {
  const active = new Set([
    ...o.blooms.map((x) => x.day),
    ...o.days.map((x) => x.day),
    ...o.reveals.map((x) => x.day),
  ]).size;
  if (o.wedding && /^\d{4}-\d{2}-\d{2}$/.test(o.wedding)) {
    const married = daysBetween(o.wedding as Day, o.today);
    if (married >= 0) return Math.max(active, married + 1);
  }
  return active;
}

export function unlockedItems(stats: RoomStats): string[] {
  return ROOM_ITEMS.filter((it) => it.need(stats)).map((it) => it.id);
}
