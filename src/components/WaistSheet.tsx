"use client";

import { useState } from "react";
import { deleteWaist, logWaist } from "@/lib/actions";
import { formatDay, type Day } from "@/lib/dates";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "./Icon";
import { Button, Sheet, vibrate } from "./ui";

/** Pre-filled with the last tape reading. Nudge by half a centimetre, then save. */
export function WaistSheet({
  open,
  onClose,
  day,
  initialCm,
  canDelete = false,
}: {
  open: boolean;
  onClose: () => void;
  day: Day;
  initialCm: number;
  canDelete?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={t("waist.sheet", { date: formatDay(day, { day: "numeric", month: "short" }) })}>
      <WaistForm key={`${day}-${initialCm}`} day={day} initialCm={initialCm} onDone={onClose} canDelete={canDelete} />
    </Sheet>
  );
}

function WaistForm({ day, initialCm, onDone, canDelete }: { day: Day; initialCm: number; onDone: () => void; canDelete: boolean }) {
  const { t } = useI18n();
  const [text, setText] = useState(initialCm.toFixed(1));
  const cm = Number(text.replace(",", "."));
  const valid = Number.isFinite(cm) && cm >= 40 && cm <= 200;

  const nudge = (d: number) => {
    vibrate("tick");
    const base = Number.isFinite(cm) ? cm : initialCm;
    setText((Math.round((base + d) * 10) / 10).toFixed(1));
  };

  const save = async () => {
    if (!valid) return;
    await logWaist(day, cm);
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
        <button type="button" onClick={() => nudge(-0.5)} aria-label={t("waist.minus")} className="press grid size-16 shrink-0 place-items-center rounded-2xl bg-sunken">
          <Icon name="minus" className="size-6" />
        </button>
        <label className="flex flex-1 items-baseline justify-center gap-1">
          <span className="sr-only">{t("waist.sr")}</span>
          <input
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.target.select()}
            className="figure w-32 bg-transparent text-center text-5xl font-bold outline-none"
            style={{ fontSize: 48 }}
          />
          <span className="text-xl font-semibold text-ink-2">{t("unit.cm")}</span>
        </label>
        <button type="button" onClick={() => nudge(0.5)} aria-label={t("waist.plus")} className="press grid size-16 shrink-0 place-items-center rounded-2xl bg-sunken">
          <Icon name="plus" className="size-6" />
        </button>
      </div>
      {!valid && <p className="text-center text-sm text-rose">{t("waist.bad")}</p>}
      <p className="text-center text-sm text-ink-3">{t("waist.fair")}</p>
      <Button type="submit" disabled={!valid} className="w-full text-lg">
        {t("wt.save")}
      </Button>
      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={async () => {
            await deleteWaist(day);
            onDone();
          }}
        >
          <Icon name="trash" /> {t("waist.delete")}
        </Button>
      )}
    </form>
  );
}
