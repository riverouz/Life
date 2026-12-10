"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
    <header className="page-hero">
      <div className="hero-in flex items-end justify-between gap-3">
        <div className="min-w-0">
          {sub && <p className="banner-kicker">{sub}</p>}
          <h1 className="mt-1 text-[2rem] leading-none font-bold tracking-tight">{title}</h1>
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
  const [present, setPresent] = useState(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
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
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setTimeout(() => {
      d.close();
      setPresent(false);
    }, reduce ? 0 : 320);
    return () => window.clearTimeout(id);
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`sheet m-0 mt-auto w-full max-w-none bg-transparent p-0 open:flex sm:mx-auto sm:max-w-md${inView ? " sheet-in" : ""}`}
    >
      <div className="sheet-panel pb-safe w-full overflow-hidden rounded-t-3xl bg-card text-ink">
        <div className="sheet-hero px-5 pt-2 pb-4">
          <div className="sheet-grab mx-auto mb-3" aria-hidden />
          <div className="flex items-center justify-between gap-3">
            <h2 className="min-w-0 text-xl font-bold">{title}</h2>
            <button onClick={onClose} aria-label={t("close.aria")} className="press grid size-11 shrink-0 place-items-center rounded-full bg-white/15 text-white">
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
