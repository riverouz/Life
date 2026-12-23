"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePhoto } from "@/lib/duo/useDuo";
import { grow, type Grown } from "@/lib/grow";
import { Icon } from "../Icon";
import { useBackClose, Within } from "../ui";
import { useUs } from "./useUs";

export function BackArrow() {
  return <Icon name="chevronLeft" className="size-7" />;
}

/** A panel from the bottom, for a short choice. */
export function Pan({ onClose, title, children }: { onClose: () => void; title?: ReactNode; children: ReactNode }) {
  const { w } = useUs();
  const box = useRef<HTMLDivElement>(null);
  const layer = useBackClose(true, onClose);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    // A box to write in keeps the focus it asked for, so the keyboard comes up.
    if (!box.current?.contains(before)) box.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      before?.focus?.();
    };
    // Only when it opens and closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="u u-shade" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className="u-pan" role="dialog" aria-modal="true" tabIndex={-1} style={{ outline: "none" }}>
        {title && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <h2 className="u-h u-grow">{title}</h2>
            <button className="u-round u-mist" onClick={onClose} aria-label={w("close")}><Icon name="close" className="size-5" /></button>
          </div>
        )}
        <Within layer={layer}>{children}</Within>
      </div>
    </div>
  );
}

/** A full screen over the tabs, with its own way back. */
export function Over({ onClose, title, right, head, tone = "", children }: { onClose: () => void; title: ReactNode; right?: ReactNode;
  /** A header of its own gets the way out to put on its button. */
  head?: ReactNode | ((leave: () => void) => ReactNode); tone?: string; children: ReactNode }) {
  const { w } = useUs();
  const box = useRef<HTMLDivElement>(null);
  const grown = useRef<Grown | null>(null);
  // Out of the card that was tapped, and back into it.
  useLayoutEffect(() => {
    if (!box.current) return;
    const g = (grown.current = grow(box.current));
    return () => g?.drop();
  }, []);
  const leave = () => (grown.current ? grown.current.close(onClose) : onClose());
  const layer = useBackClose(true, leave);
  useEffect(() => {
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);
  return (
    <div ref={box} className={`u u-over ${tone}`} role="dialog" aria-modal="true">
      <div className="u-over-in">
        {(typeof head === "function" ? head(leave) : head) ?? (
          <header className="u-head">
            <button className="u-round" onClick={leave} aria-label={w("back")}><BackArrow /></button>
            <h1 className="u-h">{title}</h1>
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
export function PickPhoto({ camera, className, children, onPick, label }: { camera?: boolean; className?: string; children: ReactNode; onPick: (b: Blob) => void; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className={className} aria-label={label} onClick={() => input.current?.click()}>{children}</button>
      <input
        ref={input} type="file" accept="image/*" hidden {...(camera ? { capture: "environment" as const } : {})}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          const { shrink } = await import("@/lib/photos");
          onPick(await shrink(f));
        }}
      />
    </>
  );
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A number that runs to its new value instead of jumping there. */
export function Count({ n, show = (x) => Math.round(x).toLocaleString("en-US"), className, style }: { n: number; show?: (n: number) => string; className?: string; style?: CSSProperties }) {
  const [at, setAt] = useState(n);
  const from = useRef(n);
  useEffect(() => {
    const a = from.current;
    if (a === n) return;
    let id = 0;
    const t0 = performance.now(), len = calm() ? 1 : 520;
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
