"use client";

import { useEffect, useMemo, useState } from "react";
import { markSeen } from "@/lib/entries";
import { falconOutfit, milestoneDue, milestoneId, milestonesPassed } from "@/lib/journey";
import type { Key } from "@/lib/i18n";
import type { Prefs } from "@/lib/prefs";
import { updatePrefs } from "@/lib/entries";
import { useI18n } from "@/lib/useI18n";
import { vibrate } from "@/lib/haptics";
import { Falcon } from "../mascot/Falcon";

const CONFETTI = ["#f0bb3c", "#0e6a53", "#e8728a", "#4aa3df", "#9b7fe0", "#ff9a4a"];

/** A full-screen cheer for 100, 50, 30, 7, 1 and 0 days to go. Quiet mode skips it. */
export function MilestoneOverlay({ left, prefs, ready }: { left: number; prefs: Prefs; ready: boolean }) {
  const { t } = useI18n();
  const due = ready ? milestoneDue(left, prefs.seen) : null;
  const [shown, setShown] = useState<number | null>(null);

  // Milestones we slept through quietly retire, so the list never piles up.
  useEffect(() => {
    if (!ready) return;
    const gone = milestonesPassed(left, prefs.seen);
    if (gone.length) void updatePrefs((p) => ({ seen: [...new Set([...p.seen, ...gone])] }));
  }, [ready, left, prefs.seen]);

  useEffect(() => {
    if (due == null) return;
    if (prefs.quiet) {
      void markSeen(milestoneId(due));
      return;
    }
    setShown(due);
    vibrate("done");
  }, [due, prefs.quiet]);

  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: (i * 97) % 100,
        delay: ((i * 53) % 90) / 100,
        dur: 2.4 + ((i * 31) % 18) / 10,
        color: CONFETTI[i % CONFETTI.length],
        rot: (i * 47) % 360,
        w: 6 + (i % 4) * 2,
      })),
    [],
  );

  if (shown == null) return null;
  const close = () => {
    void markSeen(milestoneId(shown));
    setShown(null);
  };
  return (
    <div className="milestone" role="dialog" aria-modal="true" aria-label={t(`ms.${shown}.t` as Key)}>
      <div className="confetti" aria-hidden>
        {pieces.map((p, i) => (
          <i key={i} style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, background: p.color, width: p.w, height: p.w * 1.6, rotate: `${p.rot}deg` }} />
        ))}
      </div>
      <div className="milestone-card">
        <Falcon mood="cheer" outfit={falconOutfit(left)} size={140} hop={1} hat={prefs.accessory} />
        <h2 className="figure mt-2 text-3xl font-extrabold tracking-tight">{t(`ms.${shown}.t` as Key)}</h2>
        <p className="mt-2 text-[16px] leading-relaxed text-ink-2">{t(`ms.${shown}.b` as Key)}</p>
        <button onClick={close} className="press mt-5 min-h-12 w-full rounded-2xl bg-accent px-5 font-bold on-fill">
          {t("ms.close", { name: prefs.falconName.trim() || t("falcon.name") })}
        </button>
      </div>
    </div>
  );
}
