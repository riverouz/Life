"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { vibrate } from "@/lib/haptics";
import { Icon, type IconName } from "../../Icon";
import { useUs } from "../useUs";

/** Tap for one step, hold to run. A finger that starts to scroll never counts. */
export function useHold(go: (() => void) | null) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ran = useRef(false);
  const latest = useRef(go);
  useEffect(() => {
    latest.current = go;
  });
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  return {
    disabled: !go,
    onPointerDown: () => {
      ran.current = false;
      stop();
      const run = () => {
        if (!latest.current) return;
        ran.current = true;
        vibrate("tick");
        latest.current();
        timer.current = setTimeout(run, 95);
      };
      timer.current = setTimeout(run, 420);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      stop();
      if (ran.current) return void (ran.current = false);
      vibrate("tap");
      latest.current?.();
    },
  };
}

export type NumProps = {
  id?: string;
  icon: IconName;
  title: string;
  /** What to show in big type. */
  value: string;
  unit?: ReactNode;
  tone: string;
  /** Not logged yet on this day: the number is the last one, shown faintly, and a tap keeps it. */
  carried?: boolean;
  onKeep?: () => void;
  onMinus: (() => void) | null;
  onPlus: (() => void) | null;
  /** 0 to 1: how full the tile is. */
  full?: number;
  fromWatch?: boolean;
  wide?: boolean;
  lit?: boolean;
};

/** A number with a big minus and plus. Everything it does is saved at once. */
export function Num(p: NumProps) {
  const { w } = useUs();
  const minus = useHold(p.onMinus);
  const plus = useHold(p.onPlus);
  const number = (
    <>
      <span className="u-num l-n" dir="ltr">{p.value}</span>
      {p.unit != null && <span className="l-unit">{p.unit}</span>}
    </>
  );
  return (
    <section id={p.id} className={`l-tile ${p.tone}`} data-wide={p.wide || undefined} data-lit={p.lit || undefined} aria-label={p.title}>
      {p.full !== undefined && <span className="l-fill" aria-hidden style={{ "--v": Math.min(1, p.full) } as CSSProperties} />}
      <h2 className="l-name"><Icon name={p.icon} className="size-6" /><span>{p.title}</span>{p.fromWatch && <span className="l-watch" role="img" aria-label={w("log.watch")}><Icon name="watch" className="size-5" /></span>}</h2>
      {p.onKeep && <button className="l-keep" data-on={!p.carried} tabIndex={-1} aria-hidden onClick={p.carried ? p.onKeep : undefined}><Icon name="check" className="size-5" /></button>}
      {p.carried ? (
        <button className="l-value" data-carried onClick={p.onKeep} aria-label={`${w("log.keep")}: ${p.value}`}>{number}</button>
      ) : (
        <p className="l-value" aria-live="polite">{number}</p>
      )}
      <div className="l-pm">
        <button className="l-btn" aria-label={`${w("log.less")}: ${p.title}`} {...minus}><Icon name="minus" className="size-7" /></button>
        <button className="l-btn l-plus" aria-label={`${w("log.plus")}: ${p.title}`} {...plus}><Icon name="plus" className="size-8" /></button>
      </div>
    </section>
  );
}
