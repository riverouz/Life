"use client";

import { bodyClock, CLOCK_DAYS, weddingWakeOf } from "@/lib/care";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import { updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { usePrefs } from "@/lib/hooks";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

/**
 * The wedding-day body clock: when you'll get up on the day, and the seven days
 * before it walking your wake and bed times there. Today's timeline follows it that week.
 */
export function BodyClockCard({ today, wedding }: { today: Day; wedding: Day }) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const guess = weddingWakeOf({ ...prefs, weddingWake: "" });
  const wake = weddingWakeOf(prefs);
  const days = Array.from({ length: CLOCK_DAYS + 1 }, (_, i) => CLOCK_DAYS - i).map((left) => ({
    left,
    day: addDays(wedding, -left),
    clock: bodyClock(prefs, left),
  }));
  const startsOn = addDays(wedding, -CLOCK_DAYS);
  const steady = days[0].clock?.steady;

  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="⏰" tone="sleep" sub={t("clock.sub")}>
        {t("clock.title")}
      </CardTitle>
      <label className="flex items-center justify-between gap-3">
        <span className="text-[0.9375rem] font-semibold">{t("clock.wakeLabel")}</span>
        <input
          type="time"
          value={wake ?? ""}
          onChange={(e) => {
            vibrate("tick");
            void updatePrefs({ weddingWake: e.target.value || "" });
          }}
          className="w-[7.5rem] shrink-0 rounded-xl border border-line bg-sunken px-2 py-2 tabular"
        />
      </label>
      {!wake && <p className="mt-2 text-[0.8125rem] text-ink-3">{t("clock.none")}</p>}
      {wake && !prefs.weddingWake && guess && <p className="mt-2 text-[0.8125rem] text-ink-3">{t("clock.guess")}</p>}
      {prefs.weddingWake && guess && prefs.weddingWake !== guess && (
        <button
          type="button"
          className="st-chip-btn mt-2"
          data-paper
          onClick={() => {
            const prev = prefs.weddingWake;
            vibrate("tick");
            void updatePrefs({ weddingWake: "" });
            offerUndo(t("clock.reset"), async () => { await updatePrefs({ weddingWake: prev }); });
          }}
        >
          {t("clock.reset")}
        </button>
      )}

      {wake && (
        <>
          <table className="mt-4 w-full text-[0.875rem] tabular">
            <thead>
              <tr className="text-start text-[0.75rem] text-ink-3">
                <th className="pb-1 text-start font-semibold" />
                <th className="pb-1 text-end font-semibold">{t("clock.up")}</th>
                <th className="pb-1 text-end font-semibold">{t("clock.bed")}</th>
              </tr>
            </thead>
            <tbody>
              {days.map(({ left, day, clock }) => (
                <tr key={day} className={day === today ? "font-bold text-ink" : "text-ink-2"}>
                  <td className="py-1">
                    {left === 0 ? t("clock.dayOf") : t("clock.day", { n: CLOCK_DAYS + 1 - left })}
                    <span className="ms-2 text-[0.75rem] text-ink-3">{formatDay(day, { weekday: "short", day: "numeric", month: "short" })}</span>
                    {day === today && (
                      <span className="ms-1.5 inline-block rounded-full bg-sunken px-2 py-0.5 text-[0.6875rem] font-extrabold">
                        {lang === "ar" ? "اليوم" : "Today"}
                      </span>
                    )}
                  </td>
                  <td className="py-1 text-end" dir="ltr">{clock?.wake}</td>
                  <td className="py-1 text-end" dir="ltr">{left === 0 ? "" : clock?.bed}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {steady && <p className="mt-3 text-[0.8125rem] text-ink-2">{t("clock.steady")}</p>}
          {daysBetween(today, startsOn) > 0 && (
            <p className="mt-3 text-[0.8125rem] text-ink-3">{t("clock.showsOn", { date: formatDay(startsOn, { weekday: "short", day: "numeric", month: "short" }) })}</p>
          )}
        </>
      )}
    </Card>
  );
}
