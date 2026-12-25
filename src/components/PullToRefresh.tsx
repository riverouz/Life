"use client";

import { useEffect, useRef, useState } from "react";
import { getSettings } from "@/lib/actions";
import { vibrate } from "@/lib/haptics";
import { DEFAULT_TZ } from "@/lib/dates";
import { isNativeApp, syncHealth } from "@/lib/healthBridge";
import { requestSync, syncSettled } from "@/lib/syncStatus";
import { useI18n } from "@/lib/useI18n";
import { usePrefs } from "@/lib/hooks";
import { Bean } from "./us/Bean";

/** How far (px, after resistance) the finger must pull before letting go refreshes. */
const TRIGGER = 72;
const MAX = 128;
/** The further it comes, the harder it pulls back. */
const give = (dy: number) => MAX * (1 - Math.exp(-dy / 150));

/**
 * Pull down from the top of any screen to refresh: sync the account, read the
 * watch now (not on its 10-minute rhythm), then reload so a new deploy shows up.
 * Whoever's phone this is peeks in from the top, and wakes up once letting go will do something.
 * The browser's own pull-to-refresh is off (overscroll-behavior: none), so this is it.
 */
export function PullToRefresh() {
  const { t } = useI18n();
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const role = usePrefs().role;
  // It stays drawn on its way back up, and is only there at all around a pull.
  const [peek, setPeek] = useState(false);
  if (pull > 0 && !peek) setPeek(true);
  // It leaves once it's back up. By the clock, because a phone with animations off has no end of a slide to wait for.
  useEffect(() => { if (!peek || pull > 0 || busy) return; const id = setTimeout(() => setPeek(false), 450); return () => clearTimeout(id); }, [peek, pull, busy]);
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
      const was = dist;
      dist = give(dy);
      if (dist >= TRIGGER !== was >= TRIGGER) vibrate(dist >= TRIGGER ? "tap" : "tick");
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
  const ready = busy || pull >= TRIGGER;

  return (
    <div
      className="u f-pull" data-held={pull > 0 || undefined} data-busy={busy || undefined}
      style={{ transform: `translateY(${shown - 76}px)` }}
      role="status"
      aria-live="polite"
    >
      {(peek || busy) && <Bean role={role} face={busy ? "happy" : ready ? "look" : "sleep"} size={72} bust />}
      <span className="sr-only">{busy ? t("pull.refreshing") : ready ? t("pull.release") : ""}</span>
    </div>
  );
}
