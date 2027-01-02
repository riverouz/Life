"use client";

import { useState } from "react";
import { openLog } from "@/lib/log";
import type { Machine, WorkoutSet } from "@/lib/db";
import { daysBetween, formatDay, weekday } from "@/lib/dates";
import { deleteSet, repeatSession, updateSettings } from "@/lib/actions";
import { useEntries, useMachines, usePrefs, useSets, useSettings, useToday } from "@/lib/hooks";
import { deleteRoutine, parseRoutines, restoreRoutine, ROUTINE_KIND, saveRoutine } from "@/lib/routines";
import { offerUndo } from "@/lib/undo";
import { isRecordToday, kg, lastSessionBefore, sessionsFor, summarize, topWeight, volumeKg, weekGym, workoutDays } from "@/lib/workouts";
import { GymDays } from "../GymDays";
import { Icon } from "../Icon";
import { countWords, displayName } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, PageHeader, Skeleton } from "../ui";
import { PhaseCard } from "./PhaseCard";
import { MachineSheet, MachineSuggestions, type MachineSheetState } from "./MachineSheet";
import { Kit } from "./Kit";
import { Rest } from "./Rest";
import { SetSheet } from "./SetSheet";

const DAY_LETTERS = { en: ["S", "S", "M", "T", "W", "T", "F"], ar: ["س", "ح", "ن", "ث", "ر", "خ", "ج"] }; // Sat-first

/** The gym. In the log it takes today's sets; on Plan it holds the week, the machines and past sessions, and enters nothing. */
export function WorkoutScreen({ embedded = false, logging = false }: { embedded?: boolean; logging?: boolean } = {}) {
  const { lang, t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const prefs = usePrefs();
  const machines = useMachines();
  const sets = useSets();
  const routineRows = useEntries(ROUTINE_KIND);
  const [openId, setOpenId] = useState<string | null>(null);
  const [activeRoutine, setActiveRoutine] = useState<string | null>(null);
  const [routineName, setRoutineName] = useState("");
  const [machineSheet, setMachineSheet] = useState<MachineSheetState>(null);
  // First-time setup stays open while you tap every machine you own.
  const [settingUp, setSettingUp] = useState(false);
  const [repeating, setRepeating] = useState(false);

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
  const routines = parseRoutines(routineRows ?? []);
  const selectedRoutine = routines.find((r) => r.id === activeRoutine) ?? null;
  const shown = selectedRoutine ? active.filter((m) => selectedRoutine.machineIds.includes(m.id)) : active;
  const byId = new Map(machines.map((m) => [m.id, m]));
  const days = workoutDays(sets);
  const goal = settings && settings.workoutGoalDays >= 1 && settings.workoutGoalDays <= 7 ? settings.workoutGoalDays : 3;
  const plan = weekGym(today, days, settings?.gymDays ?? "", goal);
  const todaySets = sets.filter((s) => s.day === today);
  const weekSetIds = new Set(plan.days);
  const weekVolume = Math.round(volumeKg(sets.filter((s) => weekSetIds.has(s.day))));
  const previous = lastSessionBefore(sets, today);
  const liveIds = new Set(active.map((m) => m.id));
  const previousSets = previous?.sets.filter((s) => liveIds.has(s.machineId)) ?? [];
  const todayMachines = [...new Set(todaySets.map((s) => s.machineId))];
  const recentDays = [...days].filter((d) => d < today).sort().reverse().slice(0, 6);
  const open = openId ? (byId.get(openId) ?? null) : null;

  return (
    <div className={embedded ? "space-y-4" : "stage space-y-4"}>
      {!open && <Rest top />}
      {!embedded && <PageHeader
        title={t("work.title")}
        figure={plan.done}
        figureTail={`/${plan.goal}`}
        unit={t("scene.gym")}
        scene="workout"
        mood="focus"
        progress={plan.goal ? plan.done / plan.goal : 0}
        chapterNo={3}
      />}

      {!logging && settings && <PhaseCard left={daysBetween(today, settings.weddingDate)} ramadan={prefs.ramadan} />}
      {!logging && (
        <Button data-paper onClick={() => openLog("workout")} className="w-full min-h-12">
          {lang === "ar" ? "🏋️ سجّل تمرين اليوم" : "🏋️ Log today's workout"}
        </Button>
      )}

      {!logging && <Card>
        <CardTitle
          icon="🔥"
          tone="move"
          right={weekVolume > 0 ? <span className="st-sets-pill u-num" dir="ltr">{weekVolume.toLocaleString("en-US")} {t("unit.kg")}</span> : undefined}
        >
          {t("work.week")}
        </CardTitle>
        <p className="text-[0.9375rem] text-ink-2">
          {plan.done === 0 ? t("work.zero") : plan.done >= plan.goal ? t("work.met") : t("work.left", { n: plan.goal - plan.done })}
        </p>
        <progress className="st-work-prog" value={Math.min(plan.done, plan.goal)} max={Math.max(1, plan.goal)} aria-label={t("work.week")} />
        <div className="mt-4 flex items-center justify-between gap-1">
          {plan.days.map((d, i) => {
            const did = days.has(d);
            const off = plan.plan != null && !plan.plan.has(weekday(d));
            return (
              <div key={d} className={`flex min-w-0 flex-1 flex-col items-center gap-1 ${off ? "opacity-40" : ""}`}>
                <span
                  className={`grid aspect-square w-full max-w-10 place-items-center rounded-full text-sm font-bold ${
                    did ? "gym-dot-done" : d === today ? "ring-2 ring-accent text-ink" : "bg-sunken text-ink-3"
                  }`}
                  aria-label={`${formatDay(d, { weekday: "long" })}: ${did ? t("work.did") : t("work.didnt")}`}
                >
                  {did ? <Icon name="check" className="size-5" /> : DAY_LETTERS[lang][i]}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-4 mb-2 text-sm font-semibold text-ink-2">{t("gym.pick")}</p>
        <GymDays
          value={settings?.gymDays ?? ""}
          onChange={(gymDays) => updateSettings({ gymDays, ...(gymDays ? { workoutGoalDays: gymDays.length } : {}) })}
        />
        {!settings?.gymDays && (
        <div className="mt-4 flex items-center gap-2">
          <span className="text-sm text-ink-2">{t("work.aim")}</span>
          <button
            type="button"
            data-paper
            disabled={goal <= 1}
            aria-label={t("work.fewer")}
            onClick={() => updateSettings({ workoutGoalDays: Math.max(1, goal - 1) })}
            className="press grid size-11 place-items-center rounded-xl bg-sunken text-lg font-bold disabled:opacity-40"
          >
            −
          </button>
          <span className="tabular min-w-6 text-center text-lg font-bold">{goal}</span>
          <button
            type="button"
            data-paper
            disabled={goal >= 7}
            aria-label={t("work.more")}
            onClick={() => updateSettings({ workoutGoalDays: Math.min(7, goal + 1) })}
            className="press grid size-11 place-items-center rounded-xl bg-sunken text-lg font-bold disabled:opacity-40"
          >
            +
          </button>
        </div>
        )}
      </Card>}

      {logging && todaySets.length === 0 && previous && previousSets.length > 0 && (
        <Card>
          <CardTitle icon="🔁" tone="move">{t("work.same")}</CardTitle>
          <p className="mb-3 text-[0.9375rem] text-ink-2">
            {formatDay(previous.day, { weekday: "long", day: "numeric", month: "short" })}
            {[...new Set(previousSets.map((s) => s.machineId))].map((id) => {
              const m = byId.get(id);
              return m ? ` · ${displayName(m.name, lang)}` : "";
            })}
          </p>
          <Button
            data-paper
            disabled={repeating}
            onClick={() => {
              if (repeating) return;
              setRepeating(true);
              void repeatSession(today, previousSets, liveIds)
                .then((ids) => {
                  if (!ids.length) return;
                  offerUndo(t("work.again"), async () => {
                    for (const id of ids) await deleteSet(id);
                  });
                })
                .finally(() => setRepeating(false));
            }}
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
                  <Kit emoji={m.emoji} size={36} />
                  <span className="min-w-0 flex-1 font-semibold"><bdi>{displayName(m.name, lang)}</bdi></span>
                  <span className="tabular text-end text-sm font-semibold">{summarize(todaySets.filter((s) => s.machineId === id), m.kind, lang)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {active.length > 0 && (
        <Card>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button type="button" data-paper aria-pressed={!activeRoutine} onClick={() => setActiveRoutine(null)} className={`press rounded-full px-3 py-1.5 text-sm font-bold ${!activeRoutine ? "bg-accent text-accent-ink" : "bg-sunken text-ink-2"}`}>{lang === "ar" ? "الكل" : "All"}</button>
            {routines.map((r) => (
              <span key={r.id} className="inline-flex items-center gap-1 rounded-full bg-sunken">
                <button type="button" data-paper aria-pressed={activeRoutine === r.id} onClick={() => setActiveRoutine(r.id)} className={`press rounded-full px-3 py-1.5 text-sm font-bold ${activeRoutine === r.id ? "bg-accent text-accent-ink" : "text-ink-2"}`}>{r.name}</button>
                {!logging && <button type="button" data-paper aria-label={lang === "ar" ? "حذف الروتين" : "Delete routine"} onClick={() => {
                  const wasActive = activeRoutine === r.id;
                  if (wasActive) setActiveRoutine(null);
                  void deleteRoutine(r.id).then(() => {
                    offerUndo(r.name, async () => {
                      await restoreRoutine(r.id);
                      if (wasActive) setActiveRoutine(r.id);
                    });
                  });
                }} className="pe-2 text-xs text-ink-3">×</button>}
              </span>
            ))}
          </div>
          {!logging && (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const ids = todayMachines.length ? todayMachines : active.map((m) => m.id); if (routineName.trim() && ids.length) { void saveRoutine(routineName, ids); setRoutineName(""); } }}>
              <input
                value={routineName}
                maxLength={32}
                dir="auto"
                placeholder={lang === "ar" ? "حفظ كروتين (مثلاً: صدر)" : "Save routine (e.g. Push)"}
                onChange={(e) => setRoutineName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && routineName.length > 0) {
                    e.preventDefault();
                    e.stopPropagation();
                    setRoutineName("");
                  }
                }}
                className="min-h-10 flex-1 rounded-xl bg-sunken px-3 text-sm"
              />
              <Button variant="soft" type="submit" disabled={!routineName.trim()}>{lang === "ar" ? "حفظ" : "Save"}</Button>
            </form>
          )}
        </Card>
      )}

      <Card>
        <CardTitle icon="🏠" tone="move">{t("work.gym")}</CardTitle>
        {active.length === 0 || settingUp ? (
          <div>
            <p className="mb-3 text-ink-2">
              {active.length === 0 ? t("work.which") : t("work.moreMachines", { n: active.length })}
            </p>
            <MachineSuggestions existing={machines} onAdded={() => setSettingUp(true)} />
            <div className="mt-3 flex items-center justify-between">
              <button type="button" onClick={() => setMachineSheet({ mode: "add" })} className="min-h-11 font-semibold text-accent">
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
          <ul className="i-kit">
            {shown.map((m) => (
              <MachineTile key={m.id} machine={m} sets={sets} today={today} onOpen={() => (logging ? setOpenId(m.id) : setMachineSheet({ mode: "edit", machine: m }))} />
            ))}
            <li>
              <button
                type="button"
                data-paper
                onClick={() => setMachineSheet({ mode: "add" })}
                className="i-new"
              >
                <Icon name="plus" /> {t("work.add")}
              </button>
            </li>
          </ul>
        )}
      </Card>

      {!logging && recentDays.length > 0 && (
        <Card>
          <CardTitle icon="🗓️" tone="move">{t("work.recent")}</CardTitle>
          <ul className="session-list">
            {recentDays.map((d) => {
              const daySets = sets.filter((s) => s.day === d);
              const ids = [...new Set(daySets.map((s) => s.machineId))];
              const minutes = daySets.reduce((n, s) => n + (s.minutes ?? 0), 0);
              const lifted = daySets.reduce((n, s) => n + (s.weightKg ?? 0) * (s.reps ?? 0), 0);
              return (
                <li key={d} className="session">
                  <span className="session-date" aria-hidden>
                    <span className="figure tabular text-[1.125rem] leading-none">{formatDay(d, { day: "numeric" })}</span>
                    <span className="text-[0.6562rem] font-semibold uppercase">{formatDay(d, { month: "short" })}</span>
                  </span>
                  <details className="min-w-0 flex-1">
                    <summary className="flex cursor-pointer list-none items-center gap-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.9375rem] font-semibold text-ink">{formatDay(d, { weekday: "long" })}</span>
                        <span className="block truncate text-[0.75rem] text-ink-3 tabular">
                          {[minutes ? countWords(`${minutes} ${t("unit.min")}`, lang) : null, lifted ? `${Math.round(lifted).toLocaleString(lang === "ar" ? "ar-IQ-u-nu-latn" : "en")} ${t("unit.kg")}` : null, !minutes && !lifted ? t("work.sets", { n: daySets.length }) : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <span className="session-kit" aria-hidden>
                        {ids.slice(0, 3).map((id) => (
                          <span key={id}><Kit emoji={byId.get(id)?.emoji ?? ""} size={22} /></span>
                        ))}
                      </span>
                    </summary>
                    <div className="mt-2 space-y-0.5">
                      {ids.map((id) => {
                        const m = byId.get(id);
                        return m ? (
                          <p key={id} className="tabular text-[0.8125rem] text-ink-2">
                            <bdi>{displayName(m.name, lang)}</bdi>: {summarize(daySets.filter((s) => s.machineId === id), m.kind, lang)}
                          </p>
                        ) : null;
                      })}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </Card>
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
    <p className="tabular mb-2 text-[0.9375rem] text-ink-2">
      <span className="font-semibold text-ink">{t("work.volume", { n: now.toLocaleString("en") })}</span>
      {delta != null && delta !== 0 && (
        <span> · {t(delta > 0 ? "work.volumeUp" : "work.volumeDown", { n: Math.abs(delta).toLocaleString("en") })}</span>
      )}
      {delta === 0 && <span> · {t("work.volumeSame")}</span>}
    </p>
  );
}

function MachineTile({ machine, sets, today, onOpen }: { machine: Machine; sets: ReturnType<typeof useSets> & object; today: string; onOpen: () => void }) {
  const sessions = sessionsFor(sets, machine.id);
  const todays = sessions.find((s) => s.day === today);
  const last = sessions.find((s) => s.day < today);
  const { lang, t } = useI18n();
  const best = machine.kind === "strength" ? sessions.reduce((m, s) => Math.max(m, topWeight(s.sets)), 0) : 0;
  const record = machine.kind === "strength" && isRecordToday(sessions, today);
  return (
    <li>
      <button type="button" data-paper onClick={onOpen} data-done={todays ? "" : undefined}>
        <Kit emoji={machine.emoji} />
        {record ? <span className="i-best" role="img" aria-label={t("gym.pr")}><Icon name="trophy" className="size-5" /></span> : todays && <span className="i-tick" aria-hidden><Icon name="check" className="size-5" /></span>}
        <b><bdi>{displayName(machine.name, lang)}</bdi></b>
        <small className="tabular">
          {todays
            ? machine.kind === "cardio"
              ? t("work.todaySets", { n: todays.sets.length })
              : t(todays.sets.length === 1 ? "work.todaySet" : "work.todaySetsN", { n: todays.sets.length })
            : last
              ? `${formatDay(last.day, { weekday: "short" })} · ${summarize(last.sets, machine.kind, lang)}${best > 0 ? ` · ${t("work.best", { n: kg(best) })}` : ""}`
              : best > 0
                ? t("work.best", { n: kg(best) })
                : t("work.notYet")}
        </small>
      </button>
    </li>
  );
}
