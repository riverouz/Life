"use client";

import { useEffect, useState } from "react";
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
  const { t, lang, dir } = useI18n();
  const letters = useEntries("letter");
  const id = lettersOpenId(wedding);
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  const show = ready && !closed && !prefs.seen.includes(id) && !!letters && letters.length > 0;
  const sorted = letters ? [...letters].sort((a, b) => ((a.day ?? "") < (b.day ?? "") ? -1 : 1)) : [];
  const last = idx >= sorted.length - 1;
  const close = () => {
    void markSeen(id);
    setClosed(true);
  };
  const crack = () => {
    vibrate("done");
    setOpen(true);
  };
  const prev = () => {
    if (idx <= 0) return;
    vibrate("tick");
    setOpen(true);
    setIdx((i) => Math.max(0, i - 1));
  };
  const next = () => {
    vibrate("tap");
    setOpen(false);
    setIdx((i) => i + 1);
  };
  useBackClose(show, close);
  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if ((e.key === "Enter" || e.key === " ") && !open && (e.target as HTMLElement)?.tagName !== "BUTTON") {
        e.preventDefault();
        crack();
      } else if (open && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        const delta = (e.key === "ArrowRight" ? 1 : -1) * (dir === "rtl" ? -1 : 1);
        if (delta < 0 && idx > 0) {
          e.preventDefault();
          prev();
        } else if (delta > 0 && !last) {
          e.preventDefault();
          next();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  if (!show || !letters) return null;

  const letter = sorted[Math.min(idx, sorted.length - 1)];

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
        ) : (
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            {idx > 0 && (
              <button type="button" className="lo-btn press" style={{ opacity: 0.85 }} onClick={prev}>
                {lang === "ar" ? "السابقة" : "Previous"}
              </button>
            )}
            {last ? (
              <button type="button" className="lo-btn press" onClick={close}>
                {t("lo.close")}
              </button>
            ) : (
              <button type="button" className="lo-btn press" onClick={next}>
                {t("lo.next")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
