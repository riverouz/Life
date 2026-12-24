import { useCallback, useEffect, useState } from "react";
import { onLive, sendLive } from "@/lib/duo/store";

/**
 * What the other one is about to do, while both sit at the same game: the column under their finger, the card they
 * turned, the word they are typing. It belongs to one step of one game and is gone as soon as that step is over.
 * Nothing is stored, and an older Life never says it.
 */
export function useTheir(what: "aim" | "in" | "guess", game: string, step: number): [string | null, (v: string | null) => void] {
  const [got, setGot] = useState<{ at: string; v: string | null } | null>(null);
  const at = `${game} ${step}`;
  useEffect(() => onLive(what, (p) => {
    if (typeof p.game === "string" && (p.v === null || (typeof p.v === "string" && p.v.length <= 60))) setGot({ at: `${p.game} ${p.step}`, v: p.v });
  }), [what]);
  const tell = useCallback((v: string | null) => sendLive(what, { game, step, v }), [what, game, step]);
  return [got?.at === at ? got.v : null, tell];
}
