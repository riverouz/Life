"use client";

import { useEffect, useState } from "react";
import { bedtimeFor, nowMinIn, pastBedtime } from "@/lib/care";
import { daysBetween, DEFAULT_TZ } from "@/lib/dates";
import { usePrefs, useSettings, useToday } from "@/lib/hooks";

/** Past bedtime, a faint amber wash over every screen: less blue light for the last scroll of the night. */
export function NightTint() {
  const prefs = usePrefs();
  const settings = useSettings();
  const today = useToday();
  const tz = settings?.timezone || DEFAULT_TZ;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(nowMinIn(tz));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [tz]);
  if (!prefs.nightTint || now == null || !settings || !today) return null;
  const bed = bedtimeFor(prefs, daysBetween(today, settings.weddingDate));
  if (!pastBedtime(bed, now)) return null;
  return <div className="night-tint" aria-hidden />;
}
