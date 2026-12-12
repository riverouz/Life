"use client";

import { daysBetween, type Day } from "@/lib/dates";
import { markSeen, updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { ramadanPhase } from "@/lib/hijri";
import { usePrefs } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { Button } from "../ui";

/**
 * Ramadan 1448 ends a few weeks before the wedding. Around it, offer to switch Ramadan
 * mode on (and off again at Eid). Only an offer: sightings in Iraq can differ by a day.
 */
export function RamadanCard({ today, wedding }: { today: Day; wedding: Day }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const r = ramadanPhase(today);
  if (!r) return null;
  const turnOn = r.phase !== "eid";
  if (turnOn === prefs.ramadan) return null;
  const id = `ramadan-${turnOn ? "on" : "off"}-${r.year}`;
  if (prefs.seen.includes(id)) return null;
  const left = daysBetween(today, wedding);

  const title =
    r.phase === "soon" ? t("rm.soon", { n: r.inDays }) : r.phase === "during" ? t("rm.during", { n: r.day }) : t("rm.eid");
  const body = turnOn ? t("rm.offer") : left > 0 ? t("rm.eidBody", { n: left }) : t("rm.eidBodyNow");

  const act = (yes: boolean) => {
    vibrate(yes ? "done" : "tap");
    if (yes) void updatePrefs({ ramadan: turnOn });
    void markSeen(id);
  };

  return (
    <section className="ramadan-card animate-rise relative overflow-hidden rounded-[26px] p-4 text-white">
      <span className="ramadan-moon" aria-hidden />
      <div className="relative flex items-start gap-3">
        <Falcon mood={turnOn ? "happy" : "cheer"} size={64} />
        <div className="min-w-0 flex-1">
          <p className="text-[1.0625rem] font-bold leading-snug">{title}</p>
          <p className="mt-1 text-[0.875rem] leading-snug text-white/80">{body}</p>
          {r.phase === "eid" && <p className="mt-1 text-[0.8125rem] leading-snug text-white/70">{t("rm.kleicha")}</p>}
        </div>
      </div>
      <div className="relative mt-3 flex gap-2">
        <Button variant="ghost" className="flex-1 bg-white/10 text-white" onClick={() => act(false)}>
          {turnOn ? t("rm.notNow") : t("rm.keep")}
        </Button>
        <Button className="btn-gold flex-1" onClick={() => act(true)}>
          {turnOn ? t("rm.switchOn") : t("rm.switchOff")}
        </Button>
      </div>
    </section>
  );
}
