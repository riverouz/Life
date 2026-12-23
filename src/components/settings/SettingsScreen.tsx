"use client";

import { useState, useSyncExternalStore } from "react";
import { addHabit, HABIT_SUGGESTIONS, moveHabit, SUPP_SUGGESTIONS, updateHabit, updateSettings } from "@/lib/actions";
import type { Habit, HabitKind } from "@/lib/db";
import { vibrate } from "@/lib/haptics";
import { useHabits, usePrefs, useSettings, useToday, useWeights } from "@/lib/hooks";
import { updatePrefs } from "@/lib/entries";
import type { Prefs } from "@/lib/prefs";
import { suggestedLitres, unitsFor } from "@/lib/waterGoal";
import { formatSchedule, scheduleOf } from "@/lib/schedule";
import { DEFAULT_TZ } from "@/lib/dates";
import { applyLocale, displayName, setFem } from "@/lib/i18n";
import { onPeasMove, peasMove, setPeasMove } from "@/lib/peas";
import { getThemePref, setThemePref, type ThemePref } from "@/lib/theme";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Card, CardTitle, PageHeader, Skeleton } from "../ui";
import { AccountSection } from "./AccountSection";
import { BackupSection } from "./BackupSection";
import { WatchSection } from "./WatchSection";
import { HabitSheet, type HabitSheetState } from "./HabitSheet";
import { ModesCard } from "./ModesCard";
import { ReminderRows } from "../care/RemindersCard";
import { Segments, useSegDir, useSegment } from "../Segments";
import { normalizeNum } from "@/lib/num";

const SET_TABS = ["you", "alerts", "data"] as const;

export function SettingsScreen() {
  const { lang, t } = useI18n();
  const settings = useSettings();
  const prefs = usePrefs();
  const lists = useHabits({ includeArchived: true });
  const [tab, setTab] = useSegment("settings", "you", SET_TABS);
  const segDir = useSegDir(tab, SET_TABS);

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
    <div className="stage space-y-4">
      <PageHeader title={t("set.title")} noGear scene="settings" chapterNo={6} />
      <Segments
        value={tab}
        onChange={setTab}
        items={[
          { id: "you", emoji: "🪪", label: t("setTab.you") },
          { id: "alerts", emoji: "🔔", label: t("setTab.alerts") },
          { id: "data", emoji: "☁️", label: t("setTab.data") },
        ]}
      />
      <div key={tab} className="stage seg-panel space-y-4" data-dir={segDir}>
        {tab === "you" && (
          <>
            <ModesCard />
          <Card>
            <CardTitle>{t("set.goals")}</CardTitle>
            <Row label={t("set.wedding")}>
              <input
                type="date"
                value={settings.weddingDate}
                onChange={(e) => e.target.value && updateSettings({ weddingDate: e.target.value })}
                className="min-h-12 rounded-xl border border-line bg-sunken px-3"
              />
            </Row>
            <Row label={t("set.startW")}>
              <NumberField value={settings.startWeightKg} suffix={t("unit.kg")} min={20} max={400} step={0.1} onSave={(v) => v != null && updateSettings({ startWeightKg: v })} />
            </Row>
            <Row label={t("set.goalW")}>
              <NumberField
                value={settings.goalWeightKg}
                suffix={t("unit.kg")}
                min={20}
                max={400}
                step={0.1}
                placeholder={t("set.optional")}
                onSave={(v) => updateSettings({ goalWeightKg: v })}
              />
            </Row>
            <Row label={t("waist.show")}>
              <Toggle label={t("waist.show")} checked={settings.showWaist !== false} onChange={(v) => updateSettings({ showWaist: v })} />
            </Row>
            <Row label={t("set.height")}>
              <NumberField value={settings.heightCm} suffix={t("unit.cm")} min={100} max={250} step={1} onSave={(v) => v != null && updateSettings({ heightCm: v })} />
            </Row>
          </Card>
          <Card>
            <CardTitle>{t("set.lang")}</CardTitle>
            <div className="grid grid-cols-2 gap-2">
              {(["en", "ar"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  onClick={() => {
                    applyLocale(code);
                    void updateSettings({ language: code });
                  }}
                  className={`press min-h-14 rounded-2xl text-lg font-bold ${lang === code ? "bg-accent text-accent-ink" : "bg-sunken"}`}
                >
                  {code === "en" ? "English" : "العربية"}
                </button>
              ))}
            </div>
          </Card>
          <Card>
            <CardTitle>{t("wel.who")}</CardTitle>
            <div className="grid grid-cols-2 gap-2">
              {(["groom", "bride"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={prefs.role === r}
                  onClick={() => {
                    setFem(r === "bride");
                    void updatePrefs({ role: r });
                  }}
                  className={`press min-h-14 rounded-2xl text-lg font-bold ${prefs.role === r ? "bg-accent text-accent-ink" : "bg-sunken"}`}
                >
                  {t(r === "bride" ? "wel.bride" : "wel.groom")}
                </button>
              ))}
            </div>
          </Card>
          <Card>
            <CardTitle>{t("set.look")}</CardTitle>
            <ThemePicker />
            <PeasSwitch />
          </Card>
          </>
        )}
        {tab === "alerts" && (
          <>
          <Card>
            <CardTitle
              right={
                <Toggle
                  label={t("set.reminders")}
                  checked={settings.remindersEnabled}
                  onChange={(v) => updateSettings({ remindersEnabled: v })}
                />
              }
            >
              {t("set.reminders")}
            </CardTitle>
            <p className="mb-3 text-sm text-ink-2">{t("set.remindBody")}</p>
            {settings.remindersEnabled && <ReminderPermission />}
            <Row label={t("set.stand")}>
              <Segmented
                value={String(settings.standEveryMin === 45 || settings.standEveryMin === 60 || settings.standEveryMin === 90 ? settings.standEveryMin : 0)}
                options={[
                  { value: "0", label: t("set.off") },
                  { value: "45", label: "45m" },
                  { value: "60", label: "60m" },
                  { value: "90", label: "90m" },
                ]}
                onChange={(v) => updateSettings({ standEveryMin: Number(v) })}
              />
            </Row>
            <ReminderRows />
          </Card>
          </>
        )}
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
  return (
    <ul className="plan-list space-y-2">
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
              <span className={`plan-time tabular shrink-0 ${at ? "" : "plan-time-off"}`} aria-label={at ? t("plan.pingAt", { time: at }) : t("plan.noPing")}>
                <Icon name="bell" className="size-3.5" />
                {at ?? t("plan.addTime")}
              </span>
            </button>
            <span className="flex flex-col">
              <button
                onClick={() => moveHabit(h.id, -1)}
                disabled={i === 0}
                aria-label={t("set.up")}
                className="press grid h-7 w-8 place-items-center rounded-lg text-ink-3 disabled:opacity-20"
              >
                <Icon name="up" className="size-4" />
              </button>
              <button
                onClick={() => moveHabit(h.id, 1)}
                disabled={i === active.length - 1}
                aria-label={t("set.down")}
                className="press grid h-7 w-8 place-items-center rounded-lg text-ink-3 disabled:opacity-20"
              >
                <Icon name="down" className="size-4" />
              </button>
            </span>
          </li>
        );
      })}
    </ul>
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

function ReminderPermission() {
  const { t } = useI18n();
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">(() => (typeof Notification === "undefined" ? "unsupported" : Notification.permission));
  if (perm === "unsupported") return <p className="text-sm text-ink-2">{t("perm.none")}</p>;
  if (perm === "granted") return <p className="text-sm text-ink-2">{t("perm.ok")}</p>;
  if (perm === "denied") return <p className="text-sm text-ink-2">{t("perm.blocked")}</p>;
  return (
    <button
      onClick={() => void Notification.requestPermission().then(setPerm)}
      className="min-h-12 rounded-2xl bg-accent px-5 font-semibold text-accent-ink"
    >
      {t("perm.allow")}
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
    <Card>
      <CardTitle sub={t("myday.sub")}>{t("myday.title")}</CardTitle>
      <div className="grid gap-2">
        {fields.map((f) => (
          <label key={f.key} className="myday-field">
            <span className="flex items-center gap-2 text-[0.9375rem] font-semibold text-ink-2">
              <Icon name={f.icon} className="size-4 text-ink-3" />
              {f.label}
            </span>
            <input
              type="time"
              value={prefs[f.key]}
              onChange={(e) => e.target.value && void updatePrefs({ [f.key]: e.target.value } as Partial<Prefs>)}
              className="figure bg-transparent text-end text-[1.0625rem] font-bold tabular text-ink"
            />
          </label>
        ))}
      </div>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 border-b border-line py-1 last:border-0">
      <span className="font-medium">{label}</span>
      {children}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`press relative h-8 w-14 rounded-full ${checked ? "bg-accent" : "bg-line"}`}
    >
      <span className={`knob absolute top-1 start-1 size-6 rounded-full bg-white shadow ${checked ? "knob-on" : ""}`} />
    </button>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-xl bg-sunken p-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`press min-h-10 rounded-lg px-3 text-sm font-semibold ${value === o.value ? "bg-card text-ink shadow-sm" : "text-ink-2"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Stepper({ value, min, max, onChange, suffix }: { value: number; min: number; max: number; onChange: (v: number) => void; suffix?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => onChange(Math.max(min, value - 1))} aria-label={t("a11y.less")} className="press grid size-11 place-items-center rounded-xl bg-sunken">
        <Icon name="minus" />
      </button>
      <span className="tabular min-w-6 text-center text-lg font-bold">{value}</span>
      <button onClick={() => onChange(Math.min(max, value + 1))} aria-label={t("a11y.more")} className="press grid size-11 place-items-center rounded-xl bg-sunken">
        <Icon name="plus" />
      </button>
      {suffix && <span className="tabular text-sm text-ink-2">{suffix}</span>}
    </div>
  );
}

/** Edits locally, saves on blur/enter. Empty saves null when a placeholder is given. */
function NumberField(props: {
  value: number | null;
  suffix: string;
  min: number;
  max: number;
  step: number;
  placeholder?: string;
  onSave: (v: number | null) => void;
}) {
  return <NumberInput key={String(props.value)} {...props} />;
}

function NumberInput({
  value,
  suffix,
  min,
  max,
  step,
  placeholder,
  onSave,
}: {
  value: number | null;
  suffix: string;
  min: number;
  max: number;
  step: number;
  placeholder?: string;
  onSave: (v: number | null) => void;
}) {
  const [text, setText] = useState(value == null ? "" : String(value));
  const commit = () => {
    const t = normalizeNum(text);
    if (t === "" && placeholder) return onSave(null);
    const n = Number(t);
    if (Number.isFinite(n) && n >= min && n <= max) onSave(Number((Math.round(n / step) * step).toFixed(2)));
    else setText(value == null ? "" : String(value));
  };
  return (
    <label className="flex items-center gap-2">
      <input
        inputMode="decimal"
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="tabular min-h-12 w-24 rounded-xl border border-line bg-sunken px-3 text-right"
      />
      <span className="w-6 text-sm text-ink-2">{suffix}</span>
    </label>
  );
}

const noop = () => () => {};

/** The two characters keep moving on a phone with its animations off; this is what makes them still. */
function PeasSwitch() {
  const { t } = useI18n();
  const on = useSyncExternalStore(onPeasMove, peasMove, () => true);
  return (
    <div className="mt-3 flex min-h-14 items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block font-medium">{t("set.peas")}</span>
        <span className="block text-sm text-ink-2">{t("set.peasHint")}</span>
      </span>
      <span className="shrink-0"><Toggle label={t("set.peas")} checked={on} onChange={setPeasMove} /></span>
    </div>
  );
}

function ThemePicker() {
  const { t } = useI18n();
  const initial = useSyncExternalStore(noop, getThemePref, () => "system" as ThemePref);
  const [pref, setPref] = useState<ThemePref | null>(null);
  const value = pref ?? initial;
  return (
    <div className="grid gap-2">
      {(
        [
          { value: "system", label: t("set.auto") },
          { value: "light", label: t("set.light") },
          { value: "dark", label: t("set.dark") },
        ] as const
      ).map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => {
            setPref(o.value);
            setThemePref(o.value);
          }}
          className={`press min-h-14 rounded-2xl text-[1rem] font-bold ${value === o.value ? "bg-accent text-accent-ink" : "bg-sunken"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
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
