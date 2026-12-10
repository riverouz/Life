"use client";

import { setMood, setSleep } from "@/lib/actions";
import type { Mood } from "@/lib/db";
import type { Day } from "@/lib/dates";
import { MOODS } from "@/lib/insights";
import { offerUndo } from "@/lib/undo";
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
  showMood,
  showSleep,
}: {
  today: Day;
  mood: Mood | null;
  sleep: number | null;
  showMood: boolean;
  showSleep: boolean;
}) {
  return (
    <Card id="checkin">
      <CardTitle>Check-in</CardTitle>

      {showMood && (
        <div>
          <p id="mood-q" className="mb-2 text-[15px] text-ink-2">
            How are you feeling?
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
                    offerUndo(next == null ? "Cleared mood" : "Saved mood", async () => {
                      await setMood(today, mood);
                    });
                  }}
                  className={`flex min-h-[68px] flex-col items-center justify-center gap-0.5 rounded-2xl press ${
                    on ? "bg-accent-soft ring-2 ring-accent" : "bg-sunken"
                  }`}
                >
                  <span className={`text-3xl ${on ? "animate-pop" : ""}`} aria-hidden>
                    {m.emoji}
                  </span>
                  <span className="text-xs font-medium text-ink-2">{m.label}</span>
                </button>
              );
            })}
          </div>
          {mood != null && (
            <p className={`mt-3 rounded-2xl px-3 py-2.5 text-[15px] ${mood <= 2 ? "bg-warm-soft text-ink" : "text-ink-2"}`} aria-live="polite">
              {mood <= 2
                ? "Rough days happen, and logging it still counts. You don't have to fix today: one glass of water or a 5-minute walk is plenty. If low days keep piling up, talking to someone you trust or a doctor genuinely helps."
                : mood === 3
                  ? "Okay is okay. One tiny habit can nudge it up."
                  : "Nice. Worth noticing what helped today."}
            </p>
          )}
        </div>
      )}

      {showSleep && (
        <div className={showMood ? "mt-4" : ""}>
          <p id="sleep-q" className="mb-2 text-[15px] text-ink-2">
            Last night I slept <span className="text-ink-3">(hours)</span>
          </p>
          <div className="grid grid-cols-6 gap-1.5" role="group" aria-labelledby="sleep-q">
            {SLEEP.map((s) => {
              const on = sleep === s.hours;
              return (
                <button
                  key={s.hours}
                  aria-pressed={on}
                  aria-label={`${s.label === "<5" ? "Less than 5" : s.label === "9+" ? "9 or more" : s.label} hours`}
                  onClick={() => {
                    vibrate();
                    const next = on ? null : s.hours;
                    void setSleep(today, next);
                    offerUndo(next == null ? "Cleared sleep" : "Saved sleep", async () => {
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
        </div>
      )}
    </Card>
  );
}
