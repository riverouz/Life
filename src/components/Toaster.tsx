"use client";

import { useEffect, useState } from "react";
import { holdStill } from "@/lib/feel";
import { dismissToast, useToast, type Toast } from "@/lib/toast";

const LEAVE_MS = 320;

export function Toaster() {
  const t = useToast();
  const [shown, setShown] = useState<Toast | null>(null);
  // A new toast shows at once; when it goes, the last one stays a moment to slide out.
  if (t && t !== shown) setShown(t);
  const leaving = !t && shown != null;

  useEffect(() => {
    if (t || !shown) return;
    const id = window.setTimeout(() => setShown(null), holdStill() ? 0 : LEAVE_MS);
    return () => window.clearTimeout(id);
  }, [t, shown]);

  useEffect(() => {
    if (!t) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") dismissToast(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [t]);

  // A dark pill, like the bar it rises from.
  return (
    <div aria-live="polite" className="u above-dock pointer-events-none fixed inset-x-0 z-[80] flex justify-center px-4">
      {shown && (
        <button key={shown.id} data-paper onClick={dismissToast} className={`lower-third pointer-events-auto text-start font-semibold ${leaving ? "lt-out" : "lt-in"}`}>
          {shown.emoji && <span className="lt-emoji" aria-hidden>{shown.emoji}</span>}
          <span>{shown.text}</span>
        </button>
      )}
    </div>
  );
}
