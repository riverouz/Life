"use client";

import { useEffect, useMemo, useState } from "react";
import { markSeen } from "@/lib/entries";
import { falconOutfit, milestoneDue, milestoneId, milestonesPassed } from "@/lib/journey";
import type { Key } from "@/lib/i18n";
import type { Prefs } from "@/lib/prefs";
import { updatePrefs } from "@/lib/entries";
import { useI18n } from "@/lib/useI18n";
import { useBackClose } from "../ui";
import { vibrate } from "@/lib/haptics";
import { formatDay } from "@/lib/dates";
import { shareCardText, shareCountdown } from "@/lib/shareCard";
import { toast } from "@/lib/toast";
import { Falcon } from "../mascot/Falcon";

const CONFETTI = ["#f2c75c", "#fff0b8", "#ff86ad", "#5cc8ff", "#a597ff", "#ffb65c"];

/** A full-screen cheer for 100, 50, 30, 7, 1 and 0 days to go. Quiet mode skips it. */
export function MilestoneOverlay({ left, prefs, ready, wedding }: { left: number; prefs: Prefs; ready: boolean; wedding?: string }) {
  const { t, lang } = useI18n();
  const due = ready ? milestoneDue(left, prefs.seen) : null;
  const [shown, setShown] = useState<number | null>(null);

  // Milestones we slept through quietly retire, so the list never piles up.
  useEffect(() => {
    if (!ready) return;
    const gone = milestonesPassed(left, prefs.seen);
    if (gone.length) void updatePrefs((p) => ({ seen: [...new Set([...p.seen, ...gone])] }));
  }, [ready, left, prefs.seen]);

  // Show a newly due milestone straight away (quiet mode files it without the show).
  const [handled, setHandled] = useState<number | null>(null);
  if (due != null && due !== handled) {
    setHandled(due);
    if (!prefs.quiet) setShown(due);
  }
  useEffect(() => {
    if (due == null) return;
    if (prefs.quiet) void markSeen(milestoneId(due));
    else vibrate("done");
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

  useBackClose(shown != null, () => {
    if (shown == null) return;
    void markSeen(milestoneId(shown));
    setShown(null);
  });

  useEffect(() => {
    if (shown == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      void markSeen(milestoneId(shown));
      setShown(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown]);

  const [sharing, setSharing] = useState(false);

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
      <div className="milestone-card st-paper" data-paper>
        <Falcon mood="cheer" outfit={falconOutfit(left)} size={140} hop={1} hat={prefs.accessory} />
        <h2 className="figure mt-2 text-3xl font-extrabold tracking-tight">{t(`ms.${shown}.t` as Key)}</h2>
        <p className="mt-2 text-[1rem] leading-relaxed text-ink-2">{t(`ms.${shown}.b` as Key)}</p>
        <button type="button" autoFocus data-paper onClick={close} className="press mt-5 min-h-12 w-full rounded-2xl bg-accent px-5 font-bold on-fill">
          {t("ms.close", { name: prefs.falconName.trim() || t("falcon.name") })}
        </button>
        {wedding && (
          <button
            type="button"
            data-paper
            disabled={sharing}
            onClick={async () => {
              if (sharing) return;
              setSharing(true);
              try {
                const date = formatDay(wedding, { day: "numeric", month: "long", year: "numeric" });
                const r = await shareCountdown(shareCardText(left, date, lang));
                if (r === "saved") toast("🖼️", t("share.saved"));
                else if (r === "failed") toast("⚠️", t("share.failed"));
              } finally {
                setSharing(false);
              }
            }}
            className="press mt-2 min-h-11 w-full rounded-2xl px-5 text-[0.9375rem] font-semibold text-ink-2"
          >
            ↗ {t("ms.share")}
          </button>
        )}
      </div>
    </div>
  );
}
