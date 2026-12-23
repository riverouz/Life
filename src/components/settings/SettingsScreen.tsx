"use client";

import { useState } from "react";
import { addHabit, HABIT_SUGGESTIONS, moveHabit, SUPP_SUGGESTIONS, updateHabit, updateSettings } from "@/lib/actions";
import type { Habit, HabitKind } from "@/lib/db";
import { vibrate } from "@/lib/haptics";
import { useHabits, usePrefs, useSettings, useToday, useWeights } from "@/lib/hooks";
import { updatePrefs } from "@/lib/entries";
import type { Prefs } from "@/lib/prefs";
import { suggestedLitres, unitsFor } from "@/lib/waterGoal";
import { formatSchedule, scheduleOf } from "@/lib/schedule";
import { DEFAULT_TZ } from "@/lib/dates";
import { displayName } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Card, CardTitle, Skeleton } from "../ui";
import { AccountSection } from "./AccountSection";
import { BackupSection } from "./BackupSection";
import { WatchSection } from "./WatchSection";
import { HabitSheet, type HabitSheetState } from "./HabitSheet";
import { Alerts } from "./Alerts";
import { You } from "./You";
import { Row, Segmented, Stepper, NumberField, Toggle } from "./fields";
import { PageTop, Tabs } from "../us/me/Page";
import { useSegment } from "../Segments";

const SET_TABS = ["you", "alerts", "data"] as const;

export function SettingsScreen() {
  const { lang, t } = useI18n();
  const settings = useSettings();
  const lists = useHabits({ includeArchived: true });
  const [tab, setTab] = useSegment("settings", "you", SET_TABS);

  if (!settings || !lists) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const all = [...lists.habits, ...lists.supplements];

  return (
    <div className="stage space-y-4 p-page">
      <PageTop title={t("set.title")} />
      <Tabs value={tab} onChange={setTab} items={SET_TABS.map((id) => ({ id, label: t(`setTab.${id}`) }))} />
      <div key={tab} className="stage space-y-4">
        {tab === "you" && (
          <You />
        )}
        {tab === "alerts" && <Alerts />}
        {tab === "data" && (
          <>
          <WatchSection tz={settings.timezone || DEFAULT_TZ} />

          <BackupSection />

          <AccountSection />

          <ArchivedHabits items={all.filter((h) => h.archived)} />
          </>
        )}
      </div>

      <a href="/licences.txt" className="mt-6 block py-3 text-center text-sm text-ink-3 underline">{lang === "ar" ? "تراخيص المكتبات المستخدمة" : "Licences of the libraries used"}</a>
    </div>
  );
}

/** Which habits and supplements you track, water, gym days, stands and time away. Lives on Plan. */
export function DaySetup() {
  const { t } = useI18n();
  const settings = useSettings();
  const today = useToday();
  const lists = useHabits({ includeArchived: true });
  const [sheet, setSheet] = useState<HabitSheetState>(null);
  const latestKg = useWeights()?.at(-1)?.weightKg;
  if (!settings || !lists) return <Skeleton className="h-64" />;
  const all = [...lists.habits, ...lists.supplements];
  return (
    <>
          <MyDayCard />
          <Card>
            <CardTitle>{t("set.habits")}</CardTitle>
            <HabitList items={lists.habits} onEdit={(h) => setSheet({ mode: "edit", habit: h })} />
            <QuickAdd items={HABIT_SUGGESTIONS} existing={all} />
            <AddButton label={t("set.addHabit")} onClick={() => setSheet({ mode: "add", kind: "habit" })} />
          </Card>
          <Card>
            <CardTitle
              right={
                <Toggle
                  label={t("set.showSupp")}
                  checked={settings.supplementsEnabled}
                  onChange={(v) => updateSettings({ supplementsEnabled: v })}
                />
              }
            >
              {t("set.supp")}
            </CardTitle>
            {settings.supplementsEnabled ? (
              <>
                <HabitList items={lists.supplements} onEdit={(h) => setSheet({ mode: "edit", habit: h })} />
                <QuickAdd items={SUPP_SUGGESTIONS} existing={all} />
                <AddButton label={t("set.addSupp")} onClick={() => setSheet({ mode: "add", kind: "supplement" })} />
              </>
            ) : (
              <p className="text-ink-2">{t("set.suppOff")}</p>
            )}
          </Card>
          <Card>
            <CardTitle>{t("set.shows")}</CardTitle>
            {(
              [
                { emoji: "😊", label: t("set.mood"), on: settings.showMood, set: (v: boolean) => updateSettings({ showMood: v }) },
                { emoji: "😴", label: t("set.sleep"), on: settings.showSleep, set: (v: boolean) => updateSettings({ showSleep: v }) },
                { emoji: "🥗", label: t("set.meals"), on: settings.showMeals, set: (v: boolean) => updateSettings({ showMeals: v }) },
                { emoji: "📓", label: t("set.note"), on: settings.showNotes, set: (v: boolean) => updateSettings({ showNotes: v }) },
                { emoji: "🧍", label: t("set.stood"), on: settings.showStands !== false, set: (v: boolean) => updateSettings({ showStands: v }) },
              ] as const
            ).map((item) => (
              <Row key={item.label} label={`${item.emoji}  ${item.label}`}>
                <Toggle label={item.label} checked={item.on} onChange={item.set} />
              </Row>
            ))}
            {settings.showStands !== false && (
              <Row label={t("set.enough")}>
                <Stepper value={settings.standGoal || 8} min={1} max={30} onChange={(v) => updateSettings({ standGoal: v })} />
              </Row>
            )}
          </Card>
          <Card>
            <CardTitle>{t("set.water")}</CardTitle>
            <Row label={t("set.counting")}>
              <Segmented
                value={settings.waterUnit}
                options={[
                  { value: "glass", label: t("set.glasses") },
                  { value: "bottle", label: t("set.bottles") },
                ]}
                onChange={(v) => updateSettings({ waterUnit: v, waterUnitMl: v === "glass" ? 250 : 750 })}
              />
            </Row>
            <Row label={t("set.oneUnit", { unit: settings.waterUnit === "glass" ? t("unit.glass") : t("unit.bottle") })}>
              <NumberField value={settings.waterUnitMl} suffix={t("unit.ml")} min={50} max={5000} step={50} onSave={(v) => v != null && updateSettings({ waterUnitMl: v })} />
            </Row>
            <Row label={t("set.daily")}>
              <Stepper
                value={settings.waterGoal}
                min={1}
                max={40}
                onChange={(v) => updateSettings({ waterGoal: v })}
                suffix={`= ${((settings.waterGoal * settings.waterUnitMl) / 1000).toFixed(1)} ${t("unit.l")}`}
              />
            </Row>
            <WaterHint kg={latestKg ?? settings.startWeightKg} goal={settings.waterGoal} unitMl={settings.waterUnitMl} bottle={settings.waterUnit === "bottle"} />
          </Card>
          <Card>
            <CardTitle>{t("set.away")}</CardTitle>
            <Row label={t("set.backOn")}>
              <input
                type="date"
                aria-label={t("set.backOn")}
                value={settings.awayUntil ?? ""}
                min={today ?? undefined}
                onChange={(e) => {
                  const until = e.target.value;
                  if (!until || !today || until <= today) updateSettings({ awayFrom: null, awayUntil: null });
                  else updateSettings({ awayFrom: settings.awayFrom && settings.awayFrom <= today ? settings.awayFrom : today, awayUntil: until });
                }}
                className="min-h-11 rounded-xl bg-sunken px-3"
              />
            </Row>
          </Card>
      <HabitSheet state={sheet} onClose={() => setSheet(null)} />
    </>
  );
}

function HabitList({ items, onEdit }: { items: Habit[]; onEdit: (h: Habit) => void }) {
  const { lang, t } = useI18n();
  const active = items.filter((h) => !h.archived);
  const [sorting, setSorting] = useState(false);
  return (
    <>
    <ul className="plan-list">
      {active.map((h, i) => {
        const at = scheduleOf(h).remindAt;
        const when = formatSchedule({ ...h, remindAt: null }, lang);
        return (
          <li key={h.id} className="plan-row flex min-h-16 items-center gap-1 rounded-2xl pe-1">
            <button onClick={() => onEdit(h)} className="press flex min-h-16 min-w-0 flex-1 items-center gap-3 px-3 text-start">
              <span className="plan-emoji grid size-11 shrink-0 place-items-center rounded-2xl text-xl" aria-hidden>
                {h.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold"><bdi>{displayName(h.name, lang)}</bdi></span>
                {when && <span className="block truncate text-[0.8125rem] text-ink-3">{when}</span>}
              </span>
              {!sorting && <span className={`plan-time tabular shrink-0 ${at ? "" : "plan-time-off"}`} aria-label={at ? t("plan.pingAt", { time: at }) : t("plan.noPing")}>
                <Icon name="bell" className="size-3.5" />
                {at ?? t("plan.addTime")}
              </span>}
            </button>
            {sorting && <span className="flex">
              <button onClick={() => moveHabit(h.id, -1)} disabled={i === 0} aria-label={t("set.up")} className="press p-move"><Icon name="up" className="size-6" /></button>
              <button onClick={() => moveHabit(h.id, 1)} disabled={i === active.length - 1} aria-label={t("set.down")} className="press p-move"><Icon name="down" className="size-6" /></button>
            </span>}
          </li>
        );
      })}
    </ul>
    {active.length > 1 && <button className="press mt-2 min-h-11 px-2 font-semibold text-ink-2" aria-pressed={sorting} onClick={() => setSorting(!sorting)}>{t(sorting ? "set.sorted" : "set.sort")}</button>}
    </>
  );
}

/** Starters you don't have yet, one tap each. Gone once added. */
function QuickAdd({ items, existing }: { items: { name: string; emoji: string; kind: HabitKind; remindAt?: string }[]; existing: Habit[] }) {
  const { lang, t } = useI18n();
  const taken = new Set(existing.filter((h) => !h.archived).map((h) => h.name.toLowerCase()));
  const left = items.filter((s) => !taken.has(s.name.toLowerCase()));
  if (!left.length) return null;
  return (
    <div className="mt-3">
      <p className="mb-2 text-[0.8125rem] font-semibold text-ink-3">{t("hs.oneTap")}</p>
      <div className="plan-chips flex flex-wrap gap-2">
        {left.map((s) => (
          <button
            key={s.name}
            type="button"
            onClick={() => {
              vibrate("tick");
              void addHabit(s);
            }}
            className="plan-chip press"
          >
            <Icon name="plus" className="size-3.5" />
            <span aria-hidden>{s.emoji}</span> <bdi>{displayName(s.name, lang)}</bdi>
          </button>
        ))}
      </div>
    </div>
  );
}

function ArchivedHabits({ items }: { items: Habit[] }) {
  const { lang, t } = useI18n();
  if (!items.length) return null;
  return (
    <Card>
      <CardTitle>{t("set.archived")}</CardTitle>
      <ul className="space-y-2">
        {items.map((h) => (
          <li key={h.id} className="todo-row flex min-h-14 items-center justify-between gap-3 rounded-2xl px-3">
            <span className="font-semibold text-ink-2">
              {h.emoji} <bdi>{displayName(h.name, lang)}</bdi>
            </span>
            <button onClick={() => updateHabit(h.id, { archived: false })} className="press min-h-10 rounded-xl bg-accent-soft px-3 font-semibold text-accent">
              {t("set.restore")}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-sunken font-semibold text-ink-2 press"
    >
      <Icon name="plus" /> {label}
    </button>
  );
}

/** Wake, workout and bed times: Today's timeline is laid out around them. */
function MyDayCard() {
  const { t } = useI18n();
  const prefs = usePrefs();
  const fields = [
    { key: "wake", icon: "sunrise", label: t("myday.wake") },
    { key: "gymAt", icon: "dumbbell", label: t("myday.gym") },
    { key: "bedtime", icon: "moon", label: t("myday.bed") },
  ] as const;
  return (
    <section className="u p-card">
      <span className="p-title"><h2 className="u-h2">{t("myday.title")}</h2></span>
      <div className="p-hours">
        {fields.map((f) => (
          <label key={f.key}>
            <i><Icon name={f.icon} className="size-7" /></i>
            <b className="u-num" dir="ltr">{prefs[f.key]}</b>
            <span>{f.label}</span>
            <input type="time" value={prefs[f.key]} aria-label={f.label} onChange={(e) => e.target.value && void updatePrefs({ [f.key]: e.target.value } as Partial<Prefs>)} />
          </label>
        ))}
      </div>
    </section>
  );
}

/** A water goal that fits their weight, with one tap to use it. Hidden once the goal already matches. */
function WaterHint({ kg, goal, unitMl, bottle }: { kg: number; goal: number; unitMl: number; bottle: boolean }) {
  const { t, lang } = useI18n();
  const litres = suggestedLitres(kg);
  if (litres == null) return null;
  const n = unitsFor(litres, unitMl);
  // Arabic keeps the singular after a number (13 كاس); English takes the plural unless it's one.
  const unit = lang === "ar" || n === 1 ? t(bottle ? "unit.bottle" : "unit.glass") : t(bottle ? "water.bottles" : "water.glasses");
  return (
    <div className="mt-2 flex items-center justify-between gap-3">
      <p className="text-sm text-ink-3">{t("set.waterHint", { kg: Math.round(kg * 10) / 10, l: litres })}</p>
      {n !== goal && (
        <button type="button" onClick={() => updateSettings({ waterGoal: n })} className="press min-h-10 shrink-0 rounded-xl bg-sunken px-3 text-sm font-semibold text-accent">
          {t("set.waterUse", { n, unit })}
        </button>
      )}
    </div>
  );
}
