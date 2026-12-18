"use client";

import { challengeFor, ticked, toggleDay } from "@/lib/challenge";
import { type Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { useHealth } from "@/lib/healthBridge";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { falconReact } from "@/lib/mascot";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Card } from "../ui";

const WATCH_TICKED = new Set(["early", "sleep", "walk"]);

/** One small stretch goal a week from Saqr, ticked a day at a time. */
export function ChallengeCard({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const saved = useEntries("challenge");
  const health = useHealth();
  if (!saved) return null;
  const start = challengeFor(today).weekStart;
  const entry = saved.find((e) => e.id === `challenge-${start}`);
  const swaps = typeof entry?.data.swaps === "number" ? entry.data.swaps : 0;
  const { challenge, days } = challengeFor(today, swaps);
  const done = ticked(entry?.data.days, days);
  const won = done.length >= challenge.goal;
  const todayDone = done.includes(today);
  const words = challenge[lang];
  // These three the watch can see for itself, so no tap is needed.
  const byWatch = health.native && health.connected && WATCH_TICKED.has(challenge.id);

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
    <Card className={`chal-slim${won ? " chal-won" : ""}`}>
      <div className="flex items-center gap-3">
        <span className="chal-emoji" aria-hidden>
          {challenge.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.75rem] font-semibold text-ink-3">{t("chal.title")}</p>
          <p className="truncate text-[0.9375rem] leading-tight font-bold">{words.title}</p>
          <p className="mt-0.5 text-[0.75rem] text-ink-3 tabular" aria-label={t("chal.week")}>
            {won ? "🏆 " : ""}{t("chal.sub", { n: done.length, goal: challenge.goal })}
            {byWatch && ` · ${t("chal.byWatch")}`}
          </p>
        </div>
        <button
            type="button"
            onClick={tick}
            aria-pressed={todayDone}
            className={`press min-h-11 shrink-0 rounded-full px-4 text-[0.875rem] font-bold ${todayDone ? "bg-sunken text-ink-2" : "bg-accent text-accent-ink"}`}
          >
            {todayDone ? t("chal.undo") : t("chal.do")}
          </button>
      </div>
      {done.length === 0 && swaps < 3 && (
        <button type="button" onClick={() => void save([], swaps + 1)} className="press mt-1 ms-[3.25rem] text-[0.75rem] font-semibold text-ink-3 underline-offset-2 hover:underline">
          {t("chal.swap")}
        </button>
      )}
    </Card>
  );
}
