"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { formatDay, zonedTime, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { hijriLabel } from "@/lib/hijri";
import type { Prefs } from "@/lib/prefs";
import { useI18n } from "@/lib/useI18n";
import { useBackClose } from "../ui";
import { Falcon } from "../mascot/Falcon";

/** Full-screen live countdown: days, hours, minutes, seconds to the wedding day. */
export function CountdownPoster({ wedding, tz, prefs, onClose }: { wedding: Day; tz: string; prefs: Prefs; onClose: () => void }) {
  const { t, lang } = useI18n();
  const hijri = hijriLabel(wedding, lang);
  const [now, setNow] = useState<number | null>(null);
  useBackClose(true, onClose);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  if (now == null) return null;
  const ms = Math.max(0, zonedTime(wedding, "00:00", tz).getTime() - now);
  const parts = [
    { n: Math.floor(ms / 86_400_000), label: t("poster.days") },
    { n: Math.floor(ms / 3_600_000) % 24, label: t("poster.hours") },
    { n: Math.floor(ms / 60_000) % 60, label: t("poster.minutes") },
    { n: Math.floor(ms / 1000) % 60, label: t("poster.seconds") },
  ];
  // Portal: the hero animates with a transform, which would trap a fixed overlay inside it.
  return createPortal(
    <div className="poster night" role="dialog" aria-modal="true" aria-label={t("poster.title")} onClick={onClose}>
      <span className="shooting-star" aria-hidden />
      <div className="poster-inner" onClick={(e) => e.stopPropagation()}>
        <p className="banner-kicker">{t("poster.title")}</p>
        <Falcon mood="proud" size={150} hop={1} hat={prefs.accessory} />
        <div className="poster-grid" dir="ltr">
          {parts.map((p, i) => (
            <div key={i} className="poster-cell">
              <span key={i === 3 ? p.n : undefined} className={`figure poster-num tabular ${i === 3 ? "digit-roll" : ""}`}>
                {String(p.n).padStart(i === 0 ? 1 : 2, "0")}
              </span>
              <span className="poster-label">{p.label}</span>
            </div>
          ))}
        </div>
        <p className="poster-date">{formatDay(wedding, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        {hijri && <p className="poster-hijri">{hijri}</p>}
        <button
          className="press poster-close"
          onClick={() => {
            vibrate("tap");
            onClose();
          }}
        >
          {t("poster.close")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
