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

export type GameTallyRow = {
  kind: string;
  mine: number;
  theirs: number;
  draws: number;
  total: number;
  best_meld: number | null;
};

/** Aggregates all-time rivalry tallies across arcade games for the scorecard header and bars. */
export function summarizeRivalry(rows: readonly GameTallyRow[]) {
  let mineTotal = 0;
  let theirsTotal = 0;
  let drawsTotal = 0;
  let totalGames = 0;
  let bestMeld: number | null = null;
  let topKind: string | null = null;
  let topTotal = 0;

  for (const r of rows) {
    mineTotal += r.mine;
    theirsTotal += r.theirs;
    drawsTotal += r.draws;
    totalGames += r.total;
    if (r.best_meld !== null && (bestMeld === null || r.best_meld < bestMeld)) {
      bestMeld = r.best_meld;
    }
    if (r.total > topTotal) {
      topTotal = r.total;
      topKind = r.kind;
    }
  }

  return {
    mineTotal,
    theirsTotal,
    drawsTotal,
    totalGames,
    bestMeld,
    topKind,
    shareOf: (r: GameTallyRow) => {
      const dec = r.mine + r.theirs;
      return dec > 0 ? Math.round((r.mine / dec) * 100) : 50;
    },
  };
}

export const REPLAYABLE_KINDS: ReadonlySet<GameKind> = new Set<GameKind>(["four", "dots", "pairs", "flip"]);

export function canReplayGame(kind: GameKind, played: number): boolean {
  return played > 0 && REPLAYABLE_KINDS.has(kind);
}

export function initialReplayStep(kind: GameKind): number {
  return kind === "dots" ? 1 : 0;
}
