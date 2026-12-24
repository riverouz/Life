import { sawOpen } from "@/lib/duo/lifted";
import { gameView } from "./games/view";
import type { Game } from "@/lib/duo/types";
import type { Us } from "./useUs";

const READ = "life-duo-read";
export const readAt = (): string => {
  try {
    return localStorage.getItem(READ) ?? "";
  } catch {
    return "";
  }
};
export function markRead(at: string): void {
  try {
    if (at > readAt()) localStorage.setItem(READ, at);
  } catch {}
}
export function unread({ s }: Pick<Us, "s">): number {
  const from = readAt();
  return s.posts.filter((p) => p.author !== s.me && !p.gone_at && p.created_at > from && !p.meta.night).length;
}
/** A story both have said their part in, and that I haven't read. */
export const toRead = (g: Game): boolean => g.kind === "lines" && !!g.over_at && !sawOpen(g.id);
/** Games that wait for me. */
export function myMoves(us: Pick<Us, "s">): Game[] {
  return us.s.games.filter((g) => (g.over_at ? toRead(g) : gameView(us.s, g).mine));
}
