"use client";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { vibrate } from "@/lib/haptics";
import { nextTabId } from "../../Segments";
import { useUs } from "../useUs";
import { BackArrow } from "../parts";

/** The top of a page that opens from أنا: the way back and its name. */
export function PageTop({ title, onBack, right }: { title: ReactNode; onBack?: () => void; right?: ReactNode }) {
  const { w } = useUs();
  return (
    <header className="u p-top">
      {onBack ? <button data-paper className="u-round u-mist" onClick={onBack} aria-label={w("back")}><BackArrow /></button> : <Link href="/me" data-paper className="u-round u-mist" aria-label={w("back")}><BackArrow /></Link>}
      <h1 className="u-big u-grow">{title}</h1>
      {right}
    </header>
  );
}

/** Choices that share one bar, so all of them are in view, and a mark that slides to the one that was picked. */
export function Tabs<T extends string>({ items, value, onChange }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { dir } = useUs();
  return (
    <div
      className="u lk-tabs"
      role="tablist"
      style={{ "--n": items.length, "--at": Math.max(0, items.findIndex((x) => x.id === value)) } as CSSProperties}
      onKeyDown={(e) => {
        const ids = items.map((x) => x.id);
        const next = nextTabId(ids, value, e.key, dir === "rtl");
        if (next === null) return;
        e.preventDefault();
        vibrate("tick");
        onChange(next);
        e.currentTarget.querySelectorAll<HTMLButtonElement>("[role='tab']")[ids.indexOf(next)]?.focus();
      }}
    >
      <i aria-hidden />
      {items.map((x) => <button key={x.id} data-paper role="tab" aria-selected={x.id === value} onClick={() => { if (x.id !== value) { vibrate("tick"); onChange(x.id); } }}>{x.label}</button>)}
    </div>
  );
}
