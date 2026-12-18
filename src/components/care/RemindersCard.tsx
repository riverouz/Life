"use client";

import { useState } from "react";
import { updatePrefs } from "@/lib/entries";
import { usePrefs } from "@/lib/hooks";
import { WATER_EVERY } from "@/lib/nudges";
import { useI18n } from "@/lib/useI18n";

/** The two all-day pings, shown inside the Reminders card. Habit and supplement times live on each item in Plan. */
export function ReminderRows() {
  const { t } = useI18n();
  const prefs = usePrefs();
  const [perm, setPerm] = useState<NotificationPermission | "none">(() => (typeof Notification === "undefined" ? "none" : Notification.permission));
  const toggle = async (key: "water" | "bedtime" | "checkin") => {
    const on = !prefs.notify[key];
    // Flip first: the switch should move even while the phone's permission prompt is still open.
    await updatePrefs((p) => ({ notify: { ...p.notify, [key]: on } }));
    if (on && typeof Notification !== "undefined" && Notification.permission === "default") setPerm(await Notification.requestPermission());
  };
  const rows = [
    { key: "water" as const, e: "💧", label: t("rem.water"), sub: t("rem.waterSub") },
    { key: "bedtime" as const, e: "🌙", label: t("rem.bedtime"), sub: t("rem.bedSub", { n: prefs.screenOffMin, bed: prefs.bedtime }) },
    { key: "checkin" as const, e: "📝", label: t("eve.title"), sub: t("rem.checkinSub") },
  ];
  return (
    <>
      <div className="mt-3 space-y-2">
        {rows.map((r) => (
          <div key={r.key} className="rounded-2xl bg-sunken">
            <button
              role="switch"
              aria-checked={prefs.notify[r.key]}
              onClick={() => void toggle(r.key)}
              className="press flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-start"
            >
              <span className="min-w-0">
                <span className="block text-[0.9375rem] font-semibold">
                  <span aria-hidden>{r.e}</span> {r.label}
                </span>
                {prefs.notify[r.key] && <span className="block text-[0.8125rem] text-ink-3">{r.sub}</span>}
              </span>
              <span className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors ${prefs.notify[r.key] ? "bg-accent" : "bg-line"}`}>
                <span className={`block size-6 rounded-full bg-white shadow transition-transform ${prefs.notify[r.key] ? "translate-x-5 rtl:-translate-x-5" : ""}`} />
              </span>
            </button>
            {r.key === "checkin" && prefs.notify.checkin && (
              <label className="flex items-center justify-between gap-3 px-4 pb-3 text-[0.875rem] text-ink-2">
                {t("rem.checkinAt")}
                <input
                  type="time"
                  value={prefs.notify.checkinAt}
                  onChange={(e) => e.target.value && void updatePrefs((p) => ({ notify: { ...p.notify, checkinAt: e.target.value } }))}
                  className="min-h-9 rounded-full bg-card px-3 font-semibold tabular"
                />
              </label>
            )}
            {r.key === "water" && prefs.notify.water && (
              <div className="flex gap-2 px-4 pb-3" role="group" aria-label={t("rem.every")}>
                {WATER_EVERY.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={prefs.notify.waterEveryMin === m}
                    onClick={() => void updatePrefs((p) => ({ notify: { ...p.notify, waterEveryMin: m } }))}
                    className={`press min-h-9 flex-1 rounded-full text-[0.8125rem] font-semibold ${prefs.notify.waterEveryMin === m ? "bg-accent text-accent-ink" : "bg-card text-ink-2"}`}
                  >
                    {t("rem.everyH", { n: m / 60 })}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 rounded-2xl bg-sunken">
        <button
          role="switch"
          aria-checked={prefs.windDownMode}
          onClick={() => void updatePrefs((p) => ({ windDownMode: !p.windDownMode }))}
          className="press flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-start"
        >
          <span className="min-w-0">
            <span className="block text-[0.9375rem] font-semibold">
              <span aria-hidden>🌒</span> {t("rem.windMode")}
            </span>
            {prefs.windDownMode && <span className="block text-[0.8125rem] text-ink-3">{t("rem.windModeSub")}</span>}
          </span>
          <span className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors ${prefs.windDownMode ? "bg-accent" : "bg-line"}`}>
            <span className={`block size-6 rounded-full bg-white shadow transition-transform ${prefs.windDownMode ? "translate-x-5 rtl:-translate-x-5" : ""}`} />
          </span>
        </button>
      </div>
      <p className="mt-2 text-[0.8125rem] text-ink-3">{t("rem.itemsNote")}</p>
      {perm === "denied" && <p className="mt-2 text-sm text-warm">{t("rem.blocked")}</p>}
    </>
  );
}
