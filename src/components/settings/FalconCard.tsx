"use client";

import { useState } from "react";
import { updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { usePrefs, useSettings, useToday } from "@/lib/hooks";
import { daysBetween } from "@/lib/dates";
import { falconOutfit } from "@/lib/journey";
import { useI18n } from "@/lib/useI18n";
import { Falcon, type FalconMood } from "../mascot/Falcon";
import { Card, CardTitle } from "../ui";

const MOODS: FalconMood[] = ["happy", "cheer", "proud", "focus", "sleepy", "worried", "idle"];

/** Name your falcon and see him move through his moods. */
export function FalconCard() {
  const { t } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const today = useToday();
  const [i, setI] = useState(0);
  const [hop, setHop] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const left = settings && today ? daysBetween(today, settings.weddingDate) : 999;
  const name = prefs.falconName.trim() || t("falcon.name");
  return (
    <Card className="overflow-hidden">
      <CardTitle icon="🦅" tone="gold" sub={t("fal.sub")}>
        {t("fal.title")}
      </CardTitle>
      <div className="flex items-center gap-3">
        <button
          className="falcon-perch press shrink-0"
          aria-label={t("falcon.aria")}
          onClick={() => {
            vibrate("tap");
            setI((n) => (n + 1) % MOODS.length);
            setHop((h) => h + 1);
          }}
        >
          <Falcon mood={MOODS[i]} outfit={falconOutfit(left)} size={96} hop={hop} />
        </button>
        <p key={name} className="bubble min-w-0 flex-1 text-[14.5px] leading-snug font-semibold">
          {t("fal.hi", { name })}
        </p>
      </div>
      <label className="mt-4 block">
        <span className="mb-1 block text-[13px] font-semibold text-ink-3">{t("fal.name")}</span>
        <input
          value={draft ?? prefs.falconName}
          onChange={(e) => setDraft(e.target.value.slice(0, 20))}
          onBlur={() => {
            if (draft == null) return;
            void updatePrefs({ falconName: draft.trim() });
            setDraft(null);
          }}
          placeholder={t("falcon.name")}
          className="min-h-12 w-full rounded-xl border border-line bg-sunken px-3 text-[16px] font-semibold"
        />
      </label>
    </Card>
  );
}
