"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { moveHabit, updateHabit, updateSettings } from "@/lib/actions";
import type { Habit } from "@/lib/db";
import { useHabits, useSettings, useToday } from "@/lib/hooks";
import { formatSchedule } from "@/lib/schedule";
import { getThemePref, setThemePref, type ThemePref } from "@/lib/theme";
import { Icon } from "../Icon";
import { Card, CardTitle, PageHeader, Skeleton } from "../ui";
import { AccountSection } from "./AccountSection";
import { BackupSection } from "./BackupSection";
import { HabitSheet, type HabitSheetState } from "./HabitSheet";

export function SettingsScreen() {
  const settings = useSettings();
  const today = useToday();
  const lists = useHabits({ includeArchived: true });
  const [sheet, setSheet] = useState<HabitSheetState>(null);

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
      <PageHeader title="Settings" sub="Set it once, then forget it." />

      <Card>
        <CardTitle>Habits</CardTitle>
        <HabitList items={lists.habits} onEdit={(h) => setSheet({ mode: "edit", habit: h })} />
        <AddButton label="Add a habit" onClick={() => setSheet({ mode: "add", kind: "habit" })} />
        <p className="mt-3 text-sm text-ink-3">Fewer is better. Add one only when the others feel automatic.</p>
      </Card>

      <Card>
        <CardTitle
          right={
            <Toggle
              label="Show supplements"
              checked={settings.supplementsEnabled}
              onChange={(v) => updateSettings({ supplementsEnabled: v })}
            />
          }
        >
          Supplements
        </CardTitle>
        {settings.supplementsEnabled ? (
          <>
            <HabitList items={lists.supplements} onEdit={(h) => setSheet({ mode: "edit", habit: h })} />
            <AddButton label="Add supplement" onClick={() => setSheet({ mode: "add", kind: "supplement" })} />
          </>
        ) : (
          <p className="text-ink-2">Off for now. Switch on when you start whey or creatine; a checklist appears on Today.</p>
        )}
      </Card>

      <Card>
        <CardTitle>Today shows</CardTitle>
        <Row label="😊 Mood check-in">
          <Toggle label="Mood check-in" checked={settings.showMood} onChange={(v) => updateSettings({ showMood: v })} />
        </Row>
        <Row label="😴 Sleep">
          <Toggle label="Sleep" checked={settings.showSleep} onChange={(v) => updateSettings({ showSleep: v })} />
        </Row>
        <Row label="🥗 Meals">
          <Toggle label="Meals" checked={settings.showMeals} onChange={(v) => updateSettings({ showMeals: v })} />
        </Row>
        <Row label="📝 A line for the day">
          <Toggle label="A line for the day" checked={settings.showNotes} onChange={(v) => updateSettings({ showNotes: v })} />
        </Row>
        <p className="mt-2 text-sm text-ink-3">Feeling like too much? Switch things off. Your history stays.</p>
      </Card>

      <Card>
        <CardTitle
          right={
            <Toggle
              label="Reminders"
              checked={settings.remindersEnabled}
              onChange={(v) => updateSettings({ remindersEnabled: v })}
            />
          }
        >
          Reminders
        </CardTitle>
        <p className="mb-3 text-sm text-ink-2">
          Pings at the time you set, only on days that habit is due. Install Life and sign in so it can still ping when the app is closed.
        </p>
        {settings.remindersEnabled && <ReminderPermission />}
        <Row label="Stand up">
          <Segmented
            value={String(settings.standEveryMin === 45 || settings.standEveryMin === 60 || settings.standEveryMin === 90 ? settings.standEveryMin : 0)}
            options={[
              { value: "0", label: "Off" },
              { value: "45", label: "45m" },
              { value: "60", label: "60m" },
              { value: "90", label: "90m" },
            ]}
            onChange={(v) => updateSettings({ standEveryMin: Number(v) })}
          />
        </Row>
        <p className="mt-2 text-sm text-ink-3">For the long desk days. It pings while Life is open.</p>
      </Card>

      <Card>
        <CardTitle>Time away</CardTitle>
        <Row label="Back on">
          <input
            type="date"
            aria-label="Back on"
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
        <p className="mt-2 text-sm text-ink-3">Days before you are back do not break a streak. Clear the date when you are home, or tap I&apos;m back on Today.</p>
      </Card>

      <Card>
        <CardTitle>Stood up</CardTitle>
        <Row label="Show on Today">
          <Toggle label="Stood up" checked={settings.showStands !== false} onChange={(v) => updateSettings({ showStands: v })} />
        </Row>
        <Row label="Enough breaks">
          <Stepper value={settings.standGoal || 8} min={1} max={30} onChange={(v) => updateSettings({ standGoal: v })} />
        </Row>
        <p className="mt-2 text-sm text-ink-3">Tap each time you leave the chair. Eight is a fair day at a desk.</p>
      </Card>

      <Card>
        <CardTitle>Gym</CardTitle>
        <Row label="Days a week">
          <Stepper
            value={settings.workoutGoalDays}
            min={1}
            max={7}
            onChange={(v) => updateSettings({ workoutGoalDays: v })}
          />
        </Row>
        <p className="mt-2 text-sm text-ink-3">The workout week shows how many of these you hit.</p>
      </Card>

      <Card>
        <CardTitle>Water</CardTitle>
        <Row label="Counting in">
          <Segmented
            value={settings.waterUnit}
            options={[
              { value: "glass", label: "Glasses" },
              { value: "bottle", label: "Bottles" },
            ]}
            onChange={(v) => updateSettings({ waterUnit: v, waterUnitMl: v === "glass" ? 250 : 750 })}
          />
        </Row>
        <Row label={`One ${settings.waterUnit} is`}>
          <NumberField value={settings.waterUnitMl} suffix="ml" min={50} max={5000} step={50} onSave={(v) => v != null && updateSettings({ waterUnitMl: v })} />
        </Row>
        <Row label="Daily goal">
          <Stepper
            value={settings.waterGoal}
            min={1}
            max={40}
            onChange={(v) => updateSettings({ waterGoal: v })}
            suffix={`= ${((settings.waterGoal * settings.waterUnitMl) / 1000).toFixed(1)} L`}
          />
        </Row>
      </Card>

      <Card>
        <CardTitle>Goals</CardTitle>
        <Row label="Wedding day 💍">
          <input
            type="date"
            value={settings.weddingDate}
            onChange={(e) => e.target.value && updateSettings({ weddingDate: e.target.value })}
            className="min-h-12 rounded-xl border border-line bg-sunken px-3"
          />
        </Row>
        <Row label="Start weight">
          <NumberField value={settings.startWeightKg} suffix="kg" min={20} max={400} step={0.1} onSave={(v) => v != null && updateSettings({ startWeightKg: v })} />
        </Row>
        <Row label="Goal weight">
          <NumberField
            value={settings.goalWeightKg}
            suffix="kg"
            min={20}
            max={400}
            step={0.1}
            placeholder="optional"
            onSave={(v) => updateSettings({ goalWeightKg: v })}
          />
        </Row>
        <Row label="Height">
          <NumberField value={settings.heightCm} suffix="cm" min={100} max={250} step={1} onSave={(v) => v != null && updateSettings({ heightCm: v })} />
        </Row>
        <p className="mt-2 text-sm text-ink-3">A steady 0.5 to 1 kg a week is the pace that sticks. Ask your doctor what&apos;s right for you.</p>
      </Card>

      <Card>
        <CardTitle>Appearance</CardTitle>
        <ThemePicker />
        <p className="mt-2 text-sm text-ink-3">Auto follows the phone. Light and Dark stay until you change them.</p>
      </Card>

      <BackupSection />

      <AccountSection />

      <ArchivedHabits items={all.filter((h) => h.archived)} />

      <HabitSheet state={sheet} onClose={() => setSheet(null)} existing={all} />
    </div>
  );
}

function HabitList({ items, onEdit }: { items: Habit[]; onEdit: (h: Habit) => void }) {
  const active = items.filter((h) => !h.archived);
  return (
    <ul className="divide-y divide-line">
      {active.map((h, i) => (
        <li key={h.id} className="flex min-h-14 items-center gap-1">
          <button onClick={() => onEdit(h)} className="flex min-h-14 flex-1 items-center gap-3 text-left">
            <span aria-hidden className="text-xl">
              {h.emoji}
            </span>
            <span className="min-w-0">
              <span className="block font-medium">{h.name}</span>
              {formatSchedule(h) && <span className="block text-sm text-ink-3">{formatSchedule(h)}</span>}
            </span>
          </button>
          <button
            onClick={() => moveHabit(h.id, -1)}
            disabled={i === 0}
            aria-label={`Move ${h.name} up`}
            className="grid size-11 place-items-center rounded-full text-ink-2 disabled:opacity-25"
          >
            <Icon name="up" />
          </button>
          <button
            onClick={() => moveHabit(h.id, 1)}
            disabled={i === active.length - 1}
            aria-label={`Move ${h.name} down`}
            className="grid size-11 place-items-center rounded-full text-ink-2 disabled:opacity-25"
          >
            <Icon name="down" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function ArchivedHabits({ items }: { items: Habit[] }) {
  if (!items.length) return null;
  return (
    <Card>
      <CardTitle>Archived</CardTitle>
      <ul className="divide-y divide-line">
        {items.map((h) => (
          <li key={h.id} className="flex min-h-14 items-center justify-between gap-3">
            <span className="text-ink-2">
              {h.emoji} {h.name}
            </span>
            <button onClick={() => updateHabit(h.id, { archived: false })} className="min-h-11 rounded-xl px-3 font-semibold text-accent">
              Restore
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
      className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line font-semibold text-ink-2 press"
    >
      <Icon name="plus" /> {label}
    </button>
  );
}

function ReminderPermission() {
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  useEffect(() => {
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);
  if (perm === "unsupported") return <p className="text-sm text-ink-2">This phone can&apos;t ping. Today still shows what&apos;s due.</p>;
  if (perm === "granted") return <p className="text-sm text-ink-2">Pings are allowed. Set a time on a habit.</p>;
  if (perm === "denied") return <p className="text-sm text-ink-2">Pings are blocked in the phone&apos;s settings.</p>;
  return (
    <button
      onClick={() => void Notification.requestPermission().then(setPerm)}
      className="min-h-12 rounded-2xl bg-accent px-5 font-semibold text-accent-ink"
    >
      Allow reminders
    </button>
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
      <span className={`knob absolute top-1 left-1 size-6 rounded-full bg-white shadow ${checked ? "translate-x-6" : ""}`} />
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
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => onChange(Math.max(min, value - 1))} aria-label="Decrease" className="press grid size-11 place-items-center rounded-xl bg-sunken">
        <Icon name="minus" />
      </button>
      <span className="tabular min-w-6 text-center text-lg font-bold">{value}</span>
      <button onClick={() => onChange(Math.min(max, value + 1))} aria-label="Increase" className="press grid size-11 place-items-center rounded-xl bg-sunken">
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
    const t = text.trim().replace(",", ".");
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

function ThemePicker() {
  const initial = useSyncExternalStore(noop, getThemePref, () => "system" as ThemePref);
  const [pref, setPref] = useState<ThemePref | null>(null);
  const value = pref ?? initial;
  return (
    <Segmented<ThemePref>
      value={value}
      options={[
        { value: "system", label: "Auto" },
        { value: "light", label: "Light" },
        { value: "dark", label: "Dark" },
      ]}
      onChange={(v) => {
        setPref(v);
        setThemePref(v);
      }}
    />
  );
}

