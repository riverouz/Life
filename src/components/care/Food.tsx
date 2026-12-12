"use client";

import { useEffect, useState } from "react";
import { fastingState, nowMinIn } from "@/lib/care";
import { DEFAULT_TZ, type Day } from "@/lib/dates";
import { putEntry, removeEntry, updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries, usePrefs, useSettings } from "@/lib/hooks";
import { quote, type Key } from "@/lib/i18n";
import type { Prefs } from "@/lib/prefs";
import { shiftTime } from "@/lib/prefs";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

// --- Meals a day -----------------------------------------------------------------

const PER_DAY: { n: number; label: Key }[] = [
  { n: 1, label: "mpd.1" },
  { n: 2, label: "mpd.2" },
  { n: 3, label: "mpd.3" },
  { n: 0, label: "mpd.0" },
];

/** How many meals a normal day has, so Today asks for those and no more. */
export function MealsPerDayCard() {
  const { t } = useI18n();
  const prefs = usePrefs();
  return (
    <Card>
      <CardTitle icon="🍽️" tone="food">
        {t("mpd.title")}
      </CardTitle>
      <div className="mt-3 grid grid-cols-4 gap-2" role="radiogroup" aria-label={t("mpd.title")}>
        {PER_DAY.map((o) => {
          const on = prefs.mealsPerDay === o.n;
          return (
            <button
              key={o.n}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                vibrate("tick");
                void updatePrefs({ mealsPerDay: o.n });
              }}
              className={`press min-h-12 rounded-2xl text-[0.9375rem] font-bold ${on ? "bg-food-soft text-food ring-2 ring-food" : "bg-sunken text-ink-2"}`}
            >
              {t(o.label)}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[0.8125rem] text-ink-3">{t(prefs.mealsPerDay === 0 ? "mpd.subAny" : "mpd.sub")}</p>
    </Card>
  );
}

// --- Fasting window --------------------------------------------------------------

const WINDOWS: Prefs["fasting"]["window"][] = ["12:12", "14:10", "16:8", "18:6"];

/** Optional fasting windows: a ring that shows how far into eating or fasting you are. */
export function FastingCard() {
  const { t } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const [now, setNow] = useState<number | null>(null);
  const tz = settings?.timezone || DEFAULT_TZ;
  useEffect(() => {
    const tick = () => setNow(nowMinIn(tz));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [tz]);
  const f = prefs.fasting;
  const fastH = Number(f.window.split(":")[0]);
  const eatMin = (24 - fastH) * 60;
  const state = now == null ? null : fastingState(f.window, f.start, now);
  const total = state ? (state.eating ? eatMin : fastH * 60) : 1;
  const frac = state ? 1 - state.minutes / total : 0;
  const R = 52;
  const C = 2 * Math.PI * R;
  const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  const set = (patch: Partial<Prefs["fasting"]>) => {
    vibrate("tick");
    void updatePrefs((p) => ({ fasting: { ...p.fasting, ...patch } }));
  };

  return (
    <Card>
      <CardTitle
        icon="⏳"
        tone="food"
        right={
          <button
            role="switch"
            aria-checked={f.on}
            aria-label={t("fast.title")}
            onClick={() => set({ on: !f.on })}
            className={`press relative h-8 w-14 shrink-0 rounded-full transition-colors ${f.on ? "bg-food" : "bg-sunken"}`}
          >
            <span className={`knob absolute top-1 start-1 size-6 rounded-full bg-white shadow ${f.on ? "knob-on" : ""}`} />
          </button>
        }
      >
        {t("fast.title")}
      </CardTitle>
      {f.on ? (
        <>
          <div className="flex items-center gap-4">
            <svg viewBox="0 0 120 120" className="size-32 shrink-0 -rotate-90" aria-hidden>
              <circle cx="60" cy="60" r={R} fill="none" stroke="var(--sunken)" strokeWidth="10" />
              <circle
                cx="60"
                cy="60"
                r={R}
                fill="none"
                stroke={state?.eating ? "var(--c-food)" : "var(--c-sleep)"}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - frac)}
                className="ring-draw"
              />
            </svg>
            <div className="min-w-0">
              <p className={`text-[0.8125rem] font-bold ${state?.eating ? "text-food" : "text-sleep"}`}>
                {state ? t(state.eating ? "fast.eating" : "fast.fasting") : "…"}
              </p>
              <p className="figure text-4xl leading-tight">{state ? hm(state.minutes) : "–"}</p>
              <p className="text-[0.8125rem] text-ink-3">{state ? t(state.eating ? "fast.closesIn" : "fast.opensIn") : ""}</p>
              <p className="mt-1 text-[0.8125rem] text-ink-2 tabular" dir="ltr">
                {f.start} → {shiftTime(f.start, eatMin)}
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-1.5">
            {WINDOWS.map((w) => (
              <button
                key={w}
                onClick={() => set({ window: w })}
                aria-pressed={f.window === w}
                className={`press min-h-11 rounded-xl text-sm font-bold tabular ${f.window === w ? "bg-food on-fill" : "bg-food-soft text-food"}`}
              >
                {w}
              </button>
            ))}
          </div>
          <label className="mt-3 flex items-center justify-between gap-3 text-[0.875rem] font-semibold text-ink-2">
            {t("fast.start")}
            <input
              type="time"
              value={f.start}
              onChange={(e) => e.target.value && set({ start: e.target.value })}
              className="rounded-xl border border-line bg-sunken px-3 py-2 text-ink"
            />
          </label>
        </>
      ) : (
        <p className="text-[0.875rem] text-ink-2">{t("fast.off")}</p>
      )}
    </Card>
  );
}

// --- Hand-size portions ------------------------------------------------------------

const PORTIONS: { emoji: string; key: Key; hand: string }[] = [
  { emoji: "🍚", key: "portion.carbs", hand: "✊" },
  { emoji: "🍗", key: "portion.protein", hand: "🫲" },
  { emoji: "🥗", key: "portion.veg", hand: "🙌" },
  { emoji: "🫒", key: "portion.fat", hand: "👍" },
];

export function PortionGuide() {
  const { t } = useI18n();
  return (
    <Card>
      <CardTitle icon="🖐️" tone="food">
        {t("portion.title")}
      </CardTitle>
      <div className="grid grid-cols-2 gap-2">
        {PORTIONS.map((p) => (
          <div key={p.key} className="rounded-2xl border border-line bg-food-soft/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-2xl" aria-hidden>{p.emoji}</span>
              <span className="text-2xl" aria-hidden>{p.hand}</span>
            </div>
            <p className="mt-2 text-[0.875rem] leading-snug font-bold">{t(`${p.key}` as Key)}</p>
            <p className="text-[0.7812rem] leading-snug text-ink-3">{t(`${p.key}.hand` as Key)}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

// --- Lighter Iraqi dishes ------------------------------------------------------------

const DISHES = ["dolma", "tashreeb", "quzi", "kubba", "masgouf", "bamya", "tepsi", "kahi", "samoon", "kebab", "shawarma", "biryani", "pacha"] as const;
const DISH_EMOJI: Record<(typeof DISHES)[number], string> = {
  dolma: "🫑",
  tashreeb: "🍲",
  quzi: "🍛",
  kubba: "🧆",
  masgouf: "🐟",
  bamya: "🥘",
  tepsi: "🍆",
  kahi: "🥐",
  samoon: "🥖",
  kebab: "🍢",
  shawarma: "🌯",
  biryani: "🍛",
  pacha: "🍲",
};

export function IraqiDishes() {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Card>
      <CardTitle icon="🇮🇶" tone="food">
        {t("dish.title")}
      </CardTitle>
      <ul className="space-y-1.5">
        {DISHES.map((d) => {
          const on = open === d;
          return (
            <li key={d}>
              <button
                onClick={() => {
                  vibrate("tick");
                  setOpen(on ? null : d);
                }}
                aria-expanded={on}
                className={`press w-full rounded-2xl border p-3 text-start ${on ? "border-food/40 bg-food-soft" : "border-line bg-card"}`}
              >
                <span className="flex items-center gap-3">
                  <span className="text-2xl" aria-hidden>{DISH_EMOJI[d]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] font-bold">{t(`dish.${d}` as Key)}</span>
                    <span className="block text-[0.8125rem] leading-snug text-food">{t(`dish.${d}.swap` as Key)}</span>
                  </span>
                </span>
                {on && <span className="animate-rise mt-2 block text-[0.8438rem] leading-relaxed text-ink-2">{t(`dish.${d}.how` as Key)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// --- Invited to a feast ------------------------------------------------------------

const FEAST_STEPS = [
  { emoji: "🥚", key: "feast.before" },
  { emoji: "🥗", key: "feast.plate" },
  { emoji: "🪑", key: "feast.seat" },
  { emoji: "🚶", key: "feast.after" },
  { emoji: "🌅", key: "feast.tomorrow" },
] as const;

/** An عزيمة plan: enjoy the night without undoing the week. Marking it explains tomorrow's scale. */
export function FeastCard({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const feasts = useEntries("feast");
  const mine = feasts?.find((e) => e.day === today);
  const toggle = () => {
    vibrate("tap");
    if (mine) void removeEntry(mine.id);
    else void putEntry({ id: `feast-${today}`, kind: "feast", day: today, data: {} });
  };
  return (
    <Card className="feast-card">
      <CardTitle icon="🍖" tone="food">
        {t("feast.title")}
      </CardTitle>
      <ol className="grid gap-2">
        {FEAST_STEPS.map((s) => (
          <li key={s.key} className="feast-step">
            <span className="text-xl" aria-hidden>{s.emoji}</span>
            <span>{t(s.key)}</span>
          </li>
        ))}
      </ol>
      <p className="feast-say mt-3">
        <span className="block text-[0.75rem] font-semibold text-ink-3">{t("feast.sayLabel")}</span>
        <span className="block text-[0.9375rem] font-bold">{quote(t("feast.say"), lang)}</span>
      </p>
      <button
        onClick={toggle}
        aria-pressed={!!mine}
        className={`press mt-3 min-h-12 w-full rounded-2xl px-4 font-semibold ${mine ? "bg-food text-white" : "bg-sunken"}`}
      >
        {mine ? t("feast.marked") : t("feast.mark")}
      </button>
    </Card>
  );
}
