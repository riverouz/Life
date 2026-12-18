"use client";

import { useEffect } from "react";

// The Android home screen widget. The site hands it the wedding date and today's progress;
// the widget counts the days on its own. In a browser, or in an older app without the
// widget, this does nothing.

type WidgetData = { wedding: string; lang: "en" | "ar"; done: number; total: number; falcon?: string; water?: number; waterGoal?: number };
type WidgetPlugin = { update(d: WidgetData): Promise<void> };

let last = "";

export function updateWidget(d: WidgetData) {
  if (typeof window === "undefined") return;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, unknown> };
  }).Capacitor;
  if (!cap?.isNativePlatform?.() || !cap.isPluginAvailable?.("LifeWidget")) return;
  const key = JSON.stringify(d);
  if (key === last) return;
  last = key;
  (cap.Plugins?.LifeWidget as WidgetPlugin | undefined)?.update(d).catch(() => {
    last = "";
  });
}

/** Renders nothing; keeps the widget in step with today's list. */
export function WidgetSync(d: WidgetData) {
  const { wedding, lang, done, total, falcon, water, waterGoal } = d;
  useEffect(() => updateWidget({ wedding, lang, done, total, falcon, water, waterGoal }), [wedding, lang, done, total, falcon, water, waterGoal]);
  return null;
}
