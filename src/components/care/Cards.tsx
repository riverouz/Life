"use client";

import { useDraft } from "@/lib/drafts";
import { useEffect, useRef, useState } from "react";
import {
  caffeineMg,
  STRETCHES,
  type Drink,
} from "@/lib/care";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { useEntries, usePrefs } from "@/lib/hooks";
import { vibrate } from "@/lib/haptics";
import { type Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";
import { SegRing } from "../SegRing";

/** The last seven days ending today, oldest first. */
const lastWeek = (today: Day) => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

/**
 * Seven thin bars, one per day, today last. Bars grow up when they appear; a day with
 * nothing logged shows a short grey stub so the row keeps its rhythm.
 */
export function WeekBars({ days, values, max, hue, label }: { days: Day[]; values: (number | null)[]; max: number; hue: string; label: string }) {
  return (
    <div className="week-bars" role="img" aria-label={label}>
      {days.map((d, i) => {
        const v = values[i];
        const h = v == null || v <= 0 ? 0 : Math.max(0.08, Math.min(1, v / max));
        return (
          <div key={d} className="week-bar">
            <span className="week-bar-track">
              <span className="week-bar-fill" style={{ ["--h" as string]: h, background: h ? hue : undefined, animationDelay: `${i * 40}ms` }} />
            </span>
            <span className={`week-bar-day ${i === days.length - 1 ? "is-today" : ""}`}>{formatDay(d, { weekday: "narrow" })}</span>
          </div>
        );
      })}
    </div>
  );
}

// --- Tea and coffee ------------------------------------------------------------

/** A common ceiling for adults; the ring fills toward it and turns rose past it. */
const CAFFEINE_DAY_MG = 400;

/** Tea and coffee today: a ring toward the daily ceiling and the last seven days. */
export function DrinksCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const all = useEntries("drink");
  const types = (all ?? []).filter((e) => e.day === today).map((e) => e.data.type as Drink);
  const mg = caffeineMg(types);
  const week = lastWeek(today);
  const weekMg = week.map((d) => caffeineMg((all ?? []).filter((e) => e.day === d).map((e) => e.data.type as Drink)));
  return (
    <Card className="st-paper">
      <CardTitle icon="☕" tone="warm" sub={t("drink.sub", { time: prefs.caffeineCutoff })}>
        {t("drink.title")}
      </CardTitle>
      <div className="flex items-center gap-4">
        <SegRing value={mg / CAFFEINE_DAY_MG} size={104} thickness={10} segments={20} hue={mg > CAFFEINE_DAY_MG ? "var(--rose)" : "var(--warm)"} label={t("drink.ring", { mg })}>
          <span className="figure text-[1.375rem] leading-none font-extrabold tabular">{mg}</span>
          <span className="text-[0.6875rem] font-semibold text-ink-3">{t("drink.ofMg", { mg: CAFFEINE_DAY_MG })}</span>
        </SegRing>
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 text-[0.75rem] font-semibold text-ink-3">{t("drink.week")}</p>
          <WeekBars days={week} values={weekMg} max={CAFFEINE_DAY_MG} hue="var(--warm)" label={t("drink.week")} />
        </div>
      </div>
    </Card>
  );
}

// --- Stretch break -------------------------------------------------------------

export function StretchCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const [step, setStep] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [finished, setFinished] = useState(false);
  const logged = useRef(false);

  useEffect(() => {
    if (step == null) return;
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [step]);

  const begin = () => {
    logged.current = false;
    setFinished(false);
    setStep(0);
    setLeft(STRETCHES[0].secs);
    vibrate("tap");
  };
  const next = () => {
    const n = (step ?? 0) + 1;
    if (n >= STRETCHES.length) {
      setStep(null);
      setFinished(true);
      vibrate("done");
      falconReact("stand");
      if (!logged.current) {
        logged.current = true;
        void putEntry({ kind: "stretch", day: today, data: {} });
      }
      return;
    }
    setStep(n);
    setLeft(STRETCHES[n].secs);
    vibrate("tick");
  };
  const cur = step != null ? STRETCHES[step] : null;
  return (
    <Card className="st-paper">
      <CardTitle icon="🧘" tone="move">
        {t("stretch.title")}
      </CardTitle>
      {cur ? (
        <div className="space-y-3 text-center">
          <p className="text-5xl" aria-hidden>{cur.emoji}</p>
          <p className="text-[1rem] font-semibold">{t(`stretch.${cur.id}` as Key)}</p>
          <p className="figure text-4xl font-extrabold text-move tabular">{left}</p>
          <p className="text-sm text-ink-3">{t("stretch.of", { a: (step ?? 0) + 1, b: STRETCHES.length })}</p>
          <Button className="w-full" onClick={next}>{t("stretch.next")}</Button>
        </div>
      ) : (
        <>
          {finished && <p className="mb-2 text-center font-semibold text-move">{t("stretch.done")}</p>}
          <Button className="w-full" onClick={begin}>{t("stretch.start")}</Button>
        </>
      )}
    </Card>
  );
}

// --- Energy and gratitude ------------------------------------------------------

const ENERGY = [
  { v: 1, e: "🪫" },
  { v: 2, e: "😮‍💨" },
  { v: 3, e: "🙂" },
  { v: 4, e: "⚡" },
  { v: 5, e: "🚀" },
] as const;

/** Energy across the week and the jar of good things. History only; you log both on Today. */
export function MindCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const energy = useEntries("energy");
  const gratitude = useEntries("gratitude");
  const week = lastWeek(today);
  const weekEnergy = week.map((d) => {
    const e = (energy ?? []).find((x) => x.day === d);
    return e ? Number(e.data.level) || null : null;
  });
  const jar = (gratitude ?? []).filter((g) => String(g.data.text ?? "").trim());
  if (!weekEnergy.some((v) => v != null) && !jar.length) return null;
  return (
    <Card className="st-paper">
      <CardTitle icon="🧠" tone="mind">
        {t("mind.title")}
      </CardTitle>
      <p className="mb-1.5 text-[0.8125rem] font-semibold text-ink-3">{t("energy.week")}</p>
      <WeekBars days={week} values={weekEnergy} max={5} hue="var(--c-mind)" label={t("energy.week")} />
      {jar.length > 0 && (
        <div className="grat-jar mt-4">
          <p className="mb-2 flex items-center justify-between text-[0.75rem] font-semibold text-ink-3">
            <span>{t("grat.jar")}</span>
            <span className="tabular">{t("grat.count", { n: jar.length })}</span>
          </p>
          <ul className="space-y-1.5">
            {jar.slice(0, 5).map((g, i) => (
              <li key={g.id} className="grat-note" style={{ animationDelay: `${i * 70}ms` }}>
                <span dir="auto" className="min-w-0 flex-1 truncate">{String(g.data.text)}</span>
                {g.day && <span className="shrink-0 text-[0.6875rem] text-ink-3 tabular">{formatDay(g.day, { day: "numeric", month: "short" })}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export const energyEmoji = (level: unknown) => ENERGY.find((x) => x.v === Number(level))?.e ?? null;

/** One good thing about today. Lives in the note sheet on Today. */
export function GratitudeField({ today }: { today: Day }) {
  const { t } = useI18n();
  const gratitude = useEntries("gratitude");
  const gid = `gratitude-${today}`;
  const saved = (gratitude ?? []).find((e) => e.id === gid);
  const [text, setText] = useDraft(gid);
  const [typed, setTyped] = useState(false);
  const shown = text || (typed ? "" : String(saved?.data.text ?? ""));
  return (
    <div>
      <p className="mb-2 text-[0.8125rem] font-semibold text-ink-3">{t("grat.title")}</p>
      <textarea dir="auto"
        value={shown}
        onChange={(e) => { setTyped(true); setText(e.target.value.slice(0, 200)); }}
        placeholder={t("grat.ph")}
        rows={2}
        className="w-full resize-none rounded-2xl border border-line bg-sunken p-3 text-[1rem] outline-none focus:border-mind"
      />
      <Button
        variant="soft"
        className="mt-2 w-full"
        disabled={!shown.trim() || shown.trim() === String(saved?.data.text ?? "")}
        onClick={() => {
          vibrate("confirm");
          falconReact("log");
          void putEntry({ id: gid, kind: "gratitude", day: today, data: { text: shown.trim() } });
          setText("");
          setTyped(false);
        }}
      >
        {saved && shown.trim() === String(saved.data.text) ? t("grat.saved") : t("grat.save")}
      </Button>
    </div>
  );
}
