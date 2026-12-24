"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { vibrate } from "@/lib/haptics";
import { Icon, type IconName } from "../../Icon";
import { Roll } from "../parts";
import { useUs } from "../useUs";

/** Tap for one step, hold to run, and it runs faster the longer it's held. A finger that starts to scroll never counts. */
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
      let wait = 110;
      const run = () => {
        // Held on past the last step: it says so once.
        if (!latest.current) return void (ran.current && vibrate("edge"));
        ran.current = true;
        vibrate("tick");
        latest.current();
        timer.current = setTimeout(run, (wait = Math.max(42, wait * 0.94)));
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
  /** A picture that shows the number, in place of the icon. */
  art?: ReactNode;
  /** The one number that's tapped most: its plus stands out. */
  main?: boolean;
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
      <Roll className="u-num l-n" value={p.value} />
      {p.unit != null && <span className="l-unit">{p.unit}</span>}
    </>
  );
  return (
    <section id={p.id} className={`l-tile ${p.tone}`} data-wide={p.wide || undefined} data-main={p.main || undefined} data-art={p.art ? "" : undefined} data-lit={p.lit || undefined} aria-label={p.title}>
      {p.art && <span className="l-art">{p.art}</span>}
      <h2 className="l-name">{!p.art && <Icon name={p.icon} className="size-6" />}<span>{p.title}</span>{p.fromWatch && <span className="l-watch" role="img" aria-label={w("log.watch")}><Icon name="watch" className="size-5" /></span>}</h2>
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

/** Something already noted today: small, with its number and a tick. A tap opens it again. */
export function Mini({ id, icon, art, title, value, unit, wide, onOpen }: { id: string; icon?: IconName; art?: ReactNode; title: string; value?: string; unit?: ReactNode; wide?: boolean; onOpen: () => void }) {
  const { myRole } = useUs();
  return (
    <button id={id} className="l-mini u-mist" data-wide={wide || undefined} aria-label={value ? `${title}: ${value}` : title} onClick={() => { vibrate("tap"); onOpen(); }}>
      {art ?? (icon && <Icon name={icon} className="size-6" />)}
      {wide && <span>{title}</span>}
      <span className="u-grow">{value && <b className="u-num" dir="ltr">{value}</b>}{unit != null && <small> {unit}</small>}</span>
      <span className="u-tick" data-on data-role={myRole}><Icon name="check" className="size-5" /></span>
    </button>
  );
}
