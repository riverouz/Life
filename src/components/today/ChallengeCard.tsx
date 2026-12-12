"use client";

import { challengeFor, ticked, toggleDay } from "@/lib/challenge";
import { formatDay, type Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { falconReact } from "@/lib/mascot";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

/** One small stretch goal a week from Saqr, ticked a day at a time. */
export function ChallengeCard({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const saved = useEntries("challenge");
  if (!saved) return null;
  const start = challengeFor(today).weekStart;
  const entry = saved.find((e) => e.id === `challenge-${start}`);
  const swaps = typeof entry?.data.swaps === "number" ? entry.data.swaps : 0;
  const { challenge, days } = challengeFor(today, swaps);
  const done = ticked(entry?.data.days, days);
  const won = done.length >= challenge.goal;
  const todayDone = done.includes(today);
  const words = challenge[lang];

  const save = (next: Day[], nextSwaps = swaps) =>
    putEntry({ id: `challenge-${start}`, kind: "challenge", day: start, data: { days: next, swaps: nextSwaps, cid: challengeFor(today, nextSwaps).challenge.id } });

  const tick = () => {
    const next = toggleDay(done, today);
    void save(next);
    if (next.length > done.length) {
      if (next.length === challenge.goal) {
        vibrate("done");
        falconReact("all");
        toast("🏆", t("chal.won"));
      } else {
        vibrate("tick");
        falconReact("tick");
      }
    } else vibrate("tap");
  };

  return (
    <Card className={won ? "chal-won" : ""}>
      <CardTitle icon="🦅" tone="gold" sub={t("chal.sub", { n: done.length, goal: challenge.goal })}>
        {t("chal.title")}
      </CardTitle>
      <div className="flex items-center gap-3">
        <span className="chal-emoji" aria-hidden>
          {challenge.emoji}
        </span>
        <div className="min-w-0">
          <p className="text-[1.0625rem] leading-tight font-extrabold">{words.title}</p>
          <p className="mt-0.5 text-sm text-ink-2">{words.how}</p>
        </div>
      </div>
      <div className="mt-3 flex justify-between gap-1" role="list" aria-label={t("chal.week")}>
        {days.map((d) => {
          const on = done.includes(d);
          return (
            <span key={d} role="listitem" className={`chal-day${on ? " chal-on" : ""}${d === today ? " chal-today" : ""}`} aria-label={`${formatDay(d, { weekday: "long" })}${on ? " ✓" : ""}`}>
              <span className="text-[0.6875rem] font-semibold opacity-75">{formatDay(d, { weekday: "narrow" })}</span>
              <span aria-hidden>{on ? "✓" : "·"}</span>
            </span>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={tick} className={`press min-h-12 flex-1 rounded-2xl px-4 font-bold ${todayDone ? "bg-sunken text-ink" : "bg-accent text-accent-ink"}`}>
          {todayDone ? t("chal.undo") : t("chal.do")}
        </button>
        {done.length === 0 && swaps < 3 && (
          <button type="button" onClick={() => void save([], swaps + 1)} className="press min-h-12 rounded-2xl px-4 font-semibold text-ink-2">
            {t("chal.swap")}
          </button>
        )}
      </div>
      {won && <p className="mt-2 text-sm font-semibold text-gold">{t("chal.wonSub")}</p>}
    </Card>
  );
}
