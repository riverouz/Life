"use client";

import Link from "next/link";
import { updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { usePrefs, useSettings, useToday } from "@/lib/hooks";
import { daysBetween } from "@/lib/dates";
import { isFinalWeek } from "@/lib/journey";
import type { Key } from "@/lib/i18n";
import type { Prefs } from "@/lib/prefs";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

type Flag = "ramadan" | "travel" | "quiet";
const FLAGS: { id: Flag; emoji: string; bg: string }[] = [
  { id: "ramadan", emoji: "🌙", bg: "linear-gradient(140deg,#3b2a8a,#0e4f5c)" },
  { id: "travel", emoji: "✈️", bg: "linear-gradient(140deg,#0e6f8a,#16305e)" },
  { id: "quiet", emoji: "🤫", bg: "linear-gradient(140deg,#4a4163,#1a1726)" },
];

/** Ways the whole app changes its behaviour for a while. Each one is a single tap. */
export function ModesCard() {
  const { t } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const today = useToday();
  const left = settings && today ? daysBetween(today, settings.weddingDate) : 999;
  const finalOn = isFinalWeek(left, prefs.finalWeek);
  const flip = (id: Flag) => {
    vibrate("confirm");
    void updatePrefs((p) => ({ [id]: !p[id] }) as Partial<Prefs>);
  };
  return (
    <Card>
      <CardTitle icon="🎚️" tone="mind" sub={t("mode.sub")}>
        {t("mode.title")}
      </CardTitle>
      <div className="grid grid-cols-2 gap-2">
        {FLAGS.map((f) => {
          const on = prefs[f.id];
          return (
            <button
              key={f.id}
              role="switch"
              aria-checked={on}
              onClick={() => flip(f.id)}
              className={`mode-tile press ${on ? "mode-on" : ""}`}
              style={on ? { background: f.bg } : undefined}
            >
              <span className="flex items-start justify-between">
                <span className="text-3xl" aria-hidden>{f.emoji}</span>
                <span className={`mode-dot ${on ? "on" : ""}`} aria-hidden />
              </span>
              <span className="block text-start">
                <span className="block text-[15px] leading-tight font-bold">{t(`mode.${f.id}` as Key)}</span>
                <span className={`block text-[12px] leading-snug ${on ? "text-white/75" : "text-ink-3"}`}>{t(`mode.${f.id}.sub` as Key)}</span>
              </span>
            </button>
          );
        })}
        <div className={`mode-tile ${finalOn ? "mode-on" : ""}`} style={finalOn ? { background: "linear-gradient(140deg,#8a6114,#2a1f63)" } : undefined}>
          <span className="flex items-start justify-between">
            <span className="text-3xl" aria-hidden>🤵</span>
            <span className={`mode-dot ${finalOn ? "on" : ""}`} aria-hidden />
          </span>
          <span className="block text-start">
            <span className="block text-[15px] leading-tight font-bold">{t("mode.final")}</span>
            <span className="mt-1.5 flex gap-1">
              {(["auto", "on", "off"] as const).map((v) => (
                <button
                  key={v}
                  aria-pressed={prefs.finalWeek === v}
                  onClick={() => {
                    vibrate("tick");
                    void updatePrefs({ finalWeek: v });
                  }}
                  className={`press flex-1 rounded-lg py-1 text-[11.5px] font-bold ${
                    prefs.finalWeek === v ? "bg-white text-[#1b1305]" : finalOn ? "bg-white/15 text-white" : "bg-sunken text-ink-2"
                  }`}
                >
                  {t(`mode.final.${v}` as Key)}
                </button>
              ))}
            </span>
          </span>
        </div>
      </div>
      {prefs.ramadan && (
        <div className="animate-rise mt-3 grid grid-cols-2 gap-2">
          {(["suhoor", "iftar"] as const).map((k) => (
            <label key={k} className="rounded-2xl bg-sunken p-3">
              <span className="block text-[12px] font-semibold text-ink-3">{t(`mode.${k}` as Key)}</span>
              <input
                type="time"
                value={prefs[k]}
                onChange={(e) => e.target.value && void updatePrefs({ [k]: e.target.value } as Partial<Prefs>)}
                className="figure w-full bg-transparent text-xl"
              />
            </label>
          ))}
        </div>
      )}
      <p className="mt-3 text-[13px] text-ink-3">{t("mode.finalHint")}</p>
    </Card>
  );
}

/** Small chips on Today saying which modes are on, so the list's changes make sense. */
export function ModeChips() {
  const { t } = useI18n();
  const prefs = usePrefs();
  const on = FLAGS.filter((f) => prefs[f.id]);
  if (!on.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {on.map((f) => (
        <Link key={f.id} href="/settings" className="glass-chip press rounded-full px-3 py-1 text-[12.5px] font-semibold">
          {f.emoji} {t(`mode.${f.id}.on` as Key)}
        </Link>
      ))}
    </div>
  );
}
