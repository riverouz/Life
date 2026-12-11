"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useI18n } from "@/lib/useI18n";
import { chapter as pad } from "@/lib/cinema";
import { Icon } from "./Icon";
import { CountUp } from "./cinema/CountUp";
import { Falcon, type FalconMood } from "./mascot/Falcon";

export { vibrate } from "@/lib/haptics";

/** The parts of life, each with its own color, so cards read at a glance. */
export type Tone = "accent" | "gold" | "water" | "sleep" | "food" | "mood" | "body" | "move" | "mind" | "rose" | "warm";

export const TONE_TEXT: Record<Tone, string> = {
  accent: "text-accent",
  gold: "text-gold",
  water: "text-water",
  sleep: "text-sleep",
  food: "text-food",
  mood: "text-mood",
  body: "text-body",
  move: "text-move",
  mind: "text-mind",
  rose: "text-rose",
  warm: "text-warm",
};
export const TONE_TILE: Record<Tone, string> = {
  accent: "bg-accent-soft text-accent",
  gold: "bg-gold-soft text-gold",
  water: "bg-water-soft text-water",
  sleep: "bg-sleep-soft text-sleep",
  food: "bg-food-soft text-food",
  mood: "bg-mood-soft text-mood",
  body: "bg-body-soft text-body",
  move: "bg-move-soft text-move",
  mind: "bg-mind-soft text-mind",
  rose: "bg-rose-soft text-rose",
  warm: "bg-warm-soft text-warm",
};
export const TONE_FILL: Record<Tone, string> = {
  accent: "bg-accent",
  gold: "bg-gold",
  water: "bg-water",
  sleep: "bg-sleep",
  food: "bg-food",
  mood: "bg-mood",
  body: "bg-body",
  move: "bg-move",
  mind: "bg-mind",
  rose: "bg-rose",
  warm: "bg-warm",
};

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`lift card rounded-[var(--radius-card)] border border-line bg-card p-4 ${className}`}>{children}</section>;
}

/** An emoji or glyph on a soft tile in its area's color. */
export function IconTile({ tone = "accent", children, size = "md" }: { tone?: Tone; children: ReactNode; size?: "sm" | "md" | "lg" }) {
  const box = size === "sm" ? "size-8 rounded-[10px] text-base" : size === "lg" ? "size-12 rounded-[var(--radius-tile)] text-2xl" : "size-10 rounded-xl text-xl";
  return (
    <span className={`grid shrink-0 place-items-center ${box} ${TONE_TILE[tone]}`} aria-hidden>
      {children}
    </span>
  );
}

export function CardTitle({ children, right, icon, tone = "accent", sub }: { children: ReactNode; right?: ReactNode; icon?: ReactNode; tone?: Tone; sub?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && (
          <IconTile tone={tone} size="sm">
            {icon}
          </IconTile>
        )}
        <div className="min-w-0">
          <h2 className="card-title text-[15px] leading-tight font-bold tracking-[-0.01em] text-ink">{children}</h2>
          {sub && <p className="text-[13px] leading-snug text-ink-3">{sub}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

/** The way into Settings, now that it no longer has a tab of its own. */
export function GearLink({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  return (
    <Link href="/settings" aria-label={t("hero.settings")} className={`scene-btn press grid size-11 shrink-0 place-items-center rounded-full text-white ${className}`}>
      <Icon name="gear" className="size-5" />
    </Link>
  );
}

export type SceneName = "progress" | "workout" | "body" | "care" | "settings";

/** Pauses the loops inside `ref` (Saqr's breathing) while it's scrolled away or the app is hidden. */
export function useAway(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || typeof el.toggleAttribute !== "function") return;
    let seen = true;
    const sync = () => el.toggleAttribute("data-away", !seen || document.hidden);
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [ref]);
}

/**
 * The top of every tab is a scene, not a header: full bleed, lit from above, a big number
 * that rolls in, a ghost chapter number behind and Saqr backlit at the edge. It drifts
 * apart in layers as you scroll (scroll-driven CSS, nothing on the main thread).
 */
export function PageHeader({
  title,
  sub,
  right,
  noGear = false,
  figure,
  decimals = 0,
  figureTail,
  unit,
  scene = "progress",
  mood,
  chapterNo,
}: {
  title: string;
  sub?: ReactNode;
  right?: ReactNode;
  noGear?: boolean;
  /** The one number this tab is about. Numbers roll in; text shows as is. */
  figure?: number | string | null;
  decimals?: number;
  /** Small text after the number, like "/3" or "kg". */
  figureTail?: string;
  /** One short line under the number. */
  unit?: string;
  scene?: SceneName;
  /** Saqr's mood in this scene; leave out to keep him off stage. */
  mood?: FalconMood;
  chapterNo?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  useAway(ref);
  const hasFigure = figure != null && figure !== "";
  return (
    <header ref={ref} className="scene" data-scene={scene}>
      <div className="scene-layer scene-par-bg" aria-hidden>
        <span className="scene-bg" />
        <span className="scene-dust" />
      </div>
      {chapterNo != null && (
        <div className="scene-layer scene-par-ghost" aria-hidden>
          <span className="scene-ghost">{pad(chapterNo)}</span>
        </div>
      )}
      {mood && (
        <div className="scene-par-saqr" aria-hidden>
          <div className="scene-saqr">
            <span className="scene-rim" />
            <Falcon mood={mood} size={168} />
          </div>
        </div>
      )}
      <div className="scene-top">
        {hasFigure ? <h1 className="scene-kicker">{title}</h1> : <span />}
        <div className="flex shrink-0 items-center gap-2">
          {right}
          {!noGear && <GearLink />}
        </div>
      </div>
      <div className="scene-par-copy">
        {sub && <p className="scene-sub">{sub}</p>}
        {hasFigure ? (
          <>
            <p className="scene-figure figure">
              <span key={`${figure}|${unit ?? ""}`} className="reel-line">
                <span className={`reel${typeof figure === "number" ? " gold-text" : ""}`}>
                  {typeof figure === "number" ? <CountUp value={figure} decimals={decimals} /> : figure}
                  {figureTail && <span className="scene-tail">{figureTail}</span>}
                </span>
              </span>
            </p>
            {unit && (
              <p key={unit} className="scene-unit">
                {unit}
              </p>
            )}
          </>
        ) : (
          <h1 className="scene-title">
            <span className="reel-line">
              <span className="reel">{title}</span>
            </span>
          </h1>
        )}
      </div>
      <span className="scene-beam" aria-hidden />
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
// --- Back button closes sheets -------------------------------------------------------
// An open sheet adds a history entry, so the phone's back button (and the browser's)
// closes the sheet instead of leaving the page. Closing it any other way takes that entry back off.

let sheetSeq = 0;
let backPending = false;
let afterPop: (() => void) | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    backPending = false;
    const go = afterPop;
    afterPop = null;
    // After the router has handled this same popstate, so the new page isn't undone by it.
    if (go) window.setTimeout(go, 0);
  });
}

/** Take the top sheet entry off history. True if one is (or is already being) taken off. */
function popSheetEntry(): boolean {
  if (backPending) return true;
  if (typeof window === "undefined" || !(window.history.state as { lifeSheet?: number } | null)?.lifeSheet) return false;
  backPending = true;
  window.history.back();
  return true;
}

/** Leave a sheet for another page: take its history entry off first, then go. */
export function leaveSheet(go: () => void) {
  if (popSheetEntry()) afterPop = go;
  else go();
}

/** A link inside a sheet: runs onLeave (close the sheet), then navigates once the sheet's entry is gone. */
export function SheetLink({ href, onLeave, className, children }: { href: string; onLeave: () => void; className?: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className={className}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        onLeave();
        leaveSheet(() => router.push(href));
      }}
    >
      {children}
    </Link>
  );
}

/** While open, the back button closes this instead of leaving the page. */
export function useBackClose(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  const pushed = useRef<number | null>(null);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const tok = ++sheetSeq;
    try {
      window.history.pushState({ ...(window.history.state ?? {}), lifeSheet: tok }, "");
      pushed.current = tok;
    } catch {
      return;
    }
    const onPop = () => {
      if (pushed.current !== tok || (window.history.state as { lifeSheet?: number } | null)?.lifeSheet === tok) return;
      pushed.current = null;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (pushed.current !== tok) return; // already closed by the back button
      pushed.current = null;
      // Closed (or gone) some other way: take our entry off, unless we opened again straight away.
      window.setTimeout(() => {
        if (pushed.current != null) return;
        if ((window.history.state as { lifeSheet?: number } | null)?.lifeSheet === tok) popSheetEntry();
      }, 0);
    };
  }, [open]);
}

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
  const titleId = useId();
  const [present, setPresent] = useState(false);
  useBackClose(open, onClose);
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
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`sheet m-0 mt-auto w-full max-w-none bg-transparent p-0 open:flex sm:mx-auto sm:max-w-md${inView ? " sheet-in" : ""}`}
    >
      <div className="sheet-panel pb-safe w-full overflow-hidden rounded-t-[30px] text-ink">
        <div className="sheet-hero night px-5 pt-2 pb-4">
          <div className="sheet-grab mx-auto mb-3" aria-hidden />
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="min-w-0 text-xl font-bold">{title}</h2>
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
