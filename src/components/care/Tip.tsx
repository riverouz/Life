"use client";

import type { Day } from "@/lib/dates";
import { usePrefs } from "@/lib/hooks";
import { tipFor, type TipTab } from "@/lib/tips";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";

/** Saqr's tip of the day for this tab. */
export function TipStrip({ tab, today }: { tab: TipTab; today: Day }) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const tip = tipFor(tab, today, prefs.ramadan);
  return (
    <div className="tip-strip flex items-center gap-3 rounded-[22px] p-3">
      <Falcon mood="happy" size={44} />
      <p className="min-w-0 flex-1 text-[0.8438rem] leading-snug">
        <span className="me-1 font-bold text-gold">{t("tip.kicker")}</span>
        {tip[lang]}
      </p>
    </div>
  );
}
