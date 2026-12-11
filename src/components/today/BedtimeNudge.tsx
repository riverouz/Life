"use client";

import { useEffect, useState } from "react";
import { bedtimeFor, nowMinIn, pastBedtime } from "@/lib/care";
import { daysBetween, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { usePrefs } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { Button } from "../ui";

/** Opened the app well past bedtime: a gentle word from a sleepy Saqr. Once a night. */
export function BedtimeNudge({ today, wedding, tz }: { today: Day; wedding: Day; tz: string }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const [now, setNow] = useState<number | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const tick = () => setNow(nowMinIn(tz));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [tz]);
  const bed = bedtimeFor(prefs, daysBetween(today, wedding));
  const key = `life-bednudge-${today}`;
  const dismissed = gone || (typeof window !== "undefined" && sessionStorage.getItem(key) === "1");
  if (now == null || prefs.quiet || dismissed || !pastBedtime(bed, now)) return null;
  const close = (sleep: boolean) => {
    vibrate(sleep ? "done" : "tap");
    try {
      sessionStorage.setItem(key, "1");
    } catch {}
    setGone(true);
  };
  return (
    <section className="bed-nudge animate-rise relative overflow-hidden rounded-[26px] p-4 text-white">
      <div className="flex items-center gap-3">
        <Falcon mood="sleepy" size={64} />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold leading-snug">{t("bed.title", { time: bed })}</p>
          <p className="mt-1 text-[14px] leading-snug text-white/75">{t("bed.body")}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="ghost" className="flex-1 bg-white/10 text-white" onClick={() => close(false)}>
          {t("bed.later")}
        </Button>
        <Button className="btn-gold flex-1" onClick={() => close(true)}>
          {t("bed.go")}
        </Button>
      </div>
    </section>
  );
}
