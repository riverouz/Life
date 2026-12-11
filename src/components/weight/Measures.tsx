"use client";

import { useState } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { measureChange, MEASURES, navyBodyFat, type Measure } from "@/lib/measures";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, Sheet } from "../ui";
import { readNum } from "@/lib/num";

const EMOJI: Record<Measure, string> = { chest: "🫁", shoulders: "🤵", hips: "🍑", arm: "💪", thigh: "🦵", neck: "👔" };

/** Tape-measure numbers. The suit fits the cm, not the kg. */
export function Measurements({ today, heightCm, waists }: { today: Day; heightCm: number; waists: readonly { day: Day; cm: number }[] }) {
  const { t } = useI18n();
  const rows = useEntries("measure");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  if (!rows) return null;
  const logs = rows.map((r) => ({ day: r.day ?? "", data: r.data as Partial<Record<Measure, number>> }));
  const todayLog = logs.find((l) => l.day === today);
  // Body fat from the tape: neck from here, waist from the weigh-in log.
  const neck = measureChange(logs, "neck");
  const firstNeck = neck ? neck.now - neck.delta : null;
  const bfNow = neck && waists.length ? navyBodyFat(waists[waists.length - 1].cm, neck.now, heightCm) : null;
  const bfFirst = firstNeck != null && waists.length ? navyBodyFat(waists[0].cm, firstNeck, heightCm) : null;
  const bfDelta = bfNow != null && bfFirst != null ? Math.round((bfNow - bfFirst) * 10) / 10 : 0;
  const start = () => {
    setDraft(Object.fromEntries(MEASURES.map((m) => [m, todayLog?.data[m] != null ? String(todayLog.data[m]) : ""])));
    setOpen(true);
  };
  const save = () => {
    const data: Partial<Record<Measure, number>> = {};
    for (const m of MEASURES) {
      const v = readNum(String(draft[m] ?? ""));
      if (Number.isFinite(v) && v >= 10 && v <= 250) data[m] = Math.round(v * 10) / 10;
    }
    if (!Object.keys(data).length) return setOpen(false);
    vibrate("done");
    falconReact("log");
    void putEntry({ id: `measure-${today}`, kind: "measure", day: today, data });
    setOpen(false);
  };
  return (
    <>
      <Card>
        <CardTitle icon="📏" tone="body" sub={logs.length ? t("measure.subLast", { date: formatDay(logs[0].day, { day: "numeric", month: "short" }) }) : t("measure.sub")}>
          {t("measure.title")}
        </CardTitle>
        {bfNow != null ? (
          <div className="bf-row mb-2.5">
            <div className="min-w-0">
              <p className="text-[12.5px] font-semibold text-ink-3">{t("bf.title")}</p>
              <p className="figure text-[1.9rem] leading-none font-extrabold">
                {bfNow.toFixed(1)}
                <span className="ms-0.5 text-base font-bold text-ink-3">%</span>
              </p>
            </div>
            {bfDelta !== 0 && (
              <span className={`chip tabular ${bfDelta < 0 ? "text-accent" : "text-ink-3"}`}>
                {bfDelta < 0 ? "▼" : "▲"} {Math.abs(bfDelta).toFixed(1)}
              </span>
            )}
            <p className="basis-full text-[12px] text-ink-3">{t("bf.how")}</p>
          </div>
        ) : (
          !neck && waists.length > 0 && <p className="mb-2.5 text-[12.5px] text-ink-3">{t("bf.need")}</p>
        )}
        <div className="grid grid-cols-3 gap-1.5">
          {MEASURES.map((m) => {
            const c = measureChange(logs, m);
            return (
              <div key={m} className="stat-tile !p-2.5">
                <p className="text-[12px] font-semibold text-ink-3">
                  <span aria-hidden>{EMOJI[m]}</span> {t(`measure.${m}` as Key)}
                </p>
                <p className="figure mt-1 text-[1.45rem] leading-none font-bold">
                  {c ? c.now : "–"}
                  {c && <span className="ms-0.5 text-[11px] font-semibold text-ink-3">{t("unit.cm")}</span>}
                </p>
                {c && c.delta !== 0 && (
                  <p className={`mt-1 text-[11.5px] font-bold tabular ${c.delta < 0 ? "text-accent" : "text-ink-3"}`}>
                    {c.delta < 0 ? "▼" : "▲"} {Math.abs(c.delta).toFixed(1)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <Button className="mt-3 w-full" onClick={start}>
          📏 {todayLog ? t("measure.edit") : t("measure.log")}
        </Button>
        <p className="mt-2 text-[12.5px] text-ink-3">{t("measure.tip")}</p>
      </Card>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("measure.title")}>
        <div className="grid grid-cols-2 gap-2">
          {MEASURES.map((m) => (
            <label key={m} className="rounded-2xl bg-sunken p-3">
              <span className="block text-[12.5px] font-semibold text-ink-3">
                {EMOJI[m]} {t(`measure.${m}` as Key)}
              </span>
              <span className="flex items-baseline gap-1">
                <input
                  inputMode="decimal"
                  value={draft[m] ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, [m]: e.target.value }))}
                  placeholder="–"
                  className="figure w-full bg-transparent text-2xl outline-none"
                />
                <span className="text-sm text-ink-3">{t("unit.cm")}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-[12.5px] text-ink-3">{t("measure.how")}</p>
        <Button className="btn-gold mt-3 w-full" onClick={save}>
          {t("measure.save")}
        </Button>
      </Sheet>
    </>
  );
}
