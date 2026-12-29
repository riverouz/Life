"use client";

import { updateSettings } from "@/lib/actions";
import { show } from "@/lib/duo/overlay";
import { usePrefs, useSettings, useToday, useWeights } from "@/lib/hooks";
import { updatePrefs } from "@/lib/entries";
import type { Prefs } from "@/lib/prefs";
import { suggestedLitres, unitsFor } from "@/lib/waterGoal";
import { DEFAULT_TZ, formatDay } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Card, CardTitle, Skeleton } from "../ui";
import { AccountSection } from "./AccountSection";
import { BackupSection } from "./BackupSection";
import { Diagnostics } from "./Diagnostics";
import { WatchSection } from "./WatchSection";
import { Alerts } from "./Alerts";
import { You } from "./You";
import { Row, Segmented, Stepper, NumberField, Toggle } from "./fields";
import { PageTop, Tabs } from "../us/me/Page";
import { useSegment } from "../Segments";

const SET_TABS = ["you", "alerts", "data"] as const;

/** Computes overnight or same-day sleep window in hours from HH:MM strings (null on invalid input). */
export function sleepWindowHours(bedtime: string, wake: string): number | null {
  const parse = (s: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
    if (!m) return null;
    const hh = Number(m[1]), mm = Number(m[2]);
    return hh >= 0 && hh < 24 && mm >= 0 && mm < 60 ? hh * 60 + mm : null;
  };
  const b = parse(bedtime), w = parse(wake);
  if (b === null || w === null) return null;
  const mins = (w - b + 1440) % 1440;
  return mins === 0 ? 24 : Math.round((mins / 60) * 10) / 10;
}

export function SettingsScreen() {
  const { lang, t } = useI18n();
  const settings = useSettings();
  const [tab, setTab] = useSegment("settings", "you", SET_TABS);

  if (!settings) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64" />
      </div>
    );
  }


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

          <Diagnostics />

          <AccountSection />
          </>
        )}
      </div>

      <a href="/licences.txt" className="mt-6 block py-3 text-center text-sm text-ink-3 underline">{lang === "ar" ? "تراخيص المكتبات المستخدمة" : "Licences of the libraries used"}</a>
    </div>
  );
}

/** Which habits and supplements you track, water, gym days, stands and time away. Lives on Plan. */
export function DaySetup() {
  const { t, lang } = useI18n();
  const settings = useSettings();
  const today = useToday();
  const latestKg = useWeights()?.at(-1)?.weightKg;
  if (!settings) return <Skeleton className="h-64" />;
  const isAwayNow = Boolean(settings.awayUntil && today && settings.awayUntil > today);
  return (
    <>
          <MyDayCard />
          <Card className="st-paper" data-paper>
            <button className="press flex min-h-14 w-full items-center gap-3 text-start" onClick={() => show({ k: "habits" })}>
              <Icon name="check" className="size-6" />
              <span className="flex-1 text-lg font-bold">{t("set.habits")}</span>
              <Icon name="chevronRight" className="size-5" />
            </button>
            <Row label={t("set.supp")}>
              <Toggle label={t("set.showSupp")} checked={settings.supplementsEnabled} onChange={(v) => updateSettings({ supplementsEnabled: v })} />
            </Row>
          </Card>
          <Card className="st-paper" data-paper>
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
          <Card className="st-paper" data-paper>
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
          <Card className="st-paper" data-paper>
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
            {isAwayNow && settings.awayUntil && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[0.8125rem] font-semibold text-ink-2">
                  {lang === "ar"
                    ? `إجازة حتى ${formatDay(settings.awayUntil, { day: "numeric", month: "short" })}`
                    : `Away until ${formatDay(settings.awayUntil, { day: "numeric", month: "short" })}`}
                </p>
                <button
                  type="button"
                  className="st-chip-btn"
                  data-paper
                  onClick={() => {
                    const prevFrom = settings.awayFrom;
                    const prevUntil = settings.awayUntil;
                    vibrate("confirm");
                    void updateSettings({ awayFrom: null, awayUntil: null });
                    offerUndo(t("set.away"), async () => {
                      await updateSettings({ awayFrom: prevFrom, awayUntil: prevUntil });
                    });
                  }}
                >
                  {lang === "ar" ? "✓ رجعت اليوم" : "✓ I'm back today"}
                </button>
              </div>
            )}
          </Card>
    </>
  );
}

/** When the day starts and ends: reminders and the evening are laid out around them. */
function MyDayCard() {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const win = sleepWindowHours(prefs.bedtime, prefs.wake);
  const fields = [
    { key: "wake", icon: "sunrise", label: t("myday.wake") },
    { key: "bedtime", icon: "moon", label: t("myday.bed") },
  ] as const;
  return (
    <section className="u p-card st-paper" data-paper>
      <span className="p-title">
        <h2 className="u-h2">{t("myday.title")}</h2>
        {win !== null && <span className="u-num" dir="ltr">🌙 {win}{lang === "ar" ? " س" : "h"}</span>}
      </span>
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
