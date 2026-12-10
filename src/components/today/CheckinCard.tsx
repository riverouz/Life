"use client";

import { setMood, setSleep } from "@/lib/actions";
import type { Mood } from "@/lib/db";
import type { Day } from "@/lib/dates";
import { MOODS } from "@/lib/insights";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle, vibrate } from "../ui";

const SLEEP = [
  { hours: 4, label: "<5" },
  { hours: 5, label: "5" },
  { hours: 6, label: "6" },
  { hours: 7, label: "7" },
  { hours: 8, label: "8" },
  { hours: 9, label: "9+" },
];

export function CheckinCard({
  today,
  mood,
  sleep,
  sleepFromWatch = false,
  showMood,
  showSleep,
}: {
  today: Day;
  mood: Mood | null;
  sleep: number | null;
  /** The hours came from the watch (Android app), so they can be 6.75 rather than a button's 7. */
  sleepFromWatch?: boolean;
  showMood: boolean;
  showSleep: boolean;
}) {
  const { t } = useI18n();
  return (
    <Card id="checkin">
      <CardTitle>{t("check.title")}</CardTitle>

      {showMood && (
        <div>
          <p id="mood-q" className="mb-2 text-[15px] text-ink-2">
            {t("check.mood")}
          </p>
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-labelledby="mood-q">
            {MOODS.map((m) => {
              const on = mood === m.value;
              return (
                <button
                  key={m.value}
                  aria-pressed={on}
                  onClick={() => {
                    vibrate();
                    const next = on ? null : m.value;
                    void setMood(today, next);
                    offerUndo(next == null ? t("undo.moodClear") : t("undo.mood"), async () => {
                      await setMood(today, mood);
                    });
                  }}
                  className={`flex min-h-[68px] flex-col items-center justify-center gap-0.5 rounded-2xl press ${
                    on ? "bg-accent-soft ring-2 ring-accent" : "bg-sunken"
                  }`}
                >
                  <span className={`text-3xl ${on ? "animate-pop scale-110" : ""}`} aria-hidden>
                    {m.emoji}
                  </span>
                  <span className="text-xs font-medium text-ink-2">
                    {t(({ 1: "mood.rough", 2: "mood.low", 3: "mood.ok", 4: "mood.good", 5: "mood.great" } as const)[m.value])}
                  </span>
                </button>
              );
            })}
          </div>
          {mood != null && (
            <p className={`mt-3 rounded-2xl px-3 py-2.5 text-[15px] ${mood <= 2 ? "bg-warm-soft text-ink" : "text-ink-2"}`} aria-live="polite">
              {mood <= 2
                ? t("check.rough")
                : mood === 3
                  ? t("check.ok")
                  : t("check.good")}
            </p>
          )}
        </div>
      )}

      {showSleep && (
        <div className={showMood ? "mt-4" : ""}>
          <p id="sleep-q" className="mb-2 text-[15px] text-ink-2">
            {t("check.sleep")} <span className="text-ink-3">{t("check.hours")}</span>
          </p>
          <div className="grid grid-cols-6 gap-1.5" role="group" aria-labelledby="sleep-q">
            {SLEEP.map((s) => {
              // Watch values aren't whole hours: light up the nearest button.
              const on = sleep != null && Math.min(9, Math.max(4, Math.round(sleep))) === s.hours;
              return (
                <button
                  key={s.hours}
                  aria-pressed={on}
                  aria-label={s.label === "<5" ? t("sleep.under") : s.label === "9+" ? t("sleep.over") : t("sleep.n", { n: s.label })}
                  onClick={() => {
                    vibrate();
                    const next = on ? null : s.hours;
                    void setSleep(today, next);
                    offerUndo(next == null ? t("undo.sleepClear") : t("undo.sleep"), async () => {
                      await setSleep(today, sleep);
                    });
                  }}
                  className={`tabular min-h-12 rounded-xl text-[17px] font-semibold press ${
                    on ? "bg-accent text-accent-ink" : "bg-sunken text-ink"
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
          {sleepFromWatch && sleep != null && (
            <p className="tabular mt-2 text-sm text-ink-2">
              {t("watch.fromWatch", { h: Math.floor(sleep), m: Math.round((sleep % 1) * 60) })}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
