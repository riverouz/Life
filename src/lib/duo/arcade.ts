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
