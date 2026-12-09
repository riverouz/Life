"use client";

import type { HabitSlug, LifeState } from "../lib/types";

export function WeekView({
  state,
  pending,
  onToggle,
  onWeek,
}: {
  state: LifeState;
  pending: boolean;
  onToggle: (slug: HabitSlug, day: string, done: boolean) => void;
  onWeek: (week: string) => void;
}) {
  return (
    <section className="panel">
      <h2>The week</h2>
      <p className="quiet">Tap a past day if you forgot. Future squares stay empty.</p>
      <div className="week-nav">
        <button
          type="button"
          className="btn-ghost"
          disabled={!state.weekPrev || pending}
          onClick={() => state.weekPrev && onWeek(state.weekPrev)}
        >
          Previous
        </button>
        <p>{state.weekLabel}</p>
        <button
          type="button"
          className="btn-ghost"
          disabled={!state.weekNext || pending}
          onClick={() => state.weekNext && onWeek(state.weekNext)}
        >
          Next
        </button>
      </div>
      <div className="week-grid">
        <span />
        {state.week.map((day) => (
          <p key={day.day} className="head">
            {day.weekday}
            <br />
            {day.dateLabel.replace(/[A-Za-z]+$/, "").trim()}
          </p>
        ))}
        <HabitRow label="Water" slug="water" state={state} pending={pending} onToggle={onToggle} />
        <HabitRow label="Walk" slug="walk" state={state} pending={pending} onToggle={onToggle} />
      </div>
      <p className="fine">Filled means done. A ring means today. A warm circle is a missed day. Faded circles haven't happened yet.</p>
    </section>
  );
}

function HabitRow({
  label,
  slug,
  state,
  pending,
  onToggle,
}: {
  label: string;
  slug: HabitSlug;
  state: LifeState;
  pending: boolean;
  onToggle: (slug: HabitSlug, day: string, done: boolean) => void;
}) {
  return (
    <>
      <p className="side">{label}</p>
      {state.week.map((day) => {
        const done = slug === "water" ? day.water : day.walk;
        const missed = !day.isFuture && !day.isToday && !done;
        const className = ["dot", done ? "on" : "", missed ? "miss" : "", day.isToday ? "today" : "", day.isFuture ? "future" : ""]
          .filter(Boolean)
          .join(" ");
        return (
          <button
            key={day.day}
            type="button"
            className={className}
            disabled={day.isFuture || pending}
            aria-pressed={done}
            aria-label={`${label}, ${day.weekday} ${day.dateLabel}, ${done ? "done" : "not yet"}`}
            onClick={() => onToggle(slug, day.day, !done)}
          />
        );
      })}
    </>
  );
}
