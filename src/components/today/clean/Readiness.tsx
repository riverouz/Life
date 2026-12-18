"use client";

import { useState } from "react";
import { countWords, type Key } from "@/lib/i18n";
import { vibrate } from "@/lib/haptics";
import { useI18n } from "@/lib/useI18n";
import type { Readiness as R, ReadyPart } from "@/lib/working";
import { Sheet } from "../../ui";

const ORDER: ReadyPart[] = ["sleep", "move", "habits", "weight"];
const HUE: Record<ReadyPart, string> = {
  sleep: "var(--c-sleep)",
  move: "var(--c-food)",
  habits: "var(--accent)",
  weight: "var(--c-body)",
};

/** The week's wedding readiness: a small pill on the countdown that opens what moves it. */
export function ReadyPill({ ready, row = false }: { ready: R; row?: boolean }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const parts = ORDER.flatMap((id) => ready.parts.filter((p) => p.id === id));

  const detail = (p: R["parts"][number]): string => {
    if (p.id === "sleep" && p.avg != null) return t("ready.sleepAvg", { n: p.avg.toFixed(1) });
    if (p.id === "move" && p.avg != null) return t("ready.stepsAvg", { n: Math.round(p.avg).toLocaleString("en") });
    if (p.id === "habits") return t("ready.habitsPct", { n: Math.round(p.value * 100) });
    if (p.id === "weight" && p.state) return t(`ready.w.${p.state}` as Key);
    return "";
  };

  return (
    <>
      {row ? (
        <button
          type="button"
          className="hb-ready press"
          onClick={() => {
            vibrate("tick");
            setOpen(true);
          }}
          aria-label={t("ready.aria", { n: ready.score })}
        >
          <span className="text-[0.8125rem] font-semibold text-ink-2">{t("ready.pill")}</span>
          <span className="bar min-w-0 flex-1" style={{ "--bar": "var(--accent)" } as React.CSSProperties}>
            <i style={{ "--v": String(Math.max(0.03, ready.score / 100)) } as React.CSSProperties} />
          </span>
          <b className="tabular">{ready.score}</b>
          {ready.change != null && ready.change !== 0 && (
            <small className="tabular" data-up={ready.change > 0 ? "1" : "0"}>
              {ready.change > 0 ? "↑" : "↓"}
              {Math.abs(ready.change)}
            </small>
          )}
        </button>
      ) : (
        <button
          type="button"
          className="wh-ready press"
          onClick={() => {
            vibrate("tick");
            setOpen(true);
          }}
          aria-label={t("ready.aria", { n: ready.score })}
        >
          <span aria-hidden>💍</span>
          <span>{t("ready.pill")}</span>
          <b className="tabular">{ready.score}</b>
          {ready.change != null && ready.change !== 0 && (
            <small className="tabular" data-up={ready.change > 0 ? "1" : "0"}>
              {ready.change > 0 ? "↑" : "↓"}
              {Math.abs(ready.change)}
            </small>
          )}
        </button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={t("ready.title")}>
        <div className="flex items-baseline gap-2">
          <span className="figure tabular text-5xl font-extrabold">{ready.score}</span>
          <span className="text-ink-3 font-semibold">/ 100</span>
        </div>
        <p className="mt-1 text-[0.9375rem] text-ink-2">
          {ready.change == null || ready.change === 0
            ? t("ready.sub")
            : countWords(t(ready.change > 0 ? "ready.up" : "ready.down", { n: Math.abs(ready.change) }), lang)}
        </p>
        <ul className="mt-5 space-y-4">
          {parts.map((p) => (
            <li key={p.id}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="font-semibold">{t(`ready.p.${p.id}` as Key)}</span>
                <span className="text-sm text-ink-2 tabular">{detail(p)}</span>
              </div>
              <div className="bar" style={{ "--bar": HUE[p.id] } as React.CSSProperties}>
                <i style={{ "--v": String(Math.max(0.03, p.value)) } as React.CSSProperties} />
              </div>
            </li>
          ))}
        </ul>
        {ready.lift && (
          <div className="mt-5 rounded-2xl bg-sunken p-4">
            <p className="text-sm font-bold">{t("ready.liftTitle")}</p>
            <p className="mt-1 text-[0.9375rem] text-ink-2">{t(`ready.lift.${ready.lift}` as Key)}</p>
          </div>
        )}
        <p className="mt-4 text-xs text-ink-3">{t("ready.note")}</p>
      </Sheet>
    </>
  );
}
