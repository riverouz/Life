"use client";
import { useState, type ReactNode } from "react";
import { updateSettings } from "@/lib/actions";
import { updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { usePrefs, useSettings } from "@/lib/hooks";
import { WATER_EVERY } from "@/lib/nudges";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Icon, type IconName } from "../Icon";
import { nextTabId } from "../Segments";
import { Toggle } from "./fields";

const STANDS = [45, 60, 90];
type Perm = NotificationPermission | "none";

/** What the phone may ring for: one switch for all of it, then one line each, with its time underneath once it's on. */
export function Alerts() {
  const { t, dir } = useI18n();
  const settings = useSettings();
  const prefs = usePrefs();
  const [perm, setPerm] = useState<Perm>(() => (typeof Notification === "undefined" ? "none" : Notification.permission));
  if (!settings) return null;
  const ask = async () => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      try {
        setPerm(await Notification.requestPermission());
      } catch {}
    }
  };
  // The switch moves first, even while the phone is still asking for permission.
  const flip = async (key: "water" | "bedtime" | "checkin" | "waiting") => {
    const on = !prefs.notify[key];
    await updatePrefs((p) => ({ notify: { ...p.notify, [key]: on } }));
    if (on) await ask();
  };
  const row = (id: string, icon: IconName, name: string, on: boolean, set: () => void, more?: ReactNode) => (
    <section key={id} className="s-alert st-paper" data-paper data-on={on}>
      <div className="s-row"><i><Icon name={icon} className="size-7" /></i><b>{name}</b><Toggle label={name} checked={on} onChange={() => { vibrate("tick"); set(); }} /></div>
      {on && more}
    </section>
  );
  const pick = (label: string, list: readonly number[], now: number, set: (v: number) => void, show: (v: number) => string) => {
    const ids = list.map(String);
    return (
      <div
        className="s-pick"
        role="radiogroup"
        aria-label={label}
        onKeyDown={(e) => {
          const next = nextTabId(ids, String(now), e.key, dir === "rtl");
          if (!next || next === String(now)) return;
          e.preventDefault();
          vibrate("tick");
          set(Number(next));
          const idx = ids.indexOf(next);
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[idx]?.focus();
        }}
      >
        {list.map((v) => <button key={v} data-paper role="radio" aria-checked={v === now} onClick={() => { vibrate("tick"); set(v); }}>{show(v)}</button>)}
      </div>
    );
  };
  const stand = STANDS.includes(settings.standEveryMin) ? settings.standEveryMin : 0;
  const activeCount = [prefs.notify.water, stand > 0, prefs.notify.checkin, prefs.notify.waiting, prefs.notify.bedtime].filter(Boolean).length;
  return (
    <div className="u s-you">
      <section className="s-all st-paper" data-paper data-on={settings.remindersEnabled}>
        <Icon name="bell" className="size-9" /><h2 className="u-h">{t("set.reminders")}</h2>
        {settings.remindersEnabled && <small className="u-num" dir="ltr" style={{ fontWeight: 800, opacity: 0.75 }}>{activeCount}/5</small>}
        <Toggle label={t("set.reminders")} checked={settings.remindersEnabled} onChange={(v) => { vibrate("confirm"); void updateSettings({ remindersEnabled: v }); if (v) void ask(); }} />
      </section>
      {perm === "denied" && <p className="u-note">{t("perm.blocked")}</p>}
      {perm === "default" && settings.remindersEnabled && <button data-paper className="u-btn u-btn-blue" onClick={() => void ask()}>{t("perm.allow")}</button>}
      {row("water", "drop", t("rem.water"), prefs.notify.water, () => void flip("water"),
        pick(t("rem.every"), WATER_EVERY, prefs.notify.waterEveryMin, (m) => void updatePrefs((p) => ({ notify: { ...p.notify, waterEveryMin: m as (typeof WATER_EVERY)[number] } })), (m) => t(`rem.w${m}` as Key)))}
      {row("stand", "stand", t("set.stand"), stand > 0, () => void updateSettings({ standEveryMin: stand ? 0 : 60 }),
        pick(t("set.stand"), STANDS, stand, (v) => void updateSettings({ standEveryMin: v }), (v) => t("set.everyMin", { n: v })))}
      {row("checkin", "pen", t("eve.title"), prefs.notify.checkin, () => void flip("checkin"),
        <label className="s-time"><b className="u-big u-num" dir="ltr">{prefs.notify.checkinAt}</b><input type="time" className="s-over" aria-label={t("rem.checkinAt")} value={prefs.notify.checkinAt} onChange={(e) => e.target.value && void updatePrefs((p) => ({ notify: { ...p.notify, checkinAt: e.target.value } }))} /></label>)}
      {row("waiting", "dice", t("rem.waiting"), prefs.notify.waiting, () => void flip("waiting"))}
      {row("bedtime", "moon", t("rem.bedtime"), prefs.notify.bedtime, () => void flip("bedtime"))}
    </div>
  );
}
