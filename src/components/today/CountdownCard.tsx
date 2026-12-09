import type { Settings } from "@/lib/db";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { Card } from "../ui";

export function CountdownCard({ settings, today, latestKg }: { settings: Settings; today: Day; latestKg?: number }) {
  const left = daysBetween(today, settings.weddingDate);
  const span = Math.max(1, daysBetween(settings.journeyStart, settings.weddingDate));
  const pct = Math.min(100, Math.max(0, (daysBetween(settings.journeyStart, today) / span) * 100));
  const dayNo = daysBetween(settings.journeyStart, today) + 1;
  const lost = latestKg != null ? settings.startWeightKg - latestKg : null;

  let headline: string;
  if (left > 1) headline = `${left} days`;
  else if (left === 1) headline = "Tomorrow!";
  else if (left === 0) headline = "Today's the day 💍";
  else headline = "Married 💍";

  return (
    <Card className="relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold tracking-wide text-ink-2 uppercase">Until the wedding</p>
          <p className="tabular mt-1 text-5xl font-bold tracking-tight">{headline}</p>
          {left > 1 && (
            <p className="tabular mt-1 text-[15px] text-ink-2">
              {Math.floor(left / 7)} weeks, {left % 7} days · {formatDay(settings.weddingDate, { day: "numeric", month: "short", year: "numeric" })}
            </p>
          )}
        </div>
        <span className="text-4xl" aria-hidden>
          💍
        </span>
      </div>

      <div className="mt-4">
        <div
          className="h-2.5 overflow-hidden rounded-full bg-sunken"
          role="progressbar"
          aria-label="Journey to the wedding"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>
        <div className="tabular mt-2 flex justify-between text-sm text-ink-2">
          <span>{pct < 1 ? `Day ${dayNo} of the journey` : `${Math.round(pct)}% of the journey`}</span>
          {lost != null && Math.abs(lost) >= 0.1 && (
            <span className={lost > 0 ? "font-semibold text-accent" : ""}>
              {lost > 0 ? `−${lost.toFixed(1)} kg so far` : `+${(-lost).toFixed(1)} kg · it's okay, keep going`}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
