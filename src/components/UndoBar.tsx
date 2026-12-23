"use client";

import { runUndo, useUndo } from "@/lib/undo";
import { useLog } from "@/lib/log";
import { useI18n } from "@/lib/useI18n";

/** Sits under the toast. One tap puts the last log back. */
export function UndoBar() {
  const { t } = useI18n();
  const item = useUndo();
  const log = useLog();
  // The log has its own arrow for this, out of the way of the buttons.
  if (!item || log) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-[80] flex justify-center px-4 pt-safe">
      <div className="pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-2xl border border-line bg-card float-solid px-4 text-ink shadow-none">
        <span className="min-w-0 flex-1 text-sm font-semibold">{item.label}</span>
        <button onClick={() => void runUndo()} className="press min-h-10 rounded-xl bg-accent px-3 text-sm font-semibold text-accent-ink">
          {t("undo.btn")}
        </button>
      </div>
    </div>
  );
}
