"use client";
import { startTransition, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { isTopLayer } from "@/lib/back";
import { usePhoto } from "@/lib/duo/useDuo";
import { holdStill } from "@/lib/feel";
import { Way } from "@/lib/grow";
import { leaveGhost, pullAway, slideOut } from "@/lib/pull";
import { Icon } from "../Icon";
import { useBackClose, Within } from "../ui";
import { isEditableTarget } from "../UndoBar";
import { useUs } from "./useUs";

export function BackArrow() {
  return <Icon name="chevronLeft" className="size-7" />;
}

/** A panel from the bottom, for a short choice. It comes down with the finger, too. */
export function Pan({ onClose, title, children }: { onClose: () => void; title?: ReactNode; children: ReactNode }) {
  const { w } = useUs();
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const shut = useRef(onClose);
  useEffect(() => { shut.current = onClose; });
  // Pulled down, sent back or tapped away, it slides out first. Taken away by a choice made in it, its picture does.
  const gone = useRef(false);
  // The finger that held a message to open this is still down: lifting it is no tap beside the panel.
  const pressed = useRef(false);
  const leave = () => {
    if (gone.current || !box.current) return;
    gone.current = true;
    slideOut(box.current, box.current.parentElement, () => shut.current());
  };
  const layer = useBackClose(true, leave);
  useLayoutEffect(() => {
    const panel = box.current, shade = panel?.parentElement;
    if (!panel || !shade) return;
    const letGo = pullAway(panel, shade, () => { gone.current = true; shut.current(); });
    return () => {
      letGo();
      if (!gone.current) leaveGhost(shade);
    };
  }, []);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    // A box to write in keeps the focus it asked for, so the keyboard comes up.
    if (!box.current?.contains(before)) box.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && leave();
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      before?.focus?.();
    };
    // Only when it opens and closes.
  }, []);
  return (
    <div className="u u-shade" onPointerDown={(e) => { pressed.current = e.target === e.currentTarget; }} onClick={(e) => pressed.current && e.target === e.currentTarget && leave()}>
      <div ref={box} className="u-pan" role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} tabIndex={-1} style={{ outline: "none" }}>
        <i className="u-grab" aria-hidden />
        {title && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <h2 id={titleId} className="u-h u-grow">{title}</h2>
            <button data-paper className="u-round u-mist" onClick={leave} aria-label={w("close")}><Icon name="close" className="size-5" /></button>
          </div>
        )}
        <Within layer={layer}>{children}</Within>
      </div>
    </div>
  );
}

/** A full screen over the tabs, with its own way back. */
export function Over({ onClose, title, right, head, tone = "", turn, children }: { onClose: () => void; title: ReactNode; right?: ReactNode;
  /** For a screen of several pages, past its first one: back turns a page instead of closing it. */
  turn?: (() => void) | null;
  /** A header of its own gets the way out to put on its button. */
  head?: ReactNode | ((leave: () => void) => ReactNode); tone?: string; children: ReactNode }) {
  const { w } = useUs();
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  // Out of the card that was tapped, and back into it.
  const [way] = useState(() => new Way());
  useLayoutEffect(() => {
    if (box.current) way.open(box.current);
    return () => way.drop();
  }, [way]);
  const leave = () => way.leave(onClose);
  // Only a step back uses up its place in the page history, so only that one asks for a new place.
  const [turned, setTurned] = useState(0);
  const layer = useBackClose(true, () => { if (!turn) return leave(); setTurned((n) => n + 1); turn(); }, turned);
  const escRef = useRef({ turn, onClose });
  useEffect(() => {
    escRef.current = { turn, onClose };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || isEditableTarget(e.target) || !isTopLayer(layer)) return;
      const { turn: t, onClose: close } = escRef.current;
      if (t) {
        setTurned((n) => n + 1);
        t();
      } else {
        way.leave(close);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [layer, way]);
  useEffect(() => {
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);
  return (
    <div ref={box} className={`u u-over ${tone}`} role="dialog" aria-modal="true" aria-labelledby={!head ? titleId : undefined}>
      <div className="u-over-in">
        {(typeof head === "function" ? head(leave) : head) ?? (
          <header className="u-head">
            <button data-paper className="u-round" onClick={turn ?? leave} aria-label={w("back")}><BackArrow /></button>
            <h1 id={titleId} className="u-h">{title}</h1>
            <span>{right}</span>
          </header>
        )}
        <Within layer={layer}>{children}</Within>
      </div>
    </div>
  );
}

export function Photo({ path, alt = "", className }: { path: string | null | undefined; alt?: string; className?: string }) {
  const url = usePhoto(path);
  // A blob from this phone's own cache: next/image has nothing to add.
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={alt} className={className} draggable={false} /> : <span className={className} style={{ display: "block" }} />;
}

/** Opens the camera or the gallery and hands back a picture small enough to send. */
export function PickPhoto({ camera, many, className, children, onPick, label }: { camera?: boolean; /** Several at once; each is handed over by itself. */ many?: boolean; className?: string; children: ReactNode; onPick: (b: Blob) => void; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className={className} aria-label={label} onClick={() => input.current?.click()}>{children}</button>
      <input
        ref={input} type="file" accept="image/*" hidden multiple={many} {...(camera ? { capture: "environment" as const } : {})}
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (!files.length) return;
          const { shrink } = await import("@/lib/photos");
          for (const f of files) onPick(await shrink(f));
        }}
      />
    </>
  );
}

/** A number that runs to its new value instead of jumping there. */
export function Count({ n, show = (x) => Math.round(x).toLocaleString("en-US"), className, style }: { n: number; show?: (n: number) => string; className?: string; style?: CSSProperties }) {
  const [at, setAt] = useState(n);
  const from = useRef(n);
  useEffect(() => {
    const a = from.current;
    if (a === n) return;
    let id = 0;
    const t0 = performance.now(), len = holdStill() ? 1 : 520;
    const tick = (now: number) => {
      const u = Math.min(1, (now - t0) / len), e = 1 - (1 - u) ** 3;
      from.current = u < 1 ? a + (n - a) * e : n;
      setAt(from.current);
      if (u < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [n]);
  return <b className={className} style={style}>{show(at)}</b>;
}

/** A number whose digits roll: up when it grows, down when it shrinks. Only the ones that changed move. */
export function Roll({ value, className = "" }: { value: string; className?: string }) {
  const [was, setWas] = useState({ value, up: true, turn: 0, from: value });
  if (was.value !== value) {
    const nv = parseFloat(value), ov = parseFloat(was.value);
    const up = Number.isFinite(nv) && Number.isFinite(ov) ? nv >= ov : value >= was.value;
    setWas({ value, up, turn: was.turn + 1, from: was.value });
  }
  // Digits are matched from the end, so 9 to 10 rolls the last one and lets the new one in.
  const old = was.from, shift = old.length - value.length;
  return (
    <span className={`u-roll ${className}`} dir="ltr" data-way={was.up ? "up" : "down"}>
      {[...value].map((c, i) => {
        const same = was.turn === 0 || old[i + shift] === c;
        return <span key={`${value.length - i}${same ? "" : `-${was.turn}`}`} data-new={!same || undefined}>{c}</span>;
      })}
    </span>
  );
}

/** False for the first two frames of a page. The first screenful then comes up by itself, and what lies under it follows once that stands. */
export function useBelow(): boolean {
  const [below, setBelow] = useState(false);
  useEffect(() => {
    let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => startTransition(() => setBelow(true))); });
    return () => cancelAnimationFrame(id);
  }, []);
  return below;
}
