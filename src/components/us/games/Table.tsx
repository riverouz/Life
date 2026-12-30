"use client";
import type { ReactNode, Ref } from "react";
import type { Role } from "@/lib/duo/types";
import { Bean, type BeanProps } from "../Bean";

export type Seat = { role: Role; on: boolean; score: number | null; says: string | null; bean: Pick<BeanProps, "face" | "act"> };

/**
 * The two of them across a table: theirs is the far half of the screen, mine the near half,
 * and the half whose turn it is lights up in its owner's colour. No reading needed.
 */
export function Table({ them, me, slot, foot, children }: { them: Seat; me: Seat; slot?: Ref<HTMLDivElement>; foot?: ReactNode; children: ReactNode }) {
  // The line about the turn keeps its place when it has nothing to say, so the board never moves under a finger.
  const side = (s: Seat, near: boolean) => (
    <section className={`g-side ${near ? "g-near" : "g-far"}`} data-role={s.role} data-on={s.on} aria-current={s.on ? "true" : undefined}>
      <Bean role={s.role} {...s.bean} look={near ? 3 : -3} touch />
      <div className="g-tell">
        {s.score !== null && <b className="u-big u-num">{s.score}</b>}
        <p className="u-h" data-quiet={!s.says || undefined}>{s.says ?? "\u00a0"}</p>
        {near && (foot ?? <div ref={slot} className="g-act" />)}
      </div>
    </section>
  );
  return (
    <div className="g-table">
      {side(them, false)}
      <div className="g-mid" data-role={me.role} data-on={me.on}>{children}</div>
      {side(me, true)}
    </div>
  );
}

/** One of them peeking over the top of something, with what they have to say beside them. */
export function Peek({ role, bean, says, children }: { role: Role; bean: Pick<BeanProps, "face" | "act">; says: ReactNode; children?: ReactNode }) {
  return (
    <div className="g-peek">
      <Bean role={role} {...bean} look={-3} touch />
      <div><p className="g-say" data-role={role}>{says}</p>{children}</div>
    </div>
  );
}
