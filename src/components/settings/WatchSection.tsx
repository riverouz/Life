"use client";

import { useState } from "react";
import { formatDay, todayIn, type Day } from "@/lib/dates";
import type { ImportResult } from "@/lib/healthImport";
import { connectHealth, disconnectHealth, openHealthSettings, syncHealth, useHealth } from "@/lib/healthBridge";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

/** Where the Android app's install file lives (built by GitHub Actions on every push). */
export const ANDROID_RELEASES_URL = "https://github.com/riverouz/Life/releases/latest";

type T = (key: Key, vars?: Record<string, string | number>) => string;

function when(iso: string, tz: string, t: T): string {
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return t("ago.now");
  if (s < 3600) return t("ago.min", { n: Math.round(s / 60) });
  if (s < 12 * 3600) return t("ago.h", { n: Math.round(s / 3600) });
  return formatDay(todayIn(tz, new Date(iso)) as Day, { weekday: "short", day: "numeric", month: "short" });
}

export function summary(r: ImportResult, t: T): string {
  const bits: string[] = [];
  const plural = (n: number, one: Key, many: Key) => (n === 1 ? t(one) : t(many, { n }));
  if (r.sleepDays) bits.push(plural(r.sleepDays, "watch.night", "watch.nights"));
  if (r.workouts) bits.push(plural(r.workouts, "watch.workout", "watch.workouts"));
  if (r.walks) bits.push(plural(r.walks, "watch.walk", "watch.walks"));
  if (r.weights) bits.push(plural(r.weights, "watch.weighin", "watch.weighins"));
  return bits.length ? t("watch.added", { list: bits.join(" · ") }) : t("watch.nothingNew");
}

export function WatchSection({ tz }: { tz: string }) {
  const { t, lang } = useI18n();
  const h = useHealth();
  const [busy, setBusy] = useState(false);

  if (!h.native) {
    return (
      <Card>
        <CardTitle>⌚ {t("watch.title")}</CardTitle>
        <p className="text-[15px] text-ink-2">{t("watch.webBody")}</p>
        <a href={ANDROID_RELEASES_URL} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent">
          {t("watch.webHow")} →
        </a>
      </Card>
    );
  }

  if (h.available === false) {
    return (
      <Card>
        <CardTitle>⌚ {t("watch.title")}</CardTitle>
        <p className="text-[15px] text-ink-2">{t("watch.unavailable")}</p>
        <Button variant="soft" className="mt-3 w-full" onClick={() => void openHealthSettings()}>
          Health Connect
        </Button>
      </Card>
    );
  }

  if (!h.connected) {
    return (
      <Card>
        <CardTitle>⌚ {t("watch.title")}</CardTitle>
        <p className="text-[15px] text-ink-2">{t("watch.intro")}</p>
        <p className="mt-2 text-[15px] leading-relaxed">{t("watch.reads")}</p>
        <p className="mt-2 text-sm text-ink-3">{t("watch.never")}</p>
        <Button
          className="mt-4 w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await connectHealth(tz);
            setBusy(false);
          }}
        >
          {busy ? t("watch.connecting") : t("watch.connect")}
        </Button>
        {h.error && <p className="mt-2 text-sm text-ink-3">{h.error}</p>}
      </Card>
    );
  }

  return (
    <Card>
      <CardTitle right={<span className="text-sm text-ink-3">{h.syncing ? t("watch.syncing") : h.lastSync ? t("watch.synced", { when: when(h.lastSync, tz, t) }) : ""}</span>}>
        ⌚ {t("watch.title")}
      </CardTitle>
      {h.last && <p className="text-[15px]">{summary(h.last, t)}</p>}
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
      <Button variant="ghost" className="mt-1 w-full" onClick={() => void disconnectHealth()}>
        {t("watch.disconnect")}
      </Button>
    </Card>
  );
}
