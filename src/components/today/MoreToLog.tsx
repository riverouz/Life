"use client";

import { useState } from "react";
import { toggleHabit } from "@/lib/actions";
import type { Habit } from "@/lib/db";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useDoneDays, useHabits, useSettings, useWaists, useWeights } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { isDue, scheduleOf } from "@/lib/schedule";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { ToolList } from "../ToolList";
import { Card, CardTitle, vibrate } from "../ui";
import { WeightForm } from "../WeightSheet";
import { MeasureForm } from "../weight/Measures";
import { ProgressPhotos } from "../weight/Photos";

/**
 * Everything you record lives on Today. The daily rows sit in the timeline;
 * the occasional ones (tape, photos, older weigh-ins, a forgotten tick) fold into this one list.
 */
export function MoreToLog({ today }: { today: Day }) {
  const { t } = useI18n();
  return (
    <ToolList
      title={t("log.more")}
      tools={[
        { id: "measure", hue: "var(--c-body)", emoji: "📏", title: t("measure.title"), render: () => <MeasureForm today={today} /> },
        { id: "photo", hue: "var(--c-body)", emoji: "📸", title: t("photo.title"), render: () => <ProgressPhotos today={today} mode="log" /> },
        { id: "weighins", hue: "var(--c-body)", emoji: "⚖️", title: t("log.weighins"), render: () => <WeighIns today={today} /> },
        { id: "pastday", hue: "var(--accent)", emoji: "🗓️", title: t("log.pastDay"), render: () => <PastDay today={today} /> },
      ]}
    />
  );
}

/** Older weigh-ins: tap one to change or delete it, or add one for a day you missed. */
function WeighIns({ today }: { today: Day }) {
  const { t } = useI18n();
  const weights = useWeights();
  const waists = useWaists();
  const settings = useSettings();
  const [editing, setEditing] = useState<{ day: Day; kg: number; existing: boolean } | null>(null);
  const [other, setOther] = useState<Day>(addDays(today, -1));
  if (!weights || !waists || !settings) return null;
  const last = weights.at(-1)?.weightKg ?? settings.startWeightKg;

  if (editing) {
    return (
      <Card>
        <CardTitle icon="⚖️" tone="body">{formatDay(editing.day, { weekday: "long", day: "numeric", month: "long" })}</CardTitle>
        <WeightForm
          key={editing.day}
          day={editing.day}
          initialKg={editing.kg}
          initialWaist={waists.find((w) => w.day === editing.day)?.cm ?? null}
          showWaist={settings.showWaist !== false}
          canDelete={editing.existing}
          onDone={() => setEditing(null)}
        />
        <button type="button" className="press mt-2 min-h-11 w-full text-[0.875rem] font-semibold text-ink-3" onClick={() => setEditing(null)}>
          {t("log.back")}
        </button>
      </Card>
    );
  }

  return (
    <Card>
      <CardTitle icon="⚖️" tone="body" sub={t("log.weighinsSub")}>{t("log.weighins")}</CardTitle>
      {weights.length > 0 && (
        <ul className="space-y-1.5">
          {[...weights].reverse().slice(0, 8).map((w) => (
            <li key={w.day} className="todo-row rounded-2xl">
              <button
                type="button"
                onClick={() => setEditing({ day: w.day, kg: w.weightKg, existing: true })}
                className="press flex min-h-12 w-full items-center justify-between gap-3 px-3 text-start"
              >
                <span className="text-ink-2">{formatDay(w.day, { weekday: "short", day: "numeric", month: "short" })}</span>
                <span className="figure font-bold">
                  {w.weightKg.toFixed(1)} <span className="text-[0.75rem] text-ink-3">{t("unit.kg")}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-center gap-2">
        <input
          type="date"
          value={other}
          max={today}
          onChange={(e) => e.target.value && setOther(e.target.value as Day)}
          aria-label={t("log.otherDay")}
          className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-sunken px-3 text-[0.9375rem] outline-none"
        />
        <button
          type="button"
          className="press min-h-12 shrink-0 rounded-2xl bg-body-soft px-4 text-[0.875rem] font-bold text-body"
          onClick={() => {
            if (other > today) return;
            vibrate("tap");
            const had = weights.find((w) => w.day === other);
            setEditing({ day: other, kg: had?.weightKg ?? last, existing: Boolean(had) });
          }}
        >
          {t("log.otherDay")}
        </button>
      </div>
    </Card>
  );
}

/** Tick a habit on one of the last seven days, for the times you did it and forgot to log. */
function PastDay({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const lists = useHabits();
  const doneDays = useDoneDays();
  const settings = useSettings();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -(i + 1)));
  const [day, setDay] = useState<Day>(days[0]);
  if (!lists || !doneDays || !settings) return null;
  const tracked: Habit[] = [...lists.habits, ...(settings.supplementsEnabled ? lists.supplements : [])];
  const daysFor = (id: string) => doneDays.get(id) ?? EMPTY_DAYS;
  const due = tracked.filter((h) => isDue(scheduleOf(h), day) || daysFor(h.id).has(day));

  return (
    <Card>
      <CardTitle icon="🗓️" tone="mind" sub={t("log.pastSub")}>{t("log.pastDay")}</CardTitle>
      <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 no-scrollbar" role="radiogroup">
        {days.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={d === day}
            onClick={() => {
              vibrate("tick");
              setDay(d);
            }}
            className={`press flex min-h-14 min-w-14 shrink-0 flex-col items-center justify-center rounded-2xl px-2 text-[0.75rem] font-semibold ${
              d === day ? "bg-accent text-accent-ink" : "bg-sunken text-ink-2"
            }`}
          >
            <span>{formatDay(d, { weekday: "short" })}</span>
            <span className="figure text-[1rem] font-bold">{formatDay(d, { day: "numeric" })}</span>
          </button>
        ))}
      </div>
      {due.length === 0 ? (
        <p className="text-[0.875rem] text-ink-3">{t("log.nothing")}</p>
      ) : (
        <ul className="space-y-2">
          {due.map((h) => {
            const done = daysFor(h.id).has(day);
            return (
              <li key={h.id} className={`todo-row rounded-2xl${done ? " todo-row-done" : ""}`}>
                <button
                  type="button"
                  onClick={() => {
                    vibrate();
                    void toggleHabit(h.id, day);
                  }}
                  aria-pressed={done}
                  className="press flex min-h-14 w-full items-center gap-3 px-3 text-start"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sunken text-xl" aria-hidden>
                    {h.emoji}
                  </span>
                  <span className={`flex-1 font-semibold ${done ? "text-ink-3 line-through decoration-2 decoration-accent/60" : ""}`}>
                    <bdi>{displayName(h.name, lang)}</bdi>
                  </span>
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-full border-2 ${
                      done ? "border-accent bg-accent text-accent-ink" : "border-line text-transparent"
                    }`}
                  >
                    <Icon name="check" draw={done} className="size-5" />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
