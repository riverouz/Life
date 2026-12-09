import { addDays, formatDay } from "@/lib/dates";
import { MOODS, moodLabel, type WeekStats } from "@/lib/insights";
import { Card, CardTitle } from "../ui";

const pct = (s: WeekStats) => (s.habitsPossible ? Math.round((s.habitsDone / s.habitsPossible) * 100) : null);

export function WeekCard({ week, last }: { week: WeekStats; last: WeekStats }) {
  const now = pct(week);
  const before = pct(last);

  let compare: string | null = null;
  if (now != null && before != null && last.habitsPossible > 0) {
    if (now > before) compare = `Up from ${before}% last week. Momentum. 📈`;
    else if (now === before) compare = `Same as last week (${before}%). Steady counts.`;
    else compare = `Last week was ${before}%. Fresh week, fresh start.`;
  }

  return (
    <Card>
      <CardTitle
        right={
          <span className="text-sm text-ink-3">
            {formatDay(week.from, { day: "numeric", month: "short" })} – {formatDay(addDays(week.from, 6), { day: "numeric", month: "short" })}
          </span>
        }
      >
        This week
      </CardTitle>
      <div className="flex items-end gap-3">
        <p className="tabular text-5xl font-bold tracking-tight">{now ?? 0}%</p>
        <p className="tabular pb-1.5 text-ink-2">
          habits · {week.habitsDone} of {week.habitsPossible}
        </p>
      </div>
      {compare && <p className="mt-1 text-[15px] text-ink-2">{compare}</p>}
      <dl className="tabular mt-4 grid grid-cols-2 gap-2">
        <Tile label="Water goal hit" value={week.waterDays ? `${week.waterGoalDays} of ${week.waterDays} days` : "—"} />
        <Tile
          label="Average mood"
          value={week.moodAvg == null ? "—" : `${MOODS[Math.round(week.moodAvg) - 1].emoji} ${moodLabel(week.moodAvg)}`}
        />
        <Tile label="Average sleep" value={week.sleepAvg == null ? "—" : `${week.sleepAvg.toFixed(1)} h`} />
        <Tile label="Healthy meals" value={week.mealsLogged ? `${week.healthyMeals} of ${week.mealsLogged}` : "—"} />
      </dl>
    </Card>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-sunken px-3 py-2.5">
      <dd className="text-lg font-bold">{value}</dd>
      <dt className="text-xs text-ink-2">{label}</dt>
    </div>
  );
}
