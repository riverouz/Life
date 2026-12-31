"use client";

import { useEffect, useState } from "react";
import { APK_PATH } from "@/lib/appUpdate";
import { formatDay, todayIn, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import type { ImportResult } from "@/lib/healthImport";
import { connectHealth, disconnectHealth, openHealthSettings, syncHealth, useHealth } from "@/lib/healthBridge";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";


type T = (key: Key, vars?: Record<string, string | number>) => string;

export function watchSyncWhen(iso: string, tz: string, t: T, nowMs = Date.now()): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const s = Math.max(0, Math.round((nowMs - ms) / 1000));
  if (s < 60) return t("ago.now");
  if (s < 3600) return t("ago.min", { n: Math.round(s / 60) });
  if (s < 12 * 3600) return t("ago.h", { n: Math.round(s / 3600) });
  try {
    return formatDay(todayIn(tz, new Date(ms)) as Day, { weekday: "short", day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

export function summary(r: ImportResult, t: T): string {
  const bits: string[] = [];
  const plural = (n: number, one: Key, many: Key) => (n === 1 ? t(one) : t(many, { n }));
  if (r.sleepDays) bits.push(plural(r.sleepDays, "watch.night", "watch.nights"));
  if (r.workouts) bits.push(plural(r.workouts, "watch.workout", "watch.workouts"));
  if (r.walks) bits.push(plural(r.walks, "watch.walk", "watch.walks"));
  if (r.weights) bits.push(plural(r.weights, "watch.weighin", "watch.weighins"));
  if (r.ticks) bits.push(plural(r.ticks, "watch.tick", "watch.ticks"));
  return bits.length ? t("watch.added", { list: bits.join(" · ") }) : t("watch.nothingNew");
}

export function WatchSection({ tz }: { tz: string }) {
  const { t, lang } = useI18n();
  const h = useHealth();
  const [busy, setBusy] = useState(false);
  const [sureDisconnect, setSureDisconnect] = useState(false);

  useEffect(() => {
    if (!sureDisconnect) return;
    const id = window.setTimeout(() => setSureDisconnect(false), 3500);
    return () => window.clearTimeout(id);
  }, [sureDisconnect]);

  if (!h.native) {
    return (
      <Card className="st-paper" data-paper>
        <CardTitle>⌚ {t("watch.title")}</CardTitle>
        <p className="text-[0.9375rem] text-ink-2">{t("watch.webBody")}</p>
        <a href={APK_PATH} download="Life.apk" data-paper className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent">
          {t("watch.webHow")} <span aria-hidden className="flip-rtl ms-1 inline-block">→</span>
        </a>
      </Card>
    );
  }

  if (h.available === false) {
    return (
      <Card className="st-paper" data-paper>
        <CardTitle>⌚ {t("watch.title")}</CardTitle>
        <p className="text-[0.9375rem] text-ink-2">{t("watch.unavailable")}</p>
        <Button variant="soft" className="mt-3 w-full" onClick={() => void openHealthSettings()}>
          Health Connect
        </Button>
      </Card>
    );
  }

  if (!h.connected) {
    return (
      <Card className="st-paper" data-paper>
        <CardTitle>⌚ {t("watch.title")}</CardTitle>
        <p className="text-[0.9375rem] text-ink-2">{t("watch.intro")}</p>
        <p className="mt-2 text-[0.9375rem] leading-relaxed">{t("watch.reads")}</p>
        <Button
          className="mt-4 w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await connectHealth(tz);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? t("watch.connecting") : t("watch.connect")}
        </Button>
        {h.error && <p className="mt-2 text-sm text-ink-3">{h.error}</p>}
      </Card>
    );
  }

  return (
    <Card className="st-paper" data-paper>
      <CardTitle right={<span className="text-sm text-ink-3">{h.syncing ? t("watch.syncing") : h.lastSync ? t("watch.synced", { when: watchSyncWhen(h.lastSync, tz, t) }) : ""}</span>}>
        ⌚ {t("watch.title")}
      </CardTitle>
      {h.last && <p className="text-[0.9375rem]">{summary(h.last, t)}</p>}
      {h.denied.length > 0 && (
        <p className="mt-2 text-sm text-ink-2">{t("watch.denied", { list: h.denied.map((d) => t(`watch.type.${d}` as Key)).join(lang === "ar" ? "، " : ", ") })}</p>
      )}
      {h.error && <p className="mt-2 text-sm text-ink-3">{h.error}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="soft" disabled={h.syncing} onClick={() => void syncHealth(tz, { force: true })}>
          {t("watch.readNow")}
        </Button>
        <Button variant="soft" onClick={() => void openHealthSettings()}>
          {t("watch.manage")}
        </Button>
      </div>
      <Button
        variant="ghost"
        className={`mt-1 w-full ${sureDisconnect ? "text-rose" : ""}`}
        onClick={() => {
          if (!sureDisconnect) {
            vibrate("tick");
            setSureDisconnect(true);
            return;
          }
          vibrate("off");
          setSureDisconnect(false);
          void disconnectHealth();
        }}
      >
        {sureDisconnect
          ? (lang === "ar" ? "اضغط مرة ثانية لفصل الساعة" : "Tap again to disconnect")
          : t("watch.disconnect")}
      </Button>
    </Card>
  );
}
