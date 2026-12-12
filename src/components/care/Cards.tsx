"use client";

import { useEffect, useRef, useState } from "react";
import { addWater, toggleHabit } from "@/lib/actions";
import {
  caffeineMg,
  DRINK_EMOJI,
  DRINKS,
  nowMinIn,
  pastCutoff,
  sleepScore,
  sleepWeek,
  STRETCHES,
  windDown,
  type Drink,
} from "@/lib/care";
import { addDays, DEFAULT_TZ, formatDay, type Day } from "@/lib/dates";
import { putEntry, removeEntry, updatePrefs } from "@/lib/entries";
import { suppTip } from "@/lib/suppTips";
import { useCheckins, useDoneDays, useEntries, useHabits, usePrefs, useSettings, useWater } from "@/lib/hooks";
import { vibrate } from "@/lib/haptics";
import { displayName, type Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { LOW, readStock, servingsLeft } from "@/lib/supply";
import { Button, Card, CardTitle, Sheet } from "../ui";
import { readNum } from "@/lib/num";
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

// --- Water bottle ---------------------------------------------------------------

/** A bottle that fills as you drink. Tap + for a glass, − to take one back. */
export function WaterBottle({ today }: { today: Day }) {
  const { t } = useI18n();
  const settings = useSettings();
  const water = useWater(today);
  if (!settings) return null;
  const count = water?.count ?? 0;
  const goal = settings.waterGoal || 8;
  const frac = Math.min(1, count / goal);
  const liters = ((count * settings.waterUnitMl) / 1000).toFixed(1);
  const add = (d: number) => {
    if (d < 0 && count === 0) return;
    vibrate(d > 0 ? "tap" : "tick");
    if (d > 0) falconReact("water");
    if (d > 0 && count + d === goal) toast("💧", t("bottle.goal"));
    void addWater(today, d);
  };
  const y = 150 - frac * 118; // water surface inside the bottle body
  return (
    <Card>
      <CardTitle icon="💧" tone="water" sub={t("bottle.sub", { n: count, goal, l: liters })}>
        {t("bottle.title")}
      </CardTitle>
      <div className="flex items-center justify-between gap-4">
        <button onClick={() => add(-1)} disabled={count === 0} className="press grid size-14 place-items-center rounded-full bg-sunken text-2xl font-bold text-ink-2 disabled:opacity-35" aria-label={t("water.remove", { unit: "" })}>
          −
        </button>
        <svg viewBox="0 0 100 170" className="h-44" role="img" aria-label={t("bottle.sub", { n: count, goal, l: liters })}>
          <defs>
            <clipPath id="bottle-clip">
              <path d="M38 8h24v14c0 6 20 10 20 30v100a10 10 0 0 1-10 10H28a10 10 0 0 1-10-10V52c0-20 20-24 20-30Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#bottle-clip)">
            <rect width="100" height="170" fill="var(--c-water-soft)" />
            <g style={{ transform: `translateY(${y}px)`, transition: "transform 900ms var(--ease-settle)" }}>
              <path className="wave" d="M-40 0 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V200 H-40Z" fill="var(--c-water)" opacity="0.85" />
              <path className="wave wave2" d="M-40 3 q15 -7 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V200 H-40Z" fill="var(--c-water)" opacity="0.55" />
            </g>
          </g>
          <path d="M38 8h24v14c0 6 20 10 20 30v100a10 10 0 0 1-10 10H28a10 10 0 0 1-10-10V52c0-20 20-24 20-30Z" fill="none" stroke="var(--c-water)" strokeWidth="3" strokeLinejoin="round" />
          <rect x="36" y="2" width="28" height="8" rx="3" fill="var(--c-water)" />
        </svg>
        <button onClick={() => add(1)} className="press on-fill grid size-14 place-items-center rounded-full bg-water text-2xl font-bold" aria-label={t("water.add", { unit: "" })}>
          +
        </button>
      </div>
      {count >= goal && <p className="mt-2 text-center text-sm font-semibold text-water">{t("bottle.full")}</p>}
    </Card>
  );
}

// --- Wind down -----------------------------------------------------------------

function inLabel(min: number, t: ReturnType<typeof useI18n>["t"]) {
  if (min <= 0) return min > -60 ? t("wind.now") : t("wind.past");
  if (min < 60) return t("wind.inMin", { n: min });
  return t("wind.inH", { h: Math.floor(min / 60), m: min % 60 });
}

/** When the phone goes away, when you're in bed, and how last night went. */
export function WindDownCard({ today, left }: { today: Day; left: number }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const checkins = useCheckins();
  const tz = settings?.timezone || DEFAULT_TZ;
  const [now, setNow] = useState(() => nowMinIn(tz));
  useEffect(() => {
    const id = window.setInterval(() => setNow(nowMinIn(tz)), 30_000);
    return () => window.clearInterval(id);
  }, [tz]);

  const w = windDown(prefs, left, now);
  const nights = Array.from({ length: 7 }, (_, i) => checkins?.sleep.get(addDays(today, -i)) ?? 0).filter((h) => h > 0);
  const last = checkins?.sleep.get(today) ?? checkins?.sleep.get(addDays(today, -1));
  const week = sleepWeek(nights);
  const early = left >= 0 && left <= 14;

  return (
    <Card>
      <CardTitle icon="🌙" tone="sleep" sub={t("wind.sub", { bed: w.bedtime })}>
        {t("wind.title")}
      </CardTitle>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-sleep-soft p-3">
          <p className="text-[13px] font-semibold text-ink-3">📵 {t("wind.phone")}</p>
          <p className="figure text-2xl font-extrabold text-sleep tabular">{w.phoneAway}</p>
          <p className="text-[13px] text-ink-3">{inLabel(w.untilPhone, t)}</p>
        </div>
        <div className="rounded-2xl bg-sleep-soft p-3">
          <p className="text-[13px] font-semibold text-ink-3">🛏️ {t("wind.bed")}</p>
          <p className="figure text-2xl font-extrabold text-sleep tabular">{w.bedtime}</p>
          <p className="text-[13px] text-ink-3">{inLabel(w.untilBed, t)}</p>
        </div>
      </div>
      {early && <p className="mt-2 text-[13px] text-ink-3">{t("wind.earlier")}</p>}
      <div className="mt-3 border-t border-line pt-3 text-[14px]">
        {last != null ? (
          <p>
            <span className="text-ink-3">{t("wind.last")} </span>
            <span className="figure font-extrabold text-sleep">{t("wind.score", { n: sleepScore(last) })}</span>
            <span className="text-ink-3"> · {t("week.sleepVal", { n: last })}</span>
          </p>
        ) : (
          <p className="text-ink-3">{t("wind.noSleep")}</p>
        )}
        {week && week.nights > 1 && <p className="mt-1 text-ink-3">{t("wind.week", { avg: week.avg, score: week.score, debt: week.debt })}</p>}
      </div>
      <button
        role="switch"
        aria-checked={prefs.nightTint}
        onClick={() => {
          vibrate("tick");
          void updatePrefs((p) => ({ nightTint: !p.nightTint }));
        }}
        className="press mt-3 flex w-full items-center gap-3 rounded-2xl bg-sunken px-3 py-2.5 text-start"
      >
        <span className="text-xl" aria-hidden>🕯️</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold">{t("tint.title")}</span>
          <span className="block text-[12.5px] text-ink-3">{t("tint.sub")}</span>
        </span>
        <span className={`care-switch ${prefs.nightTint ? "on" : ""}`} aria-hidden />
      </button>
    </Card>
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
    <Card>
      <CardTitle icon="☕" tone="warm" sub={t("drink.sub", { time: prefs.caffeineCutoff })}>
        {t("drink.title")}
      </CardTitle>
      <div className="flex items-center gap-4">
        <SegRing value={mg / CAFFEINE_DAY_MG} size={104} thickness={10} segments={20} hue={mg > CAFFEINE_DAY_MG ? "var(--rose)" : "var(--warm)"} label={t("drink.ring", { mg })}>
          <span className="figure text-[22px] leading-none font-extrabold tabular">{mg}</span>
          <span className="text-[11px] font-semibold text-ink-3">{t("drink.ofMg", { mg: CAFFEINE_DAY_MG })}</span>
        </SegRing>
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 text-[12px] font-semibold text-ink-3">{t("drink.week")}</p>
          <WeekBars days={week} values={weekMg} max={CAFFEINE_DAY_MG} hue="var(--warm)" label={t("drink.week")} />
        </div>
      </div>
    </Card>
  );
}

/** The tea and coffee buttons, for logging a cup. Lives in the meals sheet on Today. */
export function DrinkButtons({ today }: { today: Day }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const all = useEntries("drink");
  const mine = (all ?? []).filter((e) => e.day === today);
  const types = mine.map((e) => e.data.type as Drink);
  const late = pastCutoff(prefs.caffeineCutoff, nowMinIn(settings?.timezone || DEFAULT_TZ));
  const mg = caffeineMg(types);
  const add = (type: Drink) => {
    vibrate("tap");
    void putEntry({ kind: "drink", day: today, data: { type } });
  };
  return (
    <div>
      <div className="grid grid-cols-4 gap-2">
        {DRINKS.map((d) => (
          <button key={d} onClick={() => add(d)} className="press flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl bg-warm-soft text-[13px] font-semibold text-warm">
            <span className="text-2xl" aria-hidden>{DRINK_EMOJI[d]}</span>
            {t(`drink.${d}` as Key)}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-ink-2">{types.length ? t("drink.count", { n: types.length, mg }) : t("drink.none")}</p>
      {late && types.length > 0 && <p className="mt-1 text-sm font-semibold text-warm">{t("drink.late", { time: prefs.caffeineCutoff })}</p>}
      {mine.length > 0 && (
        <button onClick={() => void removeEntry(mine[0].id)} className="press mt-2 min-h-11 rounded-xl bg-sunken px-4 text-sm font-semibold text-ink-2">
          {t("drink.undo")}
        </button>
      )}
    </div>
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
    <Card>
      <CardTitle icon="🧘" tone="move">
        {t("stretch.title")}
      </CardTitle>
      {cur ? (
        <div className="space-y-3 text-center">
          <p className="text-5xl" aria-hidden>{cur.emoji}</p>
          <p className="text-[16px] font-semibold">{t(`stretch.${cur.id}` as Key)}</p>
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
    <Card>
      <CardTitle icon="🧠" tone="mind">
        {t("mind.title")}
      </CardTitle>
      <p className="mb-1.5 text-[13px] font-semibold text-ink-3">{t("energy.week")}</p>
      <WeekBars days={week} values={weekEnergy} max={5} hue="var(--c-mind)" label={t("energy.week")} />
      {jar.length > 0 && (
        <div className="grat-jar mt-4">
          <p className="mb-2 flex items-center justify-between text-[12px] font-semibold text-ink-3">
            <span>{t("grat.jar")}</span>
            <span className="tabular">{t("grat.count", { n: jar.length })}</span>
          </p>
          <ul className="space-y-1.5">
            {jar.slice(0, 5).map((g, i) => (
              <li key={g.id} className="grat-note" style={{ animationDelay: `${i * 70}ms` }}>
                <span dir="auto" className="min-w-0 flex-1 truncate">{String(g.data.text)}</span>
                {g.day && <span className="shrink-0 text-[11px] text-ink-3 tabular">{formatDay(g.day, { day: "numeric", month: "short" })}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** Today's energy, one tap. Lives in the mood sheet on Today. */
export function EnergyPicker({ today }: { today: Day }) {
  const { t } = useI18n();
  const energy = useEntries("energy");
  const level = (energy ?? []).find((e) => e.day === today)?.data.level;
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-ink-3">{t("energy.title")}</p>
      <div className="grid grid-cols-5 gap-1.5">
        {ENERGY.map(({ v, e }) => {
          const on = level === v;
          return (
            <button
              key={v}
              onClick={() => {
                vibrate("tap");
                void putEntry({ id: `energy-${today}`, kind: "energy", day: today, data: { level: v } });
              }}
              aria-pressed={on}
              className={`press flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl text-[12px] font-semibold ${on ? "bg-mind text-white on-fill" : "bg-mind-soft text-mind"}`}
            >
              <span className="text-2xl" aria-hidden>{e}</span>
              {t(`energy.${v}` as Key)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const energyEmoji = (level: unknown) => ENERGY.find((x) => x.v === Number(level))?.e ?? null;

/** One good thing about today. Lives in the note sheet on Today. */
export function GratitudeField({ today }: { today: Day }) {
  const { t } = useI18n();
  const gratitude = useEntries("gratitude");
  const gid = `gratitude-${today}`;
  const saved = (gratitude ?? []).find((e) => e.id === gid);
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? String(saved?.data.text ?? "");
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-ink-3">{t("grat.title")}</p>
      <textarea dir="auto"
        value={shown}
        onChange={(e) => setText(e.target.value.slice(0, 200))}
        placeholder={t("grat.ph")}
        rows={2}
        className="w-full resize-none rounded-2xl border border-line bg-sunken p-3 text-[16px] outline-none focus:border-mind"
      />
      <Button
        variant="soft"
        className="mt-2 w-full"
        disabled={!shown.trim() || shown.trim() === String(saved?.data.text ?? "")}
        onClick={() => {
          vibrate("confirm");
          falconReact("log");
          void putEntry({ id: gid, kind: "gratitude", day: today, data: { text: shown.trim() } });
          setText(null);
        }}
      >
        {saved && shown.trim() === String(saved.data.text) ? t("grat.saved") : t("grat.save")}
      </Button>
    </div>
  );
}

// --- Supplement shelf ----------------------------------------------------------

export function SupplementShelf({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const settings = useSettings();
  const lists = useHabits();
  const done = useDoneDays();
  const stocks = useEntries("stock");
  const [supplyOpen, setSupplyOpen] = useState(false);
  if (!settings || !lists || !done || !stocks) return null;
  const left = (id: string) => {
    const st = readStock(stocks.find((e) => e.id === `stock-${id}`)?.data);
    return st ? servingsLeft(st, done.get(id)) : null;
  };
  const supps = lists.supplements;
  const taken = supps.filter((s) => done.get(s.id)?.has(today)).length;
  const span = (id: string) => {
    const days = done.get(id);
    if (!days) return 0;
    let n = 0;
    for (let d = today; days.has(d) && n < 400; d = addDays(d, -1)) n++;
    return n;
  };
  return (
    <Card>
      <CardTitle icon="💊" tone="body" sub={supps.length && settings.supplementsEnabled ? t("shelf.sub", { n: taken, total: supps.length }) : undefined}>
        {t("shelf.title")}
      </CardTitle>
      {!settings.supplementsEnabled ? (
        <p className="text-[15px] text-ink-2">{t("shelf.off")}</p>
      ) : supps.length === 0 ? (
        <p className="text-[15px] text-ink-2">{t("shelf.empty")}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {supps.map((s) => {
            const on = done.get(s.id)?.has(today) ?? false;
            const streak = span(s.id);
            const rest = left(s.id);
            return (
              <button
                key={s.id}
                onClick={() => {
                  vibrate(on ? "tick" : "confirm");
                  if (!on) falconReact("tick");
                  void toggleHabit(s.id, today);
                }}
                aria-pressed={on}
                className={`press relative flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl p-2 text-center text-[12px] font-semibold ${on ? "bg-body text-white on-fill" : "bg-body-soft text-body"}`}
              >
                <span className="text-3xl" aria-hidden>{s.emoji}</span>
                <span className="line-clamp-2 leading-tight"><bdi>{displayName(s.name, lang)}</bdi></span>
                {streak > 1 && <span className="tabular text-[11px] opacity-80">🔥 {streak}</span>}
                {rest !== null && (
                  <span className={`supply-pill tabular ${rest <= LOW ? "supply-low" : ""}`}>{t("supply.left", { n: rest })}</span>
                )}
                {on && <span className="absolute top-1.5 end-2 text-sm" aria-hidden>✓</span>}
              </button>
            );
          })}
        </div>
      )}
      {settings.supplementsEnabled && supps.some((s) => (left(s.id) ?? LOW + 1) <= LOW) && (
        <p className="mt-3 rounded-2xl bg-gold-soft px-3 py-2 text-[13px] leading-snug text-gold">
          {t("supply.low", {
            names: supps
              .filter((s) => (left(s.id) ?? LOW + 1) <= LOW)
              .map((s) => displayName(s.name, lang))
              .join(lang === "ar" ? "، " : ", "),
          })}
        </p>
      )}
      {settings.supplementsEnabled && supps.length > 0 && (
        <button className="mt-3 text-[13px] font-semibold text-ink-3" onClick={() => setSupplyOpen(true)}>
          📦 {t("supply.open")}
        </button>
      )}
      {settings.supplementsEnabled && supps.some((s) => suppTip(s.name)) && (
        <details className="supp-when mt-3 rounded-2xl bg-sunken px-3 py-2">
          <summary className="cursor-pointer text-[13px] font-semibold text-ink-2">🕒 {t("suppWhen.title")}</summary>
          <ul className="mt-2 space-y-2 pb-1">
            {supps.map((s) => {
              const tip = suppTip(s.name);
              if (!tip) return null;
              return (
                <li key={s.id} className="flex gap-2 text-[13.5px] leading-snug">
                  <span aria-hidden>{s.emoji}</span>
                  <span>
                    <span className="font-semibold"><bdi>{displayName(s.name, lang)}</bdi>: </span>
                    <span className="text-ink-2">{lang === "ar" ? tip.ar : tip.en}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-1 text-[12px] text-ink-3">{t("suppWhen.note")}</p>
        </details>
      )}
      <Sheet open={supplyOpen} onClose={() => setSupplyOpen(false)} title={t("supply.title")}>
        <p className="mb-3 text-[14px] leading-snug text-ink-2">{t("supply.lead")}</p>
        <ul className="space-y-2">
          {supps.map((s) => (
            <SupplyRow key={s.id} name={displayName(s.name, lang)} emoji={s.emoji} id={s.id} today={today} left={left(s.id)} />
          ))}
        </ul>
      </Sheet>
    </Card>
  );
}


/** One supplement in the supply sheet: type how many servings are in the tub now. */
function SupplyRow({ id, name, emoji, today, left }: { id: string; name: string; emoji: string; today: Day; left: number | null }) {
  const { t } = useI18n();
  const [value, setValue] = useState(left === null ? "" : String(left));
  const save = () => {
    const n = Math.round(readNum(value));
    if (!value.trim() || !Number.isFinite(n) || n <= 0) {
      if (left !== null) void removeEntry(`stock-${id}`);
      return;
    }
    if (n === left) return;
    vibrate("tap");
    void putEntry({ id: `stock-${id}`, kind: "stock", day: today, data: { count: Math.min(n, 999), since: today } });
  };
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-sunken p-3">
      <span className="text-2xl" aria-hidden>{emoji}</span>
      <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
      <input
        inputMode="numeric"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
        onBlur={save}
        placeholder="0"
        aria-label={t("supply.aria", { name })}
        className="figure w-16 rounded-xl border border-line bg-transparent px-2 py-1 text-center text-lg outline-none focus:border-gold"
      />
      <span className="w-16 text-[12px] text-ink-3">{t("supply.unit")}</span>
    </li>
  );
}
