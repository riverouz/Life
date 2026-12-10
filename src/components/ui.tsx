"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { cssMs, reducedMotion } from "@/lib/motion";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "./Icon";

export { vibrate } from "@/lib/haptics";

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`lift rounded-3xl border border-line bg-card p-4 ${className}`}>{children}</section>;
}

export function CardTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold tracking-wide text-ink-2 uppercase">{children}</h2>
      {right}
    </div>
  );
}

export function PageHeader({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="hero-in flex items-end justify-between gap-3">
        <div className="min-w-0">
          {sub && <p className="page-kicker">{sub}</p>}
          <h1 className="page-title mt-1">{title}</h1>
        </div>
        {right}
      </div>
    </header>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "soft" | "ghost" };

export function Button({ variant = "primary", className = "", ...props }: BtnProps) {
  const styles = {
    primary: "bg-accent text-accent-ink",
    soft: "bg-sunken text-ink",
    ghost: "text-ink-2",
  }[variant];
  return (
    <button
      {...props}
      className={`press inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-semibold disabled:opacity-40 ${styles} ${className}`}
    />
  );
}

/** Bottom sheet built on <dialog>: focus trap, Esc and backdrop-close for free. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ y: number; dragging: boolean } | null>(null);
  const [present, setPresent] = useState(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const panel = panelRef.current;
    if (open) {
      if (panel) {
        panel.style.transition = "";
        panel.style.transform = "";
      }
      setPresent(true);
      if (!d.open) d.showModal();
      const frame = requestAnimationFrame(() => setInView(true));
      return () => cancelAnimationFrame(frame);
    }
    setInView(false);
    if (!d.open) {
      setPresent(false);
      return;
    }
    const reduce = reducedMotion();
    const travel = cssMs("--motion-travel", 380);
    const id = window.setTimeout(() => {
      if (panel) {
        panel.style.transition = "";
        panel.style.transform = "";
      }
      d.close();
      setPresent(false);
    }, reduce ? 0 : travel);
    return () => window.clearTimeout(id);
  }, [open]);

  const onGrabDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (reducedMotion()) return;
    dragRef.current = { y: e.clientY, dragging: true };
    e.currentTarget.setPointerCapture(e.pointerId);
    const panel = panelRef.current;
    if (!panel) return;
    panel.style.transition = "none";
  };
  const onGrabMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag?.dragging || !panel) return;
    const dy = Math.max(0, e.clientY - drag.y);
    panel.style.transform = `translateY(${dy}px)`;
  };
  const onGrabUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    dragRef.current = null;
    if (!drag?.dragging || !panel) return;
    const dy = Math.max(0, e.clientY - drag.y);
    const height = panel.getBoundingClientRect().height || 1;
    panel.style.transition = "transform var(--motion-travel) var(--ease-travel)";
    if (dy > height * 0.3) {
      panel.style.transform = "translateY(100%)";
      onClose();
      return;
    }
    panel.style.transform = "translateY(0px)";
    const clear = () => {
      panel.style.transition = "";
      panel.style.transform = "";
      panel.removeEventListener("transitionend", clear);
    };
    panel.addEventListener("transitionend", clear);
    window.setTimeout(clear, 420);
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`sheet m-0 mt-auto w-full max-w-none bg-transparent p-0 open:flex sm:mx-auto sm:max-w-md${inView ? " sheet-in" : ""}`}
    >
      <div ref={panelRef} className="sheet-panel pb-safe w-full overflow-hidden rounded-t-3xl bg-card text-ink">
        <div className="px-5 pt-2 pb-4">
          <div
            className="sheet-grab-hit"
            onPointerDown={onGrabDown}
            onPointerMove={onGrabMove}
            onPointerUp={onGrabUp}
            onPointerCancel={onGrabUp}
          >
            <div className="sheet-grab" aria-hidden />
          </div>
          <div className="flex items-center justify-between gap-3">
            <h2 className="min-w-0 text-xl font-bold">{title}</h2>
            <button onClick={onClose} aria-label={t("close.aria")} className="press grid size-11 shrink-0 place-items-center rounded-full bg-sunken text-ink">
              <Icon name="close" />
            </button>
          </div>
        </div>
        <div className="px-5 pt-4 pb-6">{present && children}</div>
      </div>
    </dialog>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-3xl bg-sunken ${className}`} />;
}
