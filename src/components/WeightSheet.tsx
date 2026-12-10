"use client";

import { useState } from "react";
import { deleteWeight, logWeight } from "@/lib/actions";
import { formatDay, type Day } from "@/lib/dates";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "./Icon";
import { Button, Sheet, vibrate } from "./ui";

/** Pre-filled with your last weight; nudge with ± or type. One tap to save. */
export function WeightSheet({
  open,
  onClose,
  day,
  initialKg,
  canDelete = false,
}: {
  open: boolean;
  onClose: () => void;
  day: Day;
  initialKg: number;
  canDelete?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={t("wt.sheet", { date: formatDay(day, { day: "numeric", month: "short" }) })}>
      <WeightForm key={`${day}-${initialKg}`} day={day} initialKg={initialKg} onDone={onClose} canDelete={canDelete} />
    </Sheet>
  );
}

function WeightForm({ day, initialKg, onDone, canDelete }: { day: Day; initialKg: number; onDone: () => void; canDelete: boolean }) {
  const { t } = useI18n();
  const [text, setText] = useState(initialKg.toFixed(1));
  const kg = Number(text.replace(",", "."));
  const valid = Number.isFinite(kg) && kg >= 20 && kg <= 400;

  const nudge = (d: number) => {
    vibrate("tick");
    const base = Number.isFinite(kg) ? kg : initialKg;
    setText((Math.round((base + d) * 10) / 10).toFixed(1));
  };

  const save = async () => {
    if (!valid) return;
    await logWeight(day, kg);
    vibrate("confirm");
    onDone();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-5"
    >
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => nudge(-0.1)} aria-label={t("wt.minus")} className="press grid size-16 shrink-0 place-items-center rounded-2xl bg-sunken">
          <Icon name="minus" className="size-6" />
        </button>
        <label className="flex flex-1 items-baseline justify-center gap-1">
          <span className="sr-only">{t("wt.sr")}</span>
          <input
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.target.select()}
            className="figure w-32 bg-transparent text-center text-5xl font-bold outline-none"
            style={{ fontSize: 48 }}
          />
          <span className="text-xl font-semibold text-ink-2">{t("unit.kg")}</span>
        </label>
        <button type="button" onClick={() => nudge(0.1)} aria-label={t("wt.plus")} className="press grid size-16 shrink-0 place-items-center rounded-2xl bg-sunken">
          <Icon name="plus" className="size-6" />
        </button>
      </div>
      {!valid && <p className="text-center text-sm text-rose">{t("wt.bad")}</p>}
      <p className="text-center text-sm text-ink-3">{t("wt.fair")}</p>
      <Button type="submit" disabled={!valid} className="w-full text-lg">
        {t("wt.save")}
      </Button>
      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={async () => {
            await deleteWeight(day);
            onDone();
          }}
        >
          <Icon name="trash" /> {t("wt.delete")}
        </Button>
      )}
    </form>
  );
}
