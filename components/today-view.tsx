"use client";

import { useEffect, useState } from "react";
import { RULE } from "../lib/copy";
import { countdownText, greeting, kicker, lede, mediumDate, streakText, weightLine } from "../lib/rules";
import type { HabitSlug, LifeState } from "../lib/types";
import { WalkTimer } from "./walk-timer";

type TodayProps = {
  state: LifeState;
  hour: number;
  pending: boolean;
  onToggle: (slug: HabitSlug, done: boolean) => void;
  onWalkDone: () => void;
  onFuel: (patch: { protein?: boolean; creatine?: boolean; swapDone?: boolean }) => void;
  onSleep: (patch: {
    hours?: number | null;
    screensDown?: boolean;
    lightsLow?: boolean;
    bedtimeKept?: boolean;
  }) => void;
  onJournal: (body: string) => void;
  onOpenWeek: () => void;
  onOpenMore: () => void;
};

export function TodayView(props: TodayProps) {
  const { state, hour } = props;
  const name = state.profile.preferredName || state.viewer.name;
  const start =
    state.profile.startWeightKg != null && state.profile.startWeightOn
      ? { day: state.profile.startWeightOn, kg: state.profile.startWeightKg }
      : null;
  const walk = state.habits.find((habit) => habit.slug === "walk");

  return (
    <section className="panel" aria-labelledby="today-title">
      <p className="kicker">{kicker(state.weekNumber, state.day)}</p>
      <h1 id="today-title">{greeting(hour, name)}</h1>
      <p className="lede">
        {lede({
          hour,
          weekNumber: state.weekNumber,
          todayDone: state.todayDone,
          planStartLabel: state.planStartLabel,
        })}
      </p>
      <p className="rule">{RULE}</p>
      {state.viewer.stage === "preview" ? (
        <p className="preview-line">This is the preview copy. It won't change your real days.</p>
      ) : null}

      <div className="stack">
        {state.warning === "two" ? (
          <p className="banner" role="status">
            Two days in a row slipped. Today is the reset.
          </p>
        ) : null}
        {state.warning === "slipped" ? (
          <p className="banner" role="status">
            Yesterday slipped. One habit today keeps the rule.
          </p>
        ) : null}
        {state.suggestFuel ? (
          <p className="note">
            A week of the two habits is in the book.{" "}
            <button type="button" className="btn-ghost" onClick={props.onOpenMore}>
              Whey and creatine are ready when you are
            </button>
          </p>
        ) : null}

        {state.habits.map((habit) => (
          <article key={habit.slug} className={habit.done ? "habit done" : "habit"}>
            <button
              type="button"
              className="habit-main"
              aria-pressed={habit.done}
              disabled={props.pending}
              onClick={() => props.onToggle(habit.slug, !habit.done)}
            >
              <span className="box" aria-hidden="true">
                {habit.done ? "✓" : ""}
              </span>
              <span>
                <strong>{habit.title}</strong>
                <small>{habit.detail}</small>
              </span>
            </button>
            {habit.slug === "walk" && walk && !walk.done ? (
              <WalkTimer pending={props.pending} onDone={props.onWalkDone} />
            ) : null}
          </article>
        ))}

        {state.profile.fuelOn ? (
          <article className="habit">
            <div className="habit-main" style={{ cursor: "default" }}>
              <span>
                <strong>Fuel</strong>
                <small>A checkmark only. No dose lives here.</small>
              </span>
            </div>
            <div className="checks" style={{ padding: "0 16px 8px" }}>
              <Check
                label="Whey"
                checked={state.fuel.protein}
                pending={props.pending}
                onChange={(protein) => props.onFuel({ protein })}
              />
              <Check
                label="Creatine"
                checked={state.fuel.creatine}
                pending={props.pending}
                onChange={(creatine) => props.onFuel({ creatine })}
              />
            </div>
          </article>
        ) : null}

        {state.profile.mealsOn ? (
          <article className="habit">
            <div className="habit-main" style={{ cursor: "default" }}>
              <span>
                <strong>Today's swap</strong>
                <small>{state.fuel.swap}</small>
              </span>
            </div>
            <div className="checks" style={{ padding: "0 16px 8px" }}>
              <Check
                label="I did this swap"
                checked={state.fuel.swapDone}
                pending={props.pending}
                onChange={(swapDone) => props.onFuel({ swapDone })}
              />
            </div>
          </article>
        ) : null}

        {state.profile.sleepOn ? <SleepCard state={state} pending={props.pending} onSleep={props.onSleep} /> : null}
      </div>

      <button type="button" className="glance" onClick={props.onOpenWeek}>
        <span className="label">This week</span>
        <span className="dots" aria-hidden="true">
          {state.glance.map((day) => {
            const both = day.water && day.walk;
            const one = day.water !== day.walk;
            const className = [
              "pip",
              both ? "on" : "",
              one ? "half" : "",
              day.isToday ? "today" : "",
              day.isFuture ? "future" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return <span key={day.day} className={className} />;
          })}
        </span>
      </button>

      <div className="facts">
        <p>{streakText(state.streak, state.todayDone)}</p>
        {state.countdown ? (
          <p>
            <strong>{countdownText(state.countdown.days)}</strong> {mediumDate(state.countdown.weddingOn)}.
          </p>
        ) : null}
        <p>{weightLine(state.latestWeight, start)}</p>
      </div>

      <Journal value={state.journal} pending={props.pending} onSave={props.onJournal} />
    </section>
  );
}

function Check({
  label,
  checked,
  pending,
  onChange,
}: {
  label: string;
  checked: boolean;
  pending: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} disabled={pending} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function SleepCard({
  state,
  pending,
  onSleep,
}: {
  state: LifeState;
  pending: boolean;
  onSleep: TodayProps["onSleep"];
}) {
  const [hours, setHours] = useState(state.sleep.hours == null ? "" : String(state.sleep.hours));
  useEffect(() => {
    setHours(state.sleep.hours == null ? "" : String(state.sleep.hours));
  }, [state.sleep.hours]);

  return (
    <article className="habit">
      <div className="habit-main" style={{ cursor: "default" }}>
        <span>
          <strong>Sleep</strong>
          <small>Hours are last night. The three checks are for tonight.</small>
        </span>
      </div>
      <div style={{ padding: "0 16px 16px" }}>
        <label className="field">
          <span>Hours slept last night</span>
          <input
            inputMode="decimal"
            value={hours}
            disabled={pending}
            onChange={(event) => setHours(event.target.value)}
            onBlur={() => {
              const trimmed = hours.trim();
              if (trimmed === "") {
                if (state.sleep.hours != null) onSleep({ hours: null });
                return;
              }
              const parsed = Number(trimmed);
              if (!Number.isFinite(parsed) || parsed === state.sleep.hours) return;
              onSleep({ hours: parsed });
            }}
          />
        </label>
        <div className="checks">
          <Check
            label="Screens down"
            checked={state.sleep.screensDown}
            pending={pending}
            onChange={(screensDown) => onSleep({ screensDown })}
          />
          <Check
            label="Lights low"
            checked={state.sleep.lightsLow}
            pending={pending}
            onChange={(lightsLow) => onSleep({ lightsLow })}
          />
          <Check
            label="Bedtime in the same ballpark"
            checked={state.sleep.bedtimeKept}
            pending={pending}
            onChange={(bedtimeKept) => onSleep({ bedtimeKept })}
          />
        </div>
      </div>
    </article>
  );
}

function Journal({
  value,
  pending,
  onSave,
}: {
  value: string;
  pending: boolean;
  onSave: (body: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <label className="journal">
      <span>A line for tomorrow-you</span>
      <input
        type="text"
        maxLength={280}
        value={text}
        disabled={pending}
        placeholder="Optional. One sentence."
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          if (text !== value) onSave(text);
        }}
      />
    </label>
  );
}
