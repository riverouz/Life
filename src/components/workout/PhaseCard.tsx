"use client";

import type { Key } from "@/lib/i18n";
import { trainingPhase, type Phase } from "@/lib/phase";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

const STEPS: Exclude<Phase, "after">[] = ["build", "shape", "taper"];

/** Where training stands on the road to the wedding: build, shape, then a safe taper. */
export function PhaseCard({ left, ramadan = false }: { left: number; ramadan?: boolean }) {
  const { t } = useI18n();
  const p = trainingPhase(left);
  const at = STEPS.indexOf(p.phase as (typeof STEPS)[number]);
  return (
    <Card className="st-paper">
      <CardTitle
        icon="🗓️"
        tone="move"
        sub={p.phase === "after" ? undefined : t(p.weeksInPhase === 1 ? "phase.weekLeft" : "phase.weeksLeft", { n: p.weeksInPhase })}
      >
        {t("phase.title")}
      </CardTitle>
      {p.phase !== "after" && (
        <ol className="phase-track mb-3 grid grid-cols-3 gap-1.5" aria-label={t("phase.title")}>
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === at ? "step" : undefined} className={`phase-step rounded-xl px-2 py-2 text-center ${i < at ? "phase-past" : i === at ? "phase-now" : ""}`}>
              <span className="block text-[0.75rem] font-bold">{t(`phase.${s}` as Key)}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-[0.875rem] leading-snug text-ink-2">{t(`phase.${p.phase}.body` as Key)}</p>
      {ramadan && <p className="mt-2 rounded-2xl bg-sunken px-3 py-2 text-[0.8438rem] leading-snug">🌙 {t("phase.ramadan")}</p>}
    </Card>
  );
}
