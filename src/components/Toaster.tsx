"use client";

import { dismissToast, useToast } from "@/lib/toast";

export function Toaster() {
  const t = useToast();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-safe">
      {t && (
        <button
          key={t.id}
          onClick={dismissToast}
          className="animate-toast pointer-events-auto mt-3 flex max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-left font-semibold text-bg shadow-lg"
        >
          <span className="text-2xl" aria-hidden>
            {t.emoji}
          </span>
          <span>{t.text}</span>
        </button>
      )}
    </div>
  );
}
