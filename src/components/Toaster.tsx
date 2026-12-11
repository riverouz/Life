"use client";

import { useEffect, useState } from "react";
import { dismissToast, useToast, type Toast } from "@/lib/toast";

const LEAVE_MS = 320;

export function Toaster() {
  const t = useToast();
  const [shown, setShown] = useState<Toast | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (t) {
      setShown(t);
      setLeaving(false);
      return;
    }
    if (!shown) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(null);
      return;
    }
    setLeaving(true);
    const id = window.setTimeout(() => {
      setShown(null);
      setLeaving(false);
    }, LEAVE_MS);
    return () => window.clearTimeout(id);
  }, [t, shown]);

  // A film lower third: a dark bar with a gold edge slides in above the tabs.
  return (
    <div aria-live="polite" className="above-dock pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4">
      {shown && (
        <button key={shown.id} onClick={dismissToast} className={`lower-third pointer-events-auto text-start font-semibold ${leaving ? "lt-out" : "lt-in"}`}>
          <span className="lt-emoji text-2xl" aria-hidden>
            {shown.emoji}
          </span>
          <span>{shown.text}</span>
        </button>
      )}
    </div>
  );
}
