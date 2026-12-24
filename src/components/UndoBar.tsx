"use client";

import { useEffect, useState } from "react";
import { holdStill } from "@/lib/feel";
import { useLog } from "@/lib/log";
import { HOLD_MS, runUndo, useUndo, type UndoOffer } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "./Icon";

/** Comes down from the top for as long as something can still be taken back. The line along its foot is the time left. */
export function UndoBar() {
  const { t } = useI18n();
  const item = useUndo();
  const log = useLog();
  const [shown, setShown] = useState<UndoOffer | null>(null);
  if (item && item !== shown) setShown(item);
  const leaving = !item && !!shown;
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => setShown(null), holdStill() ? 0 : 240);
    return () => clearTimeout(id);
  }, [leaving]);
  // The log has its own arrow for this, out of the way of the buttons.
  if (!shown || log) return null;
  return (
    <div className="u f-top" role="status">
      <div className="f-undo" data-out={leaving || undefined}>
        {shown.label && <span className="u-grow">{shown.label}</span>}
        <button onClick={() => void runUndo()} disabled={leaving}><Icon name="undo" className="size-5" />{t("undo.btn")}</button>
        <i key={shown.id} aria-hidden style={{ animationDuration: `${HOLD_MS}ms` }} />
      </div>
    </div>
  );
}
