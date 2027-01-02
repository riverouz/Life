"use client";
import { vibrate } from "@/lib/haptics";
import { addRest, mmss, stopRest, useRest } from "@/lib/restTimer";
import { useI18n } from "@/lib/useI18n";

/** The rest between two sets. The pill empties as it runs out, and the last three seconds are felt. */
export function Rest({ top }: { /** Stays in view while the page moves under it. */ top?: boolean }) {
  const { t } = useI18n();
  const rest = useRest();
  if (!rest) return null;
  const progress = Number.isFinite(rest.progress) ? Math.max(0, Math.min(1, rest.progress)) : 0;
  return (
    <div className={top ? "i-rest-top" : undefined}>
      <div className="i-rest" role="timer" aria-live="off" data-last={rest.left <= 3 || undefined}>
        <i aria-hidden style={{ transform: `scaleX(${progress.toFixed(3)})` }} />
        <b key={rest.left <= 3 ? rest.left : "run"}>{rest.left === 0 ? t("work.go") : t("work.rest", { time: mmss(rest.left) })}</b>
        {rest.left > 15 && <button type="button" data-paper onClick={() => { vibrate("tick"); addRest(-15); }} aria-label="-15s"><bdi dir="ltr">-15s</bdi></button>}
        <button type="button" data-paper onClick={() => { vibrate("tick"); addRest(30); }} aria-label="+30s"><bdi dir="ltr">+30s</bdi></button>
        <button type="button" data-paper onClick={() => { vibrate("off"); stopRest(); }}>{t("work.skip")}</button>
      </div>
    </div>
  );
}
