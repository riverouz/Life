"use client";

import { useRef, useState } from "react";
import { addSet, deleteSet, restoreSet, updateSet } from "@/lib/actions";
import type { Machine, WorkoutSet } from "@/lib/db";
import { formatDay, type Day } from "@/lib/dates";
import { burst } from "@/lib/burst";
import { startRest } from "@/lib/restTimer";
import { useEntries } from "@/lib/hooks";
import { estimate1RM, platesPerSide } from "@/lib/platesCalc";
import { RPE_KIND, setSetRpe, type RpeLevel } from "@/lib/routines";
import { offerUndo } from "@/lib/undo";
import { kg, prefill, sessionsFor, summarize, topWeight, weightLabel } from "@/lib/workouts";
import { Icon } from "../Icon";
import { countWords, displayName } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Button, Sheet, vibrate } from "../ui";
import { BarbellArt } from "../us/art/StudioArt";
import { useUs } from "../us/useUs";
import { Kit } from "./Kit";
import { Rest } from "./Rest";
import { step } from "@/lib/log";
import { Num } from "../us/log/Stepper";

const RPE_LABEL: Record<RpeLevel, { en: string; ar: string }> = {
  easy: { en: "Easy", ar: "سهل" },
  solid: { en: "Solid", ar: "مضبوط" },
  max: { en: "Max", ar: "أقصى" },
};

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
    <Sheet open={!!machine} onClose={onClose} title={machine ? displayName(machine.name, lang) : ""}>
      {machine && <SetForm key={machine.id} machine={machine} sets={sets} today={today} onEdit={() => onEdit(machine)} />}
    </Sheet>
  );
}

function SetForm({ machine, sets, today, onEdit }: { machine: Machine; sets: WorkoutSet[]; today: Day; onEdit: () => void }) {
  const sessions = sessionsFor(sets, machine.id);
  const cardio = machine.kind === "cardio";
  const start = prefill(sessions, machine.kind, today);
  const rpeRows = useEntries(RPE_KIND);
  const rpeBySetId = new Map<string, RpeLevel>();
  for (const e of rpeRows ?? []) {
    if (e.deleted) continue;
    const lv = e.data.level;
    if (lv === "easy" || lv === "solid" || lv === "max") {
      rpeBySetId.set(e.id.replace(/^rpe-/, ""), lv);
    }
  }
  const [weight, setWeight] = useState(start.weightKg);
  const [reps, setReps] = useState(start.reps);
  const [minutes, setMinutes] = useState(start.minutes);
  const [hintUsed, setHintUsed] = useState(false);
  const [newBest, setNewBest] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [rpe, setRpe] = useState<RpeLevel | null>(null);
  const [showPlates, setShowPlates] = useState(false);
  const [saving, setSaving] = useState(false);
  const { lang, dir, t } = useI18n();
  const { myRole } = useUs();
  const go = useRef<HTMLButtonElement>(null);

  const todays = sessions.find((s) => s.day === today)?.sets ?? [];
  const last = sessions.find((s) => s.day < today);
  const best = sessions.reduce((m, s) => Math.max(m, topWeight(s.sets)), 0);
  const e1rm = !cardio ? estimate1RM(weight, reps) : 0;
  const plates = !cardio && weight >= 20 ? platesPerSide(weight) : null;

  const add = async () => {
    if (saving) return;
    setSaving(true);
    vibrate("confirm");
    try {
      if (editingId) {
        if (cardio) await updateSet(editingId, { minutes });
        else await updateSet(editingId, { reps, weightKg: weight });
        if (rpe) await setSetRpe(editingId, rpe);
        setEditingId(null);
        return;
      }
      if (cardio) await addSet(today, machine.id, { minutes });
      else {
        const created = await addSet(today, machine.id, { reps, weightKg: weight });
        if (rpe && created?.id) await setSetRpe(created.id, rpe);
        startRest();
        // A personal best only counts once there's a past to beat.
        if (best > 0 && weight > best) {
          setNewBest(weight);
          vibrate("done");
          burst(go.current, myRole, 18);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const RPE_KEYS = ["easy", "solid", "max"] as const;
  const onRpeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const idx = rpe ? RPE_KEYS.indexOf(rpe) : -1;
    let next = idx;
    if (e.key === "ArrowRight") next = idx < 0 ? 0 : (idx + (dir === "rtl" ? -1 : 1) + RPE_KEYS.length) % RPE_KEYS.length;
    else if (e.key === "ArrowLeft") next = idx < 0 ? RPE_KEYS.length - 1 : (idx + (dir === "rtl" ? 1 : -1) + RPE_KEYS.length) % RPE_KEYS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = RPE_KEYS.length - 1;
    else return;
    e.preventDefault();
    vibrate("tick");
    setRpe(RPE_KEYS[next]);
    e.currentTarget.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  };

  const beginEdit = (s: WorkoutSet) => {
    setEditingId(s.id);
    setNewBest(null);
    setRpe(rpeBySetId.get(s.id) ?? null);
    if (cardio) setMinutes(s.minutes ?? 0);
    else {
      setWeight(s.weightKg ?? 0);
      setReps(s.reps ?? 0);
    }
  };

  return (
    <div className="space-y-4">
      {newBest != null && (
        <p role="status" className="animate-rise btn-gold rounded-2xl px-4 py-3">
          {t("work.pr", { n: kg(newBest) })}
        </p>
      )}
      <div className="i-kit-row">
        <Kit emoji={machine.emoji} size={64} />
        {last ? (
        <p className="tabular text-[0.9375rem] text-ink-2">
          {t("work.lastTime", { date: formatDay(last.day, { weekday: "short", day: "numeric", month: "short" }) })}{" "}
          <span className="font-semibold text-ink">{summarize(last.sets, machine.kind, lang)}</span>
          {!cardio && best > 0 && <span className="text-ink-3"> · {t("work.best", { n: kg(best) })}</span>}
        </p>
        ) : (
        <p className="text-[0.9375rem] text-ink-2">{t("work.first")}</p>
        )}
      </div>

      {start.hint && !hintUsed && (
        <div className="flex items-center gap-3 rounded-2xl bg-accent-soft px-3 py-2.5">
          <p className="flex-1 text-[0.9375rem] font-semibold">{t(start.hint.key, start.hint.vars)}</p>
          {(start.hint.weightKg != null || start.hint.minutes != null) && (
            <button
              type="button"
              data-paper
              onClick={() => {
                if (start.hint!.weightKg != null) setWeight(start.hint!.weightKg);
                if (start.hint!.minutes != null) setMinutes(start.hint!.minutes);
                setHintUsed(true);
              }}
              className="press min-h-11 shrink-0 rounded-xl bg-accent px-4 text-sm font-bold text-accent-ink"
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
          <Stepper label={t("work.weight")} unit={t("unit.kg")} value={weight} step={2.5} min={0} max={500} onChange={setWeight} />
          {weight === 0 && <p className="-mt-2 text-center text-sm text-ink-3">{t("work.body")}</p>}
          <Stepper label={t("work.reps")} value={reps} step={1} min={1} max={500} onChange={setReps} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            {e1rm > 0 && <span className="rounded-xl bg-sunken px-3 py-1.5 font-semibold text-ink-2 tabular">{lang === "ar" ? `تقدير 1RM: ~${e1rm} كغم` : `Est. 1RM: ~${e1rm} kg`}</span>}
            <div className="flex flex-wrap items-center gap-1.5">
              {weight >= 40 && (
                <button
                  type="button"
                  data-paper
                  onClick={() => { vibrate("tick"); setWeight(Math.max(20, Math.round((weight * 0.5) / 2.5) * 2.5)); }}
                  className="press rounded-xl bg-sunken px-2.5 py-1.5 font-bold text-ink-2"
                >
                  {lang === "ar" ? "إحماء 50%" : "Warmup 50%"}
                </button>
              )}
              <button
                type="button"
                data-paper
                onClick={() => { vibrate("tick"); setWeight((w) => Math.min(500, Math.round((w + 2.5) * 10) / 10)); }}
                className="press rounded-xl bg-sunken px-2.5 py-1.5 font-bold text-ink-2 tabular"
              >
                +2.5
              </button>
              {plates && (
                <button type="button" data-paper aria-expanded={showPlates} aria-pressed={showPlates} onClick={() => setShowPlates((v) => !v)} className="press rounded-xl bg-sunken px-3 py-1.5 font-semibold text-accent">
                  {lang === "ar" ? "الأقراص لكل جهة" : "Plates / side"}
                </button>
              )}
            </div>
          </div>
          {showPlates && plates && (
            <div className="st-paper st-barbell-box" data-paper>
              <BarbellArt plates={plates.plates} size={200} />
              <p className="text-sm font-semibold text-ink-2 tabular">
                {plates.plates.length ? `${plates.plates.join(" + ")} kg` : (lang === "ar" ? "البار فقط (20 كغم)" : "Empty bar (20 kg)")}
                {!plates.exact && <span className="ms-2 text-ink-3">({plates.actual} kg)</span>}
              </p>
            </div>
          )}
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={lang === "ar" ? "الجهد" : "Effort"} onKeyDown={onRpeKeyDown}>
            {RPE_KEYS.map((k) => (
              <button key={k} type="button" data-paper aria-pressed={rpe === k} onClick={() => { vibrate("tick"); setRpe((x) => (x === k ? null : k)); }} className={`press min-h-10 rounded-xl text-sm font-bold ${rpe === k ? "bg-accent text-accent-ink" : "bg-sunken text-ink-2"}`}>{RPE_LABEL[k][lang]}</button>
            ))}
          </div>
        </>
      )}

      <Button ref={go} disabled={saving} onClick={() => void add()} className="w-full">
        <Icon name="plus" />{" "}
        {editingId
          ? t("work.saveFix")
          : cardio
            ? t("work.logMin", { n: kg(minutes) })
            : t("work.addSet", { n: todays.length + 1 })}
      </Button>
      {editingId && (
        <Button variant="ghost" className="w-full" onClick={() => setEditingId(null)}>
          {t("work.cancel")}
        </Button>
      )}

      <Rest />

      {todays.length > 0 && (
        <div>
          <p className="mb-1 text-sm font-semibold tracking-wide text-ink-2 uppercase">{t("hist.today")}</p>
          <ul className="i-sets divide-y divide-line">
            {todays.map((s, i) => {
              const lv = rpeBySetId.get(s.id);
              return (
                <li key={s.id} className="tabular flex min-h-12 items-center justify-between gap-2">
                  <button
                    type="button"
                    data-paper
                    onClick={() => beginEdit(s)}
                    aria-pressed={editingId === s.id}
                    className="flex min-h-12 flex-1 items-center gap-2 text-start"
                  >
                    <span className="text-ink-3">{i + 1}.</span>
                    <span>{cardio ? countWords(`${kg(s.minutes ?? 0)} ${t("unit.min")}`, lang) : `${weightLabel(s.weightKg, lang)} × ${s.reps}`}</span>
                    {lv && <span className="st-rpe-badge" data-rpe={lv}>{RPE_LABEL[lv][lang]}</span>}
                  </button>
                  <button
                    type="button"
                    data-paper
                    onClick={() => {
                      if (editingId === s.id) setEditingId(null);
                      vibrate("off");
                      void deleteSet(s.id).then(() => offerUndo(displayName(machine.name, lang), () => restoreSet(s.id)));
                    }}
                    aria-label={t("work.deleteSet", { n: i + 1 })}
                    className="grid size-11 place-items-center rounded-full text-ink-3"
                  >
                    <Icon name="trash" className="size-5" />
                  </button>
                </li>
              );
            })}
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
  const vals = sessions.map((s) => (cardio ? s.sets.reduce((t, x) => t + (x.minutes ?? 0), 0) : topWeight(s.sets)));
  if (vals.length < 2 || vals.every((v) => v === 0)) return null;
  return <ProgressChart vals={vals} cardio={cardio} />;
}

function ProgressChart({ vals, cardio }: { vals: number[]; cardio: boolean }) {
  const { t } = useI18n();
  const W = 300;
  const H = 56;
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const span = Math.max(1, vals.length - 1);
  const x = (i: number) => 8 + (i / span) * (W - 64);
  const y = (v: number) => 8 + (hi === lo ? (H - 16) / 2 : ((hi - v) / (hi - lo)) * (H - 16));
  const last = vals.length - 1;
  return (
    <div>
      <p className="mb-1 text-sm font-semibold tracking-wide text-ink-2 uppercase">
        {cardio ? t("work.minPer") : t("work.topPer")}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ direction: "ltr" }} role="img" aria-label={t("work.sparkAria", { n: vals.length, v: kg(vals[last]) })}>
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
          {kg(vals[last])} {t(cardio ? "unit.min" : "unit.kg")}
        </text>
      </svg>
    </div>
  );
}

/** The same plus and minus as the rest of the log. */
function Stepper({ label, unit, value, step: by, min, max, onChange }: { label: string; unit?: string; value: number; step: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="u">
      <Num
        icon={unit ? "scale" : "repeat"}
        title={label}
        value={kg(value)}
        unit={unit}
        tone="u-blue"
        wide
        slide={{ at: value, by, min, max, long: by === 2.5 ? 4 : by === 5 ? 6 : 5, show: kg, put: (v) => onChange(Math.round(v * 100) / 100) }}
        onMinus={value > min ? () => onChange(step(value, by, -1, min, max)) : null}
        onPlus={value < max ? () => onChange(step(value, by, 1, min, max)) : null}
      />
    </div>
  );
}
