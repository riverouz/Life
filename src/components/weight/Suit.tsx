"use client";

import { useState, type CSSProperties } from "react";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import { putEntry, removeEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries, usePrefs, useSettings, useWaists, useWeights } from "@/lib/hooks";
import { fittingsOf, SUIT_MARGIN_KG, suitCheck, type Fitting } from "@/lib/suit";
import { readNum } from "@/lib/num";
import { offerUndo } from "@/lib/undo";
import { projectWeight, withAverage } from "@/lib/weightTrend";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

const short = (d: Day) => formatDay(d, { weekday: "short", day: "numeric", month: "short" });
const sign = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}`;

/** Parses a tailor tape measurement in cm from Western, Arabic-Indic, or Persian digits. */
export function parseFittingCm(raw: string): number | undefined {
  if (!raw.trim()) return undefined;
  const v = readNum(raw);
  return Number.isFinite(v) && v >= 20 && v <= 220 ? Math.round(v * 10) / 10 : undefined;
}

type Draft = { id: string | null; day: string; chest: string; waist: string };

/**
 * Suit fittings: each date with the chest and waist the tailor took, on one line
 * to the wedding, and a check of whether the suit will still fit on the day,
 * from the weight at the last fitting and where your trend is heading.
 */
export function SuitCard({ today, wedding }: { today: Day; wedding: Day }) {
  const { t } = useI18n();
  const rows = useEntries("suit");
  const prefs = usePrefs();
  const weights = useWeights();
  const waists = useWaists();
  const settings = useSettings();
  const [draft, setDraft] = useState<Draft | null>(null);
  if (!rows || !weights || !settings) return null;

  const bride = prefs.role === "bride";
  const fittings = fittingsOf(rows);
  const proj = projectWeight(withAverage(weights), today, wedding, settings.goalWeightKg ?? 0);
  const check = suitCheck({
    fittings,
    today,
    wedding,
    weights,
    perWeek: proj?.perWeek ?? null,
    projectedKg: proj?.projected ?? null,
    waists: waists ?? [],
  });

  const save = () => {
    if (!draft || !/^\d{4}-\d{2}-\d{2}$/.test(draft.day)) return;
    const chest = parseFittingCm(draft.chest);
    const waist = parseFittingCm(draft.waist);
    vibrate("confirm");
    void putEntry({
      ...(draft.id ? { id: draft.id } : {}),
      kind: "suit",
      day: draft.day,
      data: { ...(chest != null ? { chest } : {}), ...(waist != null ? { waist } : {}) },
    });
    setDraft(null);
  };
  const edit = (f: Fitting) => setDraft({ id: f.id, day: f.day, chest: f.chest?.toString() ?? "", waist: f.waist?.toString() ?? "" });

  // The line from the first fitting (or today) to the wedding.
  const start = [today, ...fittings.map((f) => f.day)].sort()[0];
  const span = Math.max(1, daysBetween(start, wedding));
  const at = (d: Day) => Math.min(100, Math.max(0, (daysBetween(start, d) / span) * 100));

  const sub = check.next
    ? t("suit.next", { date: short(check.next.day), n: daysBetween(today, check.next.day) })
    : fittings.length
      ? t("suit.count", { n: fittings.length })
      : t("suit.sub");

  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon={bride ? "👗" : "🤵"} tone="gold" sub={sub}>
        {t(bride ? "dress.title" : "suit.title")}
      </CardTitle>

      {fittings.length > 0 && (
        <div className="suit-line" aria-hidden>
          <i className="suit-line-now" style={{ "--x": `${at(today)}%` } as CSSProperties} />
          {fittings.map((f) => (
            <b key={f.id} data-past={f.day <= today ? "1" : "0"} style={{ "--x": `${at(f.day)}%` } as CSSProperties} />
          ))}
          <span style={{ "--x": "100%" } as CSSProperties}>💍</span>
        </div>
      )}

      {check.fit ? (
        <div className="flex items-center gap-3">
          <div className={`suit-dial grid size-16 shrink-0 place-items-center rounded-full ${check.fit.ok ? "suit-ok" : "suit-warn"}`}>
            <bdi className="figure text-[0.9375rem] font-bold">{sign(check.fit.delta)}</bdi>
          </div>
          <p className="min-w-0 flex-1 text-[0.875rem] leading-snug text-ink-2">
            {t(check.fit.projected ? "suit.heading" : "suit.nowKg", { kg: check.fit.dayKg.toFixed(1), d: sign(check.fit.delta) })}{" "}
            {check.fit.ok ? t("suit.fits") : t(check.fit.delta > 0 ? "suit.tight" : "suit.loose", { n: SUIT_MARGIN_KG })}
          </p>
        </div>
      ) : check.last ? (
        <p className="text-[0.875rem] leading-snug text-ink-2">{t("suit.noWeight")}</p>
      ) : null}
      {check.drift && (
        <p className={`text-[0.875rem] leading-snug text-ink-2 ${check.fit ? "mt-3" : ""}`}>
          {t(check.drift.ok ? (bride ? "dress.driftOk" : "suit.driftOk") : "suit.drift", { kg: Math.abs(check.drift.kg).toFixed(1) })}
        </p>
      )}
      {check.next && check.next.day === today && <p className="mt-3 text-[0.875rem] leading-snug text-ink-2">{t(bride ? "dress.today" : "suit.today")}</p>}
      {check.waist && Math.abs(check.waist.delta) >= 2 && (
        <p className="mt-3 text-[0.875rem] leading-snug text-ink-2">{t("suit.waist", { now: check.waist.nowCm, d: sign(check.waist.delta) })}</p>
      )}

      {fittings.length > 0 && (
        <ul className="mt-4 divide-y divide-line">
          {fittings.map((f, n) => (
            <li key={f.id} className="flex items-center gap-3 py-2">
              <button type="button" data-paper className="min-w-0 flex-1 text-start" onClick={() => edit(f)}>
                <span className="block text-[0.9375rem] font-semibold">
                  {t("suit.nth", { n: n + 1 })} <span className="font-normal text-ink-3">· {short(f.day)}</span>
                </span>
                {(f.chest != null || f.waist != null) && (
                  <span className="block text-[0.8125rem] text-ink-3 tabular">
                    {[f.chest != null ? t("suit.chestCm", { n: f.chest }) : null, f.waist != null ? t("suit.waistCm", { n: f.waist }) : null].filter(Boolean).join(" · ")}
                  </span>
                )}
              </button>
              <button
                type="button"
                data-paper
                onClick={() => {
                  vibrate("off");
                  void removeEntry(f.id);
                  offerUndo(short(f.day), async () => {
                    await putEntry({
                      id: f.id,
                      kind: "suit",
                      day: f.day,
                      data: { ...(f.chest != null ? { chest: f.chest } : {}), ...(f.waist != null ? { waist: f.waist } : {}) },
                    });
                  });
                }}
                aria-label={t("suit.clear")}
                className="press grid size-8 place-items-center rounded-full text-ink-3"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {draft ? (
        <div
          className="mt-3 space-y-2 rounded-2xl bg-sunken p-3"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setDraft(null);
            } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              save();
            }
          }}
        >
          <label className="flex items-center justify-between gap-3 text-[0.875rem] font-semibold">
            {t("suit.pick")}
            <input
              type="date"
              value={draft.day}
              max={wedding}
              onChange={(e) => setDraft({ ...draft, day: e.target.value })}
              className="figure w-[10rem] rounded-xl border border-line bg-card px-2 py-2"
            />
          </label>
          {(["chest", "waist"] as const).map((k) => (
            <label key={k} className="flex items-center justify-between gap-3 text-[0.875rem] font-semibold">
              {t(k === "chest" ? "suit.chest" : "suit.waistLabel")}
              <input
                inputMode="decimal"
                value={draft[k]}
                placeholder="cm"
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                className="figure w-[6rem] rounded-xl border border-line bg-card px-2 py-2 text-end tabular"
              />
            </label>
          ))}
          <div className="flex gap-2 pt-1">
            <Button className="btn-gold flex-1" disabled={!/^\d{4}-\d{2}-\d{2}$/.test(draft.day)} onClick={save}>
              {t("suit.save")}
            </Button>
            <Button variant="soft" onClick={() => setDraft(null)}>
              {t("letter.cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          data-paper
          className="press mt-3 w-full rounded-2xl bg-sunken py-2.5 text-[0.875rem] font-semibold text-ink-2"
          onClick={() => setDraft({ id: null, day: [addDays(today, 7), wedding].sort()[0], chest: "", waist: "" })}
        >
          + {t("suit.add")}
        </button>
      )}
    </Card>
  );
}
