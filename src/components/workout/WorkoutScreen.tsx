"use client";

import { useState } from "react";
import type { Machine, WorkoutSet } from "@/lib/db";
import { formatDay, weekday } from "@/lib/dates";
import { addSet, deleteSet, repeatSession, updateSettings } from "@/lib/actions";
import { useMachines, useSets, useSettings, useToday } from "@/lib/hooks";
import { offerUndo } from "@/lib/undo";
import { mmss, startRest, stopRest, useRest } from "@/lib/restTimer";
import { isRecordToday, kg, lastSessionBefore, prefill, sessionsFor, summarize, topWeight, volumeKg, weekGym, workoutDays, type Prefill } from "@/lib/workouts";
import { GymDays } from "../GymDays";
import { Icon } from "../Icon";
import { displayName } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, PageHeader, Skeleton } from "../ui";
import { MachineSheet, MachineSuggestions, type MachineSheetState } from "./MachineSheet";
import { RestRing } from "./RestRing";
import { SetSheet } from "./SetSheet";

const DAY_LETTERS = ["S", "S", "M", "T", "W", "T", "F"]; // Sat-first

export function WorkoutScreen() {
  const { lang, t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const machines = useMachines();
  const sets = useSets();
  const rest = useRest();
  const [openId, setOpenId] = useState<string | null>(null);
  const [machineSheet, setMachineSheet] = useState<MachineSheetState>(null);
  // First-time setup stays open while you tap every machine you own.
  const [settingUp, setSettingUp] = useState(false);

  if (!today || !machines || !sets) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-28" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const active = machines.filter((m) => !m.archived);
  const byId = new Map(machines.map((m) => [m.id, m]));
  const days = workoutDays(sets);
  const goal = settings && settings.workoutGoalDays >= 1 && settings.workoutGoalDays <= 7 ? settings.workoutGoalDays : 3;
  const plan = weekGym(today, days, settings?.gymDays ?? "", goal);
  const todaySets = sets.filter((s) => s.day === today);
  const previous = lastSessionBefore(sets, today);
  const liveIds = new Set(active.map((m) => m.id));
  const previousSets = previous?.sets.filter((s) => liveIds.has(s.machineId)) ?? [];
  const todayMachines = [...new Set(todaySets.map((s) => s.machineId))];
  const recentDays = [...days].filter((d) => d < today).sort().reverse().slice(0, 6);
  const open = openId ? (byId.get(openId) ?? null) : null;

  return (
    <div className="stage space-y-4">
      <PageHeader
        title={t("work.title")}
        sub={t("work.sub")}
        right={
          <p className="figure text-end text-4xl leading-none font-bold">
            {plan.done}
            <span className="text-lg font-semibold opacity-80">/{plan.goal}</span>
          </p>
        }
      />

      <Card>
        <CardTitle>{t("work.week")}</CardTitle>
        <p className="text-[15px] text-ink-2">
          {plan.done === 0 ? t("work.zero") : plan.done >= plan.goal ? t("work.met") : t("work.left", { n: plan.goal - plan.done })}
        </p>
        <div className="mt-4 flex items-center justify-between gap-1">
          {plan.days.map((d, i) => {
            const did = days.has(d);
            const off = plan.plan != null && !plan.plan.has(weekday(d));
            return (
              <div key={d} className={`flex flex-col items-center gap-1 ${off ? "opacity-40" : ""}`}>
                <span
                  className={`grid size-10 place-items-center rounded-full text-sm font-bold ${
                    did ? "bg-accent text-accent-ink" : d === today ? "ring-2 ring-accent text-ink" : "bg-sunken text-ink-3"
                  }`}
                  aria-label={`${formatDay(d, { weekday: "long" })}: ${did ? t("work.did") : t("work.didnt")}`}
                >
                  {did ? <Icon name="check" className="size-5" /> : DAY_LETTERS[i]}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-ink-3">{t("work.any")}</p>
        <p className="mt-4 mb-2 text-sm font-semibold text-ink-2">{t("gym.pick")}</p>
        <GymDays
          value={settings?.gymDays ?? ""}
          onChange={(gymDays) => updateSettings({ gymDays, ...(gymDays ? { workoutGoalDays: gymDays.length } : {}) })}
        />
        <p className="mt-2 text-sm text-ink-3">{t("gym.pickHint")}</p>
        {!settings?.gymDays && (
        <div className="mt-4 flex items-center gap-2">
          <span className="text-sm text-ink-2">{t("work.aim")}</span>
          <button
            aria-label={t("work.fewer")}
            onClick={() => updateSettings({ workoutGoalDays: Math.max(1, goal - 1) })}
            className="press grid size-11 place-items-center rounded-xl bg-sunken text-lg font-bold"
          >
            −
          </button>
          <span className="tabular min-w-6 text-center text-lg font-bold">{goal}</span>
          <button
            aria-label={t("work.more")}
            onClick={() => updateSettings({ workoutGoalDays: Math.min(7, goal + 1) })}
            className="press grid size-11 place-items-center rounded-xl bg-sunken text-lg font-bold"
          >
            +
          </button>
        </div>
        )}
      </Card>

      {todaySets.length === 0 && previous && previousSets.length > 0 && (
        <Card>
          <CardTitle>{t("work.same")}</CardTitle>
          <p className="mb-3 text-[15px] text-ink-2">
            {formatDay(previous.day, { weekday: "long", day: "numeric", month: "short" })}
            {[...new Set(previousSets.map((s) => s.machineId))].map((id) => {
              const m = byId.get(id);
              return m ? ` · ${m.emoji} ${displayName(m.name, lang)}` : "";
            })}
          </p>
          <Button
            onClick={() =>
              void (async () => {
                const ids = await repeatSession(today, previousSets, liveIds);
                if (ids.length) offerUndo(t("undo.workout"), async () => { for (const id of ids) await deleteSet(id); });
              })()
            }
            className="w-full"
          >
            {t("work.again")}
          </Button>
        </Card>
      )}

      {todayMachines.length > 0 && (
        <Card>
          <CardTitle right={<span className="tabular text-sm font-semibold text-ink-2">{todaySets.length === 1 ? t("work.set", { n: todaySets.length }) : t("work.sets", { n: todaySets.length })}</span>}>
            {t("work.today")}
          </CardTitle>
          <VolumeLine todaySets={todaySets} previousSets={previousSets} />
          <ul className="space-y-2">
            {todayMachines.map((id) => {
              const m = byId.get(id);
              if (!m) return null;
              return (
                <li key={id} className="todo-row flex min-h-14 items-center gap-3 rounded-2xl px-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sunken text-xl" aria-hidden>
                    {m.emoji}
                  </span>
                  <span className="min-w-0 flex-1 font-semibold">{displayName(m.name, lang)}</span>
                  <span className="tabular text-end text-sm font-semibold">{summarize(todaySets.filter((s) => s.machineId === id), m.kind)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card>
        <CardTitle>{t("work.gym")}</CardTitle>
        {active.length === 0 || settingUp ? (
          <div>
            <p className="mb-3 text-ink-2">
              {active.length === 0 ? t("work.which") : t("work.moreMachines", { n: active.length })}
            </p>
            <MachineSuggestions existing={machines} onAdded={() => setSettingUp(true)} />
            <div className="mt-3 flex items-center justify-between">
              <button onClick={() => setMachineSheet({ mode: "add" })} className="min-h-11 font-semibold text-accent">
                {t("work.else")}
              </button>
              {active.length > 0 && (
                <Button onClick={() => setSettingUp(false)} className="min-h-11">
                  {t("work.done")}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-2">
            {active.map((m) => (
              <MachineTile key={m.id} machine={m} sets={sets} today={today} onOpen={() => setOpenId(m.id)} />
            ))}
            <li>
              <button
                onClick={() => setMachineSheet({ mode: "add" })}
                className="flex min-h-32 w-full flex-col items-center justify-center gap-1 rounded-3xl border-2 border-dashed border-line font-semibold text-ink-2 press"
              >
                <Icon name="plus" /> {t("work.add")}
              </button>
            </li>
          </ul>
        )}
      </Card>

      {recentDays.length > 0 && (
        <Card>
          <CardTitle>{t("work.recent")}</CardTitle>
          <ul className="space-y-2">
            {recentDays.map((d) => {
              const daySets = sets.filter((s) => s.day === d);
              const ids = [...new Set(daySets.map((s) => s.machineId))];
              return (
                <li key={d} className="todo-row rounded-2xl px-3 py-2.5">
                  <p className="font-semibold">{formatDay(d, { weekday: "long", day: "numeric", month: "short" })}</p>
                  {ids.map((id) => {
                    const m = byId.get(id);
                    return m ? (
                      <p key={id} className="tabular text-[15px] text-ink-2">
                        {m.emoji} {displayName(m.name, lang)}: {summarize(daySets.filter((s) => s.machineId === id), m.kind)}
                      </p>
                    ) : null;
                  })}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {rest != null && !open && (
        <div className="above-dock fixed inset-x-0 z-20 mx-auto flex w-fit items-center gap-3 rounded-full bg-ink py-2 pe-2 ps-4 text-bg" role="timer">
          <RestRing progress={rest.progress} />
          <span className="tabular font-bold">{rest.left === 0 ? t("work.go") : t("work.rest", { time: mmss(rest.left) })}</span>
          <button onClick={stopRest} className="press min-h-10 rounded-full bg-bg/15 px-3 text-sm font-semibold">
            {t("work.skip")}
          </button>
        </div>
      )}

      <SetSheet
        machine={open}
        sets={sets}
        today={today}
        onClose={() => setOpenId(null)}
        onEdit={(m: Machine) => {
          setOpenId(null);
          setMachineSheet({ mode: "edit", machine: m });
        }}
      />
      <MachineSheet state={machineSheet} onClose={() => setMachineSheet(null)} existing={machines} />
    </div>
  );
}

function VolumeLine({ todaySets, previousSets }: { todaySets: WorkoutSet[]; previousSets: WorkoutSet[] }) {
  const { t } = useI18n();
  const now = Math.round(volumeKg(todaySets));
  if (now <= 0) return null;
  const prev = Math.round(volumeKg(previousSets));
  const delta = prev > 0 ? now - prev : null;
  return (
    <p className="tabular mb-2 text-[15px] text-ink-2">
      <span className="font-semibold text-ink">{t("work.volume", { n: now.toLocaleString("en") })}</span>
      {delta != null && delta !== 0 && (
        <span> · {t(delta > 0 ? "work.volumeUp" : "work.volumeDown", { n: Math.abs(delta).toLocaleString("en") })}</span>
      )}
      {delta === 0 && <span> · {t("work.volumeSame")}</span>}
    </p>
  );
}

function hintLine(t: (key: "work.hintKg" | "work.hintReps" | "work.hintMin", vars?: Record<string, string | number>) => string, hint: Prefill["hint"]) {
  if (!hint) return "";
  if (hint.kind === "weight") return t("work.hintKg", { n: kg(hint.weightKg ?? 0) });
  if (hint.kind === "minutes") return t("work.hintMin", { last: kg(hint.last ?? 0), n: kg(hint.minutes ?? 0) });
  return t("work.hintReps");
}

function MachineTile({ machine, sets, today, onOpen }: { machine: Machine; sets: ReturnType<typeof useSets> & object; today: string; onOpen: () => void }) {
  const sessions = sessionsFor(sets, machine.id);
  const todays = sessions.find((s) => s.day === today);
  const last = sessions.find((s) => s.day < today);
  const { lang, t } = useI18n();
  const best = machine.kind === "strength" ? sessions.reduce((m, s) => Math.max(m, topWeight(s.sets)), 0) : 0;
  const record = machine.kind === "strength" && isRecordToday(sessions, today);
  const canQuick = Boolean(last || todays);
  const start = prefill(sessions, machine.kind, today);
  const log = async (over?: { weightKg?: number; minutes?: number }) => {
    const made =
      machine.kind === "cardio"
        ? await addSet(today, machine.id, { minutes: over?.minutes ?? start.minutes })
        : await addSet(today, machine.id, { reps: start.reps, weightKg: over?.weightKg ?? start.weightKg });
    if (machine.kind !== "cardio") startRest();
    offerUndo(t("undo.set"), async () => {
      await deleteSet(made.id);
    });
  };
  const line = todays
    ? machine.kind === "cardio"
      ? t("work.todaySets", { n: todays.sets.length })
      : t(todays.sets.length === 1 ? "work.todaySet" : "work.todaySetsN", { n: todays.sets.length })
    : last
      ? `${formatDay(last.day, { weekday: "short" })} · ${summarize(last.sets, machine.kind)}${best > 0 ? ` · ${t("work.best", { n: kg(best) })}` : ""}`
      : best > 0
        ? t("work.best", { n: kg(best) })
        : t("work.notYet");
  return (
    <li className="relative">
      <button
        onClick={() => {
          if (canQuick) void log();
          else onOpen();
        }}
        className={`lift flex min-h-32 w-full flex-col items-start justify-between gap-1 rounded-3xl border p-4 text-start press ${
          canQuick && start.hint && (start.hint.weightKg != null || start.hint.minutes != null) ? "pb-16" : ""
        } ${todays ? "border-transparent bg-accent-soft" : "border-line bg-card"}`}
      >
        <span className="flex w-full items-start justify-between gap-2 pe-12">
          <span className="text-4xl" aria-hidden>
            {machine.emoji}
          </span>
          {record && <span className="rounded-full bg-accent px-2 py-1 text-xs font-bold text-accent-ink">{t("gym.pr")}</span>}
        </span>
        <span className="leading-tight font-semibold">{displayName(machine.name, lang)}</span>
        <span className="tabular text-xs text-ink-2">{line}</span>
      </button>
      {canQuick && start.hint && (start.hint.weightKg != null || start.hint.minutes != null) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void log({ weightKg: start.hint?.weightKg, minutes: start.hint?.minutes });
          }}
          className="press absolute inset-x-3 bottom-2 line-clamp-2 min-h-11 rounded-xl bg-accent px-3 py-1.5 text-start text-xs font-semibold text-accent-ink"
        >
          {hintLine(t, start.hint)}
        </button>
      )}
      {canQuick && (
        <button
          type="button"
          aria-label={t("work.change")}
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          className="press absolute top-2 end-2 grid size-11 place-items-center rounded-xl bg-sunken text-lg text-ink"
        >
          ✎
        </button>
      )}
    </li>
  );
}
