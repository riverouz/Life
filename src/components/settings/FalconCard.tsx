"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useDoneDays, usePrefs, useSettings, useToday } from "@/lib/hooks";
import { ACCESSORIES, ACCESSORY_DAYS } from "@/lib/prefs";
import type { Key } from "@/lib/i18n";
import { daysBetween } from "@/lib/dates";
import { falconOutfit } from "@/lib/journey";
import { useI18n } from "@/lib/useI18n";
import { Falcon, type FalconMood } from "../mascot/Falcon";
import { Card, CardTitle } from "../ui";

const MOODS: FalconMood[] = ["happy", "cheer", "proud", "focus", "sleepy", "worried", "idle"];

/** Name your falcon and see him move through his moods. */
export function FalconCard() {
  const { t } = useI18n();
  const router = useRouter();
  const prefs = usePrefs();
  const settings = useSettings();
  const today = useToday();
  const [i, setI] = useState(0);
  const [hop, setHop] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const [mine, setMine] = useState<string | null>(null);
  const doneDays = useDoneDays();
  const active = new Set([...(doneDays?.values() ?? [])].flatMap((s) => [...s])).size;
  const left = settings && today ? daysBetween(today, settings.weddingDate) : 999;
  const name = prefs.falconName.trim() || t("falcon.name");
  return (
    <Card className="overflow-hidden">
      <CardTitle icon="🐱" tone="gold">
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
          <Falcon mood={MOODS[i]} outfit={falconOutfit(left)} size={96} hop={hop} hat={prefs.accessory} />
        </button>
        <p key={name} className="bubble min-w-0 flex-1 text-[0.9062rem] leading-snug font-semibold">
          {t("fal.hi", { name })}
        </p>
      </div>
      <p className="mt-4 mb-1.5 text-[0.8125rem] font-semibold text-ink-3">{t("hat.title")}</p>
      <div className="grid grid-cols-4 gap-2">
        {ACCESSORIES.map((a) => {
          const need = ACCESSORY_DAYS[a];
          const open = active >= need;
          const on = prefs.accessory === a;
          return (
            <button
              key={a}
              type="button"
              disabled={!open}
              aria-pressed={on}
              onClick={() => {
                vibrate(open ? "tick" : "warn");
                void updatePrefs({ accessory: a });
                setHop((h) => h + 1);
              }}
              className={`hat-tile press${on ? " hat-on" : ""}${open ? "" : " hat-locked"}`}
            >
              <Falcon mood="idle" size={44} hat={a} />
              <span className="text-[0.6875rem] font-bold">{open ? t(`hat.${a}` as Key) : t("hat.lock", { n: need - active })}</span>
            </button>
          );
        })}
      </div>
      <label className="mt-4 block">
        <span className="mb-1 block text-[0.8125rem] font-semibold text-ink-3">{t("fal.name")}</span>
        <input dir="auto"
          value={draft ?? prefs.falconName}
          onChange={(e) => setDraft(e.target.value.slice(0, 20))}
          onBlur={() => {
            if (draft == null) return;
            void updatePrefs({ falconName: draft.trim() });
            setDraft(null);
          }}
          placeholder={t("falcon.name")}
          className="min-h-12 w-full rounded-xl border border-line bg-sunken px-3 text-[1rem] font-semibold"
        />
      </label>
      <label className="mt-3 block">
        <span className="mb-1 block text-[0.8125rem] font-semibold text-ink-3">{t("fal.myName")}</span>
        <input dir="auto"
          value={mine ?? prefs.myName}
          onChange={(e) => setMine(e.target.value.slice(0, 24))}
          onBlur={() => {
            if (mine == null) return;
            void updatePrefs({ myName: mine.trim() });
            setMine(null);
          }}
          placeholder={t("fal.myNamePh")}
          autoComplete="given-name"
          className="min-h-12 w-full rounded-xl border border-line bg-sunken px-3 text-[1rem] font-semibold"
        />
      </label>
      <button
        type="button"
        className="press mt-3 text-[0.8438rem] font-semibold text-gold"
        onClick={async () => {
          vibrate("tap");
          await updatePrefs((p) => ({ seen: p.seen.filter((s) => s !== "welcome") }));
          router.push("/day");
        }}
      >
        {t("fal.again", { name: prefs.falconName.trim() || t("falcon.name") })}
      </button>
    </Card>
  );
}
