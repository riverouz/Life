"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { addLayer, shellBack, type Layer } from "@/lib/back";
import { holdStill } from "@/lib/feel";
import { pullAway } from "@/lib/pull";
import { useI18n } from "@/lib/useI18n";
import { Icon, iconFor, type IconName } from "./Icon";
import { CountUp } from "./cinema/CountUp";
import { Falcon, type FalconMood } from "./mascot/Falcon";
import { SceneArt } from "./SceneArt";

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

/** A round chip in its area's colour. Known emoji become line icons, so every card speaks one icon language. */
export function IconTile({ tone = "accent", children, size = "md" }: { tone?: Tone; children: ReactNode; size?: "sm" | "md" | "lg" }) {
  const box = size === "sm" ? "size-9 text-base" : size === "lg" ? "size-12 text-2xl" : "size-10 text-xl";
  const name = iconFor(children);
  return (
    <span className={`icon-tile grid shrink-0 place-items-center rounded-full ${box} ${TONE_TILE[tone]}`} aria-hidden>
      {name ? <Icon name={name} className={size === "lg" ? "size-6" : "size-[18px]"} /> : children}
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
          <h2 className="card-title text-[0.9375rem] leading-tight font-bold tracking-[-0.01em] text-ink">{children}</h2>
          {sub && <p className="text-[0.8125rem] leading-snug text-ink-3">{sub}</p>}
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
    <Link href="/settings" data-paper aria-label={t("hero.settings")} className={`icon-btn press ${className}`}>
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

const SCENE_ICON: Record<SceneName, IconName> = {
  progress: "chart",
  workout: "dumbbell",
  body: "scale",
  care: "heart",
  settings: "gear",
};

/**
 * The top of every tab: a big navy title, then a card with the one number this tab is about,
 * a thin bar toward its target, and a small illustrated scene with Saqr in the tab's colour.
 * The number counts up and the bar fills when they change.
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
  mood = "idle",
  progress,
  figureFrom = 0,
}: {
  title: string;
  sub?: ReactNode;
  right?: ReactNode;
  noGear?: boolean;
  /** The one number this tab is about. Numbers count up; text shows as is. */
  figure?: number | string | null;
  decimals?: number;
  /** Small text after the number, like "/3" or "kg". */
  figureTail?: string;
  /** One short line under the number. */
  unit?: string;
  scene?: SceneName;
  /** Saqr's face in the header scene. */
  mood?: FalconMood;
  /** 0 to 1: how far toward this tab's target. Shows a bar under the number. */
  progress?: number | null;
  /** Where the number rolls from, like the start weight. */
  figureFrom?: number;
  chapterNo?: number;
}) {
  const hasFigure = figure != null && figure !== "";
  const p = progress == null || !Number.isFinite(progress) ? null : Math.min(1, Math.max(0, progress));
  return (
    <header className="ph" data-scene={scene}>
      <div className="ph-top">
        <h1 className="ph-title">{title}</h1>
        <div className="flex shrink-0 items-center gap-2">
          {right}
          {!noGear && <GearLink />}
        </div>
      </div>
      {sub && <p className="ph-sub">{sub}</p>}
      {hasFigure && (
        <div className="ph-card card st-paper">
          <div className="ph-copy min-w-0">
            <span className="ph-chip" aria-hidden>
              <Icon name={SCENE_ICON[scene]} className="size-5" />
            </span>
            <p className="ph-figure figure">
              {typeof figure === "number" ? <CountUp value={figure} decimals={decimals} from={figureFrom} /> : figure}
              {figureTail && <span className="ph-tail">{figureTail}</span>}
            </p>
            {unit && <p className="ph-unit">{unit}</p>}
            {p != null && (
              <div
                className="bar mt-3 max-w-44"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(p * 100)}
                style={{ "--bar": "var(--ph-hue)" } as React.CSSProperties}
              >
                <i style={{ "--v": String(Math.max(p, 0.03)) } as React.CSSProperties} />
              </div>
            )}
          </div>
          <div className="ph-art" aria-hidden>
            <SceneArt scene={scene} />
            <span className="ph-saqr">
              <Falcon size={76} mood={mood} />
            </span>
          </div>
        </div>
      )}
    </header>
  );
}

type BtnProps = React.ComponentPropsWithRef<"button"> & { variant?: "primary" | "soft" | "ghost" };

export function Button({ variant = "primary", className = "", ...props }: BtnProps) {
  const styles = {
    primary: "bg-accent text-accent-ink",
    soft: "bg-sunken text-ink",
    ghost: "text-ink-2",
  }[variant];
  return (
    <button
      {...props}
      data-kind={variant}
      data-paper={variant !== "ghost" || undefined}
      className={`i-btn press inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-semibold disabled:opacity-40 ${styles} ${className}`}
    />
  );
}

/** Bottom sheet built on <dialog>: focus trap, Esc and backdrop-close for free. */
// --- Back button closes sheets -------------------------------------------------------
// An open sheet adds a history entry, so the phone's back button (and the browser's)
// closes the sheet instead of leaving the page. Closing it any other way takes that entry back off.

// Numbers only grow, also after a reload, so an entry with a higher one always lies above.
let sheetSeq = typeof window === "undefined" ? 0 : Date.now();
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

/** The open layer a component sits in, so something inside a screen always closes before the screen. */
const InLayer = createContext<Layer | null>(null);

/**
 * While open, back closes this instead of leaving the page. `step` is for a screen with stages of
 * its own: each new one is a step back. Wrap what's inside in the returned provider value (`Within`).
 */
export function useBackClose(open: boolean, onClose: () => void, step: string | number = 0): Layer {
  const onCloseRef = useRef(onClose);
  const pushed = useRef<number | null>(null);
  const within = useContext(InLayer);
  const [layer] = useState<Layer>(() => ({ within }));
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const drop = addLayer(layer, () => onCloseRef.current());
    // The Android app asks lib/back.ts itself, so the page history stays pages only.
    if (shellBack()) return drop;
    const tok = ++sheetSeq;
    try {
      window.history.pushState({ ...(window.history.state ?? {}), lifeSheet: tok }, "");
      pushed.current = tok;
    } catch {
      return drop;
    }
    const onPop = () => {
      // Still here while the page stands at this entry or one above it: something on top closed, not this.
      if (pushed.current !== tok || ((window.history.state as { lifeSheet?: number } | null)?.lifeSheet ?? 0) >= tok) return;
      pushed.current = null;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      drop();
      window.removeEventListener("popstate", onPop);
      if (pushed.current !== tok) return; // already closed by the back button
      pushed.current = null;
      // Closed (or gone) some other way: take our entry off, unless we opened again straight away.
      window.setTimeout(() => {
        if (pushed.current != null) return;
        if ((window.history.state as { lifeSheet?: number } | null)?.lifeSheet === tok) popSheetEntry();
      }, 0);
    };
  }, [open, step, layer]);
  return layer;
}
export function Within({ layer, children }: { layer: Layer; children: ReactNode }) {
  return <InLayer.Provider value={layer}>{children}</InLayer.Provider>;
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  bare = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** The card inside brings its own heading, so the sheet's title is for screen readers only. */
  bare?: boolean;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [present, setPresent] = useState(false);
  const layer = useBackClose(open, onClose);
  const [raised, setRaised] = useState(false);
  if (open && !present) setPresent(true);
  // Slides up a frame after opening, and down at once when closing.
  const inView = open && raised;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      if (panel.current) panel.current.style.translate = "";
      if (!d.open) d.showModal();
      // The browser scrolls to the button it focuses, which is still on its way up: the heading ended up cut off.
      d.scrollTop = 0;
      const frame = requestAnimationFrame(() => setRaised(true));
      return () => cancelAnimationFrame(frame);
    }
    const id = window.setTimeout(() => {
      if (d.open) d.close();
      setRaised(false);
      setPresent(false);
    }, holdStill() || !d.open ? 0 : 320);
    return () => window.clearTimeout(id);
  }, [open]);
  // It has a handle, so it can be pulled down by it.
  const shut = useRef(onClose);
  useEffect(() => { shut.current = onClose; });
  useEffect(() => (panel.current ? pullAway(panel.current, null, () => shut.current()) : undefined), []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`sheet m-0 mt-auto w-full max-w-none bg-transparent p-0 open:flex sm:mx-auto sm:max-w-md${inView ? " sheet-in" : ""}`}
    >
      <div ref={panel} className="sheet-panel pb-safe w-full overflow-hidden rounded-t-[30px] text-ink">
        <div className="sheet-hero px-5 pt-2 pb-2" data-bare={bare || undefined}>
          <div className="sheet-grab mx-auto mb-3" aria-hidden />
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className={bare ? "sr-only" : "min-w-0 text-xl font-bold"}>{title}</h2>
            {bare && <span />}
            <button data-paper onClick={onClose} aria-label={t("close.aria")} className="press grid size-11 shrink-0 place-items-center rounded-full bg-sunken text-ink">
              <Icon name="close" />
            </button>
          </div>
        </div>
        <div className={bare ? "px-5 pb-6" : "px-5 pt-4 pb-6"}>{present && <Within layer={layer}>{children}</Within>}</div>
      </div>
    </dialog>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skel ${className}`} />;
}
