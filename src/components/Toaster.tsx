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

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-safe">
      {shown && (
        <button
          key={shown.id}
          onClick={dismissToast}
          className={`night pointer-events-auto mt-3 flex max-w-md items-center gap-3 rounded-[22px] border border-[rgb(255_227_155_/_0.3)] px-4 py-3 text-start font-semibold shadow-[0_20px_40px_-12px_rgb(0_0_0_/_0.6)] ${
            leaving ? "toast-out" : "animate-toast"
          }`}
        >
          <span className="text-2xl" aria-hidden>
            {shown.emoji}
          </span>
          <span>{shown.text}</span>
        </button>
      )}
    </div>
  );
}
