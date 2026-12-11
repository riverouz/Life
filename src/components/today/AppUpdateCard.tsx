"use client";

import { useSyncExternalStore } from "react";
import { ANDROID_RELEASES_URL, androidUpdateWaiting } from "@/lib/appUpdate";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

const never = () => () => {};

/** Shown in the Android app only when a newer APK is out. Rare: site changes need no update. */
export function AppUpdateCard() {
  const { t } = useI18n();
  const waiting = useSyncExternalStore(
    never,
    () => androidUpdateWaiting(navigator.userAgent),
    () => false,
  );
  if (!waiting) return null;

  return (
    <Card>
      <CardTitle>🆕 {t("update.title")}</CardTitle>
      <p className="text-ink-2">{t("update.body")}</p>
      <a
        href={ANDROID_RELEASES_URL}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent"
      >
        {t("update.get")} <span aria-hidden className="flip-rtl ms-1 inline-block">→</span>
      </a>
    </Card>
  );
}
