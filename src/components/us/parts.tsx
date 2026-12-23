"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePhoto } from "@/lib/duo/useDuo";
import { Icon } from "../Icon";
import { useBackClose } from "../ui";
import { useUs } from "./useUs";

export function BackArrow() {
  return <Icon name="chevronLeft" className="size-7" />;
}

/** A panel from the bottom, for a short choice. */
export function Pan({ onClose, title, children }: { onClose: () => void; title?: ReactNode; children: ReactNode }) {
  const { w } = useUs();
  const box = useRef<HTMLDivElement>(null);
  useBackClose(true, onClose);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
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
        {children}
      </div>
    </div>
  );
}

/** A full screen over the tabs, with its own way back. */
export function Over({ onClose, title, right, tone = "", children }: { onClose: () => void; title: ReactNode; right?: ReactNode; tone?: string; children: ReactNode }) {
  const { w } = useUs();
  useBackClose(true, onClose);
  useEffect(() => {
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);
  return (
    <div className={`u u-over ${tone}`} role="dialog" aria-modal="true">
      <div className="u-over-in">
        <header className="u-head">
          <button className="u-round" onClick={onClose} aria-label={w("back")}><BackArrow /></button>
          <h1 className="u-h">{title}</h1>
          <span>{right}</span>
        </header>
        {children}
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
export function Count({ n, show = (x) => Math.round(x).toLocaleString("en-US"), className }: { n: number; show?: (n: number) => string; className?: string }) {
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
  return <b className={className}>{show(at)}</b>;
}

/** The big number: each digit is a wheel that rolls into place. */
export function Roll({ n, className = "" }: { n: number; className?: string }) {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setUp(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  const digits = String(n).split("");
  return (
    <b className={`u-roll ${className}`} dir="ltr" role="text" aria-label={String(n)}>
      {digits.map((d, i) => (
        <span key={digits.length - i} aria-hidden><i style={{ transform: `translateY(${-10 * (up ? Number(d) : (Number(d) + 7) % 10)}%)`, transitionDelay: `${i * 40}ms` }}>{[...Array(10)].map((_, k) => <em key={k}>{k}</em>)}</i></span>
      ))}
    </b>
  );
}
