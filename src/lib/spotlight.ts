import { fold } from "@/lib/duo/chat";

export type SpotlightCategory = "all" | "habits" | "games" | "tasks" | "journal" | "stats" | "places";

export const SPOTLIGHT_CATEGORIES: readonly { id: SpotlightCategory; icon: string; label: { en: string; ar: string } }[] = [
  { id: "all", icon: "✨", label: { en: "All", ar: "الكل" } },
  { id: "places", icon: "🧭", label: { en: "Places", ar: "أقسام" } },
  { id: "habits", icon: "🌱", label: { en: "Habits", ar: "عادات" } },
  { id: "games", icon: "🎲", label: { en: "Games", ar: "ألعاب" } },
  { id: "tasks", icon: "☑️", label: { en: "Tasks", ar: "مهام" } },
  { id: "journal", icon: "📓", label: { en: "Journal", ar: "مذكرات" } },
  { id: "stats", icon: "📊", label: { en: "Stats", ar: "أرقام" } },
];

/** Filters Spotlight hits by category and folded bilingual text query. */
export function filterSpotlightHits<T extends { cat: Exclude<SpotlightCategory, "all">; title: string; sub: string }>(
  hits: readonly T[],
  query: string,
  category: SpotlightCategory = "all",
  limit?: number,
): T[] {
  const fq = fold(query.trim()).text;
  const scoped = category === "all" ? hits : hits.filter((x) => x.cat === category);
  const matched = fq ? scoped.filter((x) => fold(`${x.title} ${x.sub}`).text.includes(fq)) : scoped;
  const cap = limit ?? (fq || category !== "all" ? 24 : 14);
  return matched.slice(0, cap);
}

/** Moves the active keyboard highlight index up or down with wrap-around. */
export function stepSpotlightIndex(current: number, total: number, delta: 1 | -1): number {
  if (total <= 0) return -1;
  if (current < 0) return delta > 0 ? 0 : total - 1;
  return (((current + delta) % total) + total) % total;
}
