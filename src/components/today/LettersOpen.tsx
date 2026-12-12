"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { formatDay } from "@/lib/dates";
import { markSeen } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { countWords } from "@/lib/i18n";
import type { Prefs } from "@/lib/prefs";
import { useI18n } from "@/lib/useI18n";
import { useBackClose } from "../ui";

export const lettersOpenId = (wedding: string) => `letters-open-${wedding}`;

/**
 * The wedding morning: the letters you sealed come back as envelopes. Tap the seal, the flap
 * lifts and the page rises out. Shown once, after the wedding-day cheer; the letters stay in Plan.
 */
export function LettersOpen({ prefs, wedding, ready }: { prefs: Prefs; wedding: string; ready: boolean }) {
  const { t, lang } = useI18n();
  const letters = useEntries("letter");
  const id = lettersOpenId(wedding);
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  const show = ready && !closed && !prefs.seen.includes(id) && !!letters && letters.length > 0;
  const close = () => {
    void markSeen(id);
    setClosed(true);
  };
  useBackClose(show, close);
  if (!show || !letters) return null;

  const sorted = [...letters].sort((a, b) => ((a.day ?? "") < (b.day ?? "") ? -1 : 1));
  const letter = sorted[Math.min(idx, sorted.length - 1)];
  const last = idx >= sorted.length - 1;
  const crack = () => {
    vibrate("done");
    setOpen(true);
  };
  const next = () => {
    vibrate("tap");
    setOpen(false);
    setIdx((i) => i + 1);
  };

  return createPortal(
    <div className="lo" role="dialog" aria-modal="true" aria-label={t("lo.kicker")}>
      <div className="lo-petals" aria-hidden>
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </div>
      <div className="lo-inner">
        <p className="lo-kicker">{t("lo.kicker")}</p>
        <h2 className="lo-title">{sorted.length > 1 ? countWords(t("lo.many", { n: sorted.length }), lang) : t("lo.one")}</h2>
        {sorted.length > 1 && <p className="lo-count tabular">{idx + 1} / {sorted.length}</p>}

        <div key={letter.id} className="lo-env" data-open={open ? "1" : "0"}>
          <div className="lo-back" />
          <div className="lo-paper">
            {letter.day && <p className="lo-date">{t("lo.written", { date: formatDay(letter.day, { day: "numeric", month: "long", year: "numeric" }) })}</p>}
            <p dir="auto" className="lo-text">{String(letter.data.text ?? "")}</p>
          </div>
          <div className="lo-front" />
          <div className="lo-flap" />
          {!open && (
            <button type="button" className="lo-seal press" onClick={crack} aria-label={t("lo.tap")}>
              <span aria-hidden>💍</span>
            </button>
          )}
        </div>

        {!open ? (
          <p className="lo-hint">{t("lo.tap")}</p>
        ) : last ? (
          <button type="button" className="lo-btn press" onClick={close}>
            {t("lo.close")}
          </button>
        ) : (
          <button type="button" className="lo-btn press" onClick={next}>
            {t("lo.next")}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
