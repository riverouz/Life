"use client";

import { useState } from "react";
import { addSet, deleteSet, updateSet } from "@/lib/actions";
import type { Machine, WorkoutSet } from "@/lib/db";
import { formatDay, type Day } from "@/lib/dates";
import { addRest, mmss, startRest, stopRest, useRest } from "@/lib/restTimer";
import { kg, prefill, sessionsFor, summarize, topWeight, weightLabel } from "@/lib/workouts";
import { Icon } from "../Icon";
import { displayName } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Button, Sheet, vibrate } from "../ui";
import { RestRing } from "./RestRing";

export function SetSheet({
  machine,
  sets,
  today,
  onClose,
  onEdit,
}: {
  machine: Machine | null;
  sets: WorkoutSet[];
  today: Day;
  onClose: () => void;
  onEdit: (m: Machine) => void;
}) {
  const { lang } = useI18n();
  return (
    <Sheet open={!!machine} onClose={onClose} title={machine ? `${machine.emoji} ${displayName(machine.name, lang)}` : ""}>
      {machine && <SetForm key={machine.id} machine={machine} sets={sets} today={today} onEdit={() => onEdit(machine)} />}
    </Sheet>
  );
}

function SetForm({ machine, sets, today, onEdit }: { machine: Machine; sets: WorkoutSet[]; today: Day; onEdit: () => void }) {
  const sessions = sessionsFor(sets, machine.id);
  const cardio = machine.kind === "cardio";
  const start = prefill(sessions, machine.kind, today);
  const [weight, setWeight] = useState(start.weightKg);
  const [reps, setReps] = useState(start.reps);
  const [minutes, setMinutes] = useState(start.minutes);
  const [hintUsed, setHintUsed] = useState(false);
  const [newBest, setNewBest] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const { t } = useI18n();
  const rest = useRest();

  const todays = sessions.find((s) => s.day === today)?.sets ?? [];
  const last = sessions.find((s) => s.day < today);
  const best = sessions.reduce((m, s) => Math.max(m, topWeight(s.sets)), 0);

  const add = async () => {
    vibrate("confirm");
    if (editingId) {
      if (cardio) await updateSet(editingId, { minutes });
      else await updateSet(editingId, { reps, weightKg: weight });
      setEditingId(null);
      return;
    }
    if (cardio) await addSet(today, machine.id, { minutes });
    else {
      await addSet(today, machine.id, { reps, weightKg: weight });
      startRest();
      // A personal best only counts once there's a past to beat.
      if (best > 0 && weight > best) setNewBest(weight);
    }
  };

  const beginEdit = (s: WorkoutSet) => {
    setEditingId(s.id);
    setNewBest(null);
    if (cardio) setMinutes(s.minutes ?? 0);
    else {
      setWeight(s.weightKg ?? 0);
      setReps(s.reps ?? 0);
    }
  };

  return (
    <div className="space-y-4">
      {newBest != null && (
        <p role="status" className="animate-rise rounded-2xl bg-accent px-4 py-3 font-semibold text-accent-ink">
          {t("work.pr", { n: kg(newBest) })}
        </p>
      )}
      {last ? (
        <p className="tabular text-[15px] text-ink-2">
          {t("work.last", { date: formatDay(last.day, { weekday: "short", day: "numeric", month: "short" }) })}{" "}
          <span className="font-semibold text-ink">{summarize(last.sets, machine.kind)}</span>
          {!cardio && best > 0 && <span className="text-ink-3"> · {t("work.best", { n: kg(best) })}</span>}
        </p>
      ) : (
        <p className="text-[15px] text-ink-2">{t("work.first")}</p>
      )}

      {start.hint && !hintUsed && (
        <div className="flex items-center gap-3 rounded-2xl bg-accent-soft px-3 py-2.5">
          <p className="flex-1 text-[15px]">
            💡{" "}
            {start.hint.kind === "weight"
              ? t("work.hintKg", { n: kg(start.hint.weightKg ?? 0) })
              : start.hint.kind === "minutes"
                ? t("work.hintMin", { last: kg(start.hint.last ?? 0), n: kg(start.hint.minutes ?? 0) })
                : t("work.hintReps")}
          </p>
          {(start.hint.weightKg != null || start.hint.minutes != null) && (
            <button
              onClick={() => {
                if (start.hint!.weightKg != null) setWeight(start.hint!.weightKg);
                if (start.hint!.minutes != null) setMinutes(start.hint!.minutes);
                setHintUsed(true);
              }}
              className="min-h-11 shrink-0 rounded-xl bg-accent px-3 text-sm font-semibold text-accent-ink"
            >
              {t("work.use")}
            </button>
          )}
        </div>
      )}

      {cardio ? (
        <Stepper label={t("work.minutes")} value={minutes} step={5} min={1} max={600} onChange={setMinutes} />
      ) : (
        <>
          <Stepper label={t("work.weight")} unit="kg" value={weight} step={2.5} min={0} max={500} onChange={setWeight} decimals />
          {weight === 0 && <p className="-mt-2 text-center text-sm text-ink-3">{t("work.body")}</p>}
          <Stepper label={t("work.reps")} value={reps} step={1} min={1} max={500} onChange={setReps} />
        </>
      )}

      <Button onClick={add} className="w-full text-lg">
        <Icon name="plus" />{" "}
        {editingId ? t("work.saveFix") : cardio ? t("work.logMin", { n: kg(minutes) }) : t("work.addSet", { n: todays.length + 1 })}
      </Button>
      {editingId && (
        <Button variant="ghost" className="w-full" onClick={() => setEditingId(null)}>
          {t("work.cancel")}
        </Button>
      )}

      {rest != null && (
        <div className="flex items-center gap-2 rounded-2xl bg-sunken px-3 py-2 text-accent" role="timer" aria-live="off">
          <RestRing progress={rest.progress} />
          <span className="tabular flex-1 text-lg font-bold text-ink">{rest.left === 0 ? t("work.go") : t("work.rest", { time: mmss(rest.left) })}</span>
          <button onClick={() => addRest(30)} className="press min-h-11 rounded-xl px-3 font-semibold text-ink-2">
            +30s
          </button>
          <button onClick={stopRest} className="press min-h-11 rounded-xl px-3 font-semibold text-accent">
            {t("work.skip")}
          </button>
        </div>
      )}

      {todays.length > 0 && (
        <div>
          <p className="mb-1 text-sm font-semibold tracking-wide text-ink-2 uppercase">{t("work.logged")}</p>
          <ul className="divide-y divide-line">
            {todays.map((s, i) => (
              <li key={s.id} className="tabular flex min-h-12 items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => beginEdit(s)}
                  aria-pressed={editingId === s.id}
                  className="flex min-h-12 flex-1 items-center text-start"
                >
                  <span className="me-2 text-ink-3">{i + 1}.</span>
                  {cardio ? `${kg(s.minutes ?? 0)} min` : `${weightLabel(s.weightKg)} × ${s.reps}`}
                </button>
                <button
                  onClick={() => deleteSet(s.id)}
                  aria-label={t("work.deleteSet", { n: i + 1 })}
                  className="grid size-11 place-items-center rounded-full text-ink-3"
                >
                  <Icon name="trash" className="size-5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {sessions.length >= 2 && <Progress sessions={sessions.slice(0, 10).reverse()} cardio={cardio} />}

      <Button variant="ghost" className="w-full" onClick={onEdit}>
        {t("work.editMachine")}
      </Button>
    </div>
  );
}

/** Tiny single-series trend: top weight (or minutes) per session, last value labelled. */
function Progress({ sessions, cardio }: { sessions: { day: Day; sets: WorkoutSet[] }[]; cardio: boolean }) {
  const { t } = useI18n();
  const vals = sessions.map((s) => (cardio ? s.sets.reduce((sum, x) => sum + (x.minutes ?? 0), 0) : topWeight(s.sets)));
  if (vals.every((v) => v === 0)) return null;
  const W = 300;
  const H = 56;
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const x = (i: number) => 8 + (i / (vals.length - 1)) * (W - 64);
  const y = (v: number) => 8 + (hi === lo ? (H - 16) / 2 : ((hi - v) / (hi - lo)) * (H - 16));
  const last = vals.length - 1;
  return (
    <div>
      <p className="mb-1 text-sm font-semibold tracking-wide text-ink-2 uppercase">
        {cardio ? t("work.minPer") : t("work.topPer")}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Last ${vals.length} sessions, latest ${kg(vals[last])}`}>
        <path
          d={vals.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("")}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {vals.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r={i === last ? 4.5 : 3} fill="var(--accent)" stroke="var(--card)" strokeWidth={2} />
        ))}
        <text x={x(last) + 9} y={y(vals[last])} dy="0.35em" fontSize={13} fontWeight={700} fill="var(--ink)">
          {kg(vals[last])}
          {cardio ? " min" : " kg"}
        </text>
      </svg>
    </div>
  );
}

function Stepper({
  label,
  unit,
  value,
  step,
  min,
  max,
  decimals = false,
  onChange,
}: {
  label: string;
  unit?: string;
  value: number;
  step: number;
  min: number;
  max: number;
  decimals?: boolean;
  onChange: (v: number) => void;
}) {
  const [text, setText] = useState<string | null>(null); // non-null while typing
  const clamp = (v: number) => Math.min(max, Math.max(min, Number(v.toFixed(2))));
  const bump = (d: number) => {
    vibrate("tick");
    setText(null);
    onChange(clamp(value + d));
  };
  return (
    <div className="flex items-center gap-3">
      <span className="w-16 shrink-0 font-medium text-ink-2">{label}</span>
      <button onClick={() => bump(-step)} aria-label={`${label} minus ${step}`} className="grid size-14 shrink-0 place-items-center rounded-2xl bg-sunken press">
        <Icon name="minus" className="size-6" />
      </button>
      <label className="flex flex-1 items-baseline justify-center gap-1">
        <span className="sr-only">{label}</span>
        <input
          inputMode={decimals ? "decimal" : "numeric"}
          value={text ?? kg(value)}
          onFocus={(e) => {
            setText(kg(value));
            e.target.select();
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            const n = Number((text ?? "").replace(",", "."));
            if (text != null && Number.isFinite(n)) onChange(clamp(decimals ? n : Math.round(n)));
            setText(null);
          }}
          className="figure w-24 bg-transparent text-center text-4xl font-bold outline-none"
          style={{ fontSize: 36 }}
        />
        {unit && <span className="text-lg font-semibold text-ink-2">{unit}</span>}
      </label>
      <button onClick={() => bump(step)} aria-label={`${label} plus ${step}`} className="grid size-14 shrink-0 place-items-center rounded-2xl bg-sunken press">
        <Icon name="plus" className="size-6" />
      </button>
    </div>
  );
}
