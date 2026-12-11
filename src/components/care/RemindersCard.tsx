"use client";

import { useState } from "react";
import { updatePrefs } from "@/lib/entries";
import { usePrefs } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

export function RemindersCard() {
  const { t } = useI18n();
  const prefs = usePrefs();
  const [perm, setPerm] = useState<NotificationPermission | "none">(() => (typeof Notification === "undefined" ? "none" : Notification.permission));
  const toggle = async (key: "water" | "bedtime" | "stretch") => {
    const on = !prefs.notify[key];
    if (on && typeof Notification !== "undefined" && Notification.permission === "default") setPerm(await Notification.requestPermission());
    await updatePrefs((p) => ({ notify: { ...p.notify, [key]: on } }));
  };
  const rows = [
    ["water", "💧", t("rem.water")],
    ["bedtime", "🌙", t("rem.bedtime")],
    ["stretch", "🧘", t("rem.stretch")],
  ] as const;
  return (
    <Card>
      <CardTitle icon="🔔" tone="gold" sub={t("rem.sub")}>
        {t("rem.title")}
      </CardTitle>
      <div className="space-y-2">
        {rows.map(([key, e, label]) => (
          <button
            key={key}
            role="switch"
            aria-checked={prefs.notify[key]}
            onClick={() => void toggle(key)}
            className="press flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl bg-sunken px-4 text-[15px] font-semibold"
          >
            <span><span aria-hidden>{e}</span> {label}</span>
            <span className={`h-7 w-12 rounded-full p-0.5 transition-colors ${prefs.notify[key] ? "bg-accent" : "bg-line"}`}>
              <span className={`block size-6 rounded-full bg-white shadow transition-transform ${prefs.notify[key] ? "translate-x-5 rtl:-translate-x-5" : ""}`} />
            </span>
          </button>
        ))}
      </div>
      {perm === "denied" && <p className="mt-2 text-sm text-warm">{t("rem.blocked")}</p>}
    </Card>
  );
}
