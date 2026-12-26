import type { GameKind } from "./types";

export type ArcadeFilter = "all" | "turn" | "versus" | "coop";

/** Cooperative / shared-goal games across the arcade. */
export const COOP_KINDS: ReadonlySet<GameKind> = new Set<GameKind>(["draw", "meld", "wave", "corpse", "snap"]);

export const isCoopGame = (kind: GameKind): boolean => COOP_KINDS.has(kind);

/** Filters arcade game kinds cleanly for the single-row Arcade Studio filter bar. */
export function filterArcadeGames(
  kinds: readonly GameKind[],
  filter: ArcadeFilter,
  activeTurnKinds: ReadonlySet<GameKind>,
): GameKind[] {
  if (filter === "all") return [...kinds];
  if (filter === "turn") return kinds.filter((k) => activeTurnKinds.has(k));
  if (filter === "coop") return kinds.filter((k) => COOP_KINDS.has(k));
  return kinds.filter((k) => !COOP_KINDS.has(k));
}

export type GameShareOutcome = "won" | "lost" | "draw" | "coop-win" | "coop-done";

/** Formats a concise, celebratory bilingual chat message for a finished arcade match. */
export function formatGameShareLine(opts: {
  gameName: string;
  lang: "en" | "ar";
  outcome: GameShareOutcome;
  mine?: number;
  theirs?: number;
  stake?: string | null;
}): string {
  const { gameName, lang, outcome, mine, theirs, stake } = opts;
  const score = typeof mine === "number" && typeof theirs === "number" ? ` (${mine}–${theirs})` : "";
  const stakePart = stake && stake.trim() ? ` · ${stake.trim()}` : "";
  if (lang === "ar") {
    const base =
      outcome === "won"
        ? `🏆 فزت في ${gameName}!`
        : outcome === "lost"
          ? `👏 أحسنت في ${gameName}!`
          : outcome === "draw"
            ? `🤝 تعادل في ${gameName}!`
            : outcome === "coop-win"
              ? `✨ فزنا سوا في ${gameName}!`
              : `🎲 خلصنا ${gameName}!`;
    return `${base}${score}${stakePart}`;
  }
  const base =
    outcome === "won"
      ? `🏆 Won ${gameName}!`
      : outcome === "lost"
        ? `👏 Good game in ${gameName}!`
        : outcome === "draw"
          ? `🤝 Tied in ${gameName}!`
          : outcome === "coop-win"
            ? `✨ We won ${gameName} together!`
            : `🎲 Finished ${gameName}!`;
  return `${base}${score}${stakePart}`;
}
