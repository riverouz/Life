"use client";

import { useEffect, useRef, useState } from "react";
import { getSettings } from "@/lib/actions";
import { DEFAULT_TZ } from "@/lib/dates";
import { isNativeApp, syncHealth } from "@/lib/healthBridge";
import { requestSync, syncSettled } from "@/lib/syncStatus";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "./Icon";

/** How far (px, after resistance) the finger must pull before letting go refreshes. */
const TRIGGER = 72;
const MAX = 110;

/**
 * Pull down from the top of any screen to refresh: sync the account, read the
 * watch now (not on its 10-minute rhythm), then reload so a new deploy shows up.
 * The browser's own pull-to-refresh is off (overscroll-behavior: none), so this is it.
 */
export function PullToRefresh() {
  const { t } = useI18n();
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let tracking = false;
    let dist = 0;

    const reset = () => {
      tracking = false;
      dist = 0;
      setPull(0);
    };

    const onStart = (e: TouchEvent) => {
      if ((e.target as Element | null)?.closest?.(".u-over, .u-shade, .u-chat, .u-canvas")) return; // these move under the finger themselves
      if (busyRef.current || e.touches.length !== 1 || window.scrollY > 0) return;
      // Not while a sheet is open, and not when the gesture starts on something that scrolls or slides itself.
      if (document.querySelector("dialog[open]")) return;
      if ((e.target as Element | null)?.closest?.("[data-no-pull], input[type=range]")) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    };

    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (window.scrollY > 0 || dy <= 0 || Math.abs(dx) > dy) {
        // Scrolling, sideways, or pushing back up: not a pull.
        if (dist > 0 || Math.abs(dx) > 12 || dy < -4) reset();
        return;
      }
      dist = Math.min(MAX, dy * 0.5);
      setPull(dist);
    };

    const onEnd = () => {
      if (!tracking) return;
      const go = dist >= TRIGGER;
      reset();
      if (go) void refresh();
    };

    const refresh = async () => {
      busyRef.current = true;
      setBusy(true);
      requestSync();
      const watch = isNativeApp()
        ? getSettings()
            .then((s) => syncHealth(s.timezone || DEFAULT_TZ, { force: true }))
            .catch(() => {})
        : Promise.resolve();
      await Promise.all([watch, syncSettled()]);
      window.location.reload();
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", reset);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", reset);
    };
  }, []);

  const shown = busy ? TRIGGER : pull;
  if (!shown) return null;
  const ready = busy || pull >= TRIGGER;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center"
      style={{ top: "env(safe-area-inset-top)", transform: `translateY(${shown - 44}px)`, opacity: Math.min(1, shown / 40) }}
      role="status"
      aria-live="polite"
    >
      <div className="grid size-11 place-items-center rounded-full bg-card float-solid text-accent shadow-lg ring-1 ring-line">
        {busy ? (
          <span className="size-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        ) : (
          <span className="transition-transform duration-200" style={{ transform: `rotate(${ready ? 180 : (pull / TRIGGER) * 180}deg)` }}>
            <Icon name="down" />
          </span>
        )}
      </div>
      <span className="sr-only">{busy ? t("pull.refreshing") : ready ? t("pull.release") : ""}</span>
    </div>
  );
}
