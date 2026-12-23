"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useUs } from "../useUs";
import { BackArrow } from "../parts";

/** The top of a page that opens from أنا: the way back and its name. */
export function PageTop({ title, onBack, right }: { title: ReactNode; onBack?: () => void; right?: ReactNode }) {
  const { w } = useUs();
  return (
    <header className="u p-top">
      {onBack ? <button className="u-round u-mist" onClick={onBack} aria-label={w("back")}><BackArrow /></button> : <Link href="/me" className="u-round u-mist" aria-label={w("back")}><BackArrow /></Link>}
      <h1 className="u-big u-grow">{title}</h1>
      {right}
    </header>
  );
}

/** Choices in one line that slides, so every word stays whole at any text size. */
export function Tabs<T extends string>({ items, value, onChange }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="u p-tabs no-scrollbar" role="tablist">
      {items.map((x) => (
        <button key={x.id} role="tab" aria-selected={x.id === value} className="u-chip"
          onClick={(e) => { e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" }); if (x.id !== value) onChange(x.id); }}>{x.label}</button>
      ))}
    </div>
  );
}
