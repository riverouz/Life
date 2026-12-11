"use client";

import { useState } from "react";
import { deleteWaist, deleteWeight, getSettings, logWaist, logWeight } from "@/lib/actions";
import { kgMilestone } from "@/lib/celebrate";
import { db } from "@/lib/db";
import { falconReact } from "@/lib/mascot";
import { toast } from "@/lib/toast";
import { formatDay, type Day } from "@/lib/dates";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "./Icon";
import { Button, Sheet, vibrate } from "./ui";
import { readNum } from "@/lib/num";

/** Pre-filled with your last weight; nudge with ± or type. One tap to save. */
export function WeightSheet({
  open,
  onClose,
  day,
  initialKg,
  initialWaist = null,
  showWaist = true,
  canDelete = false,
}: {
  open: boolean;
  onClose: () => void;
  day: Day;
  initialKg: number;
  initialWaist?: number | null;
  showWaist?: boolean;
  canDelete?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={t("wt.sheet", { date: formatDay(day, { day: "numeric", month: "short" }) })}>
      <WeightForm key={`${day}-${initialKg}-${initialWaist ?? ""}`} day={day} initialKg={initialKg} initialWaist={initialWaist} showWaist={showWaist} onDone={onClose} canDelete={canDelete} />
    </Sheet>
  );
}

function WeightForm({
  day,
  initialKg,
  initialWaist,
  showWaist,
  onDone,
  canDelete,
}: {
  day: Day;
  initialKg: number;
  initialWaist: number | null;
  showWaist: boolean;
  onDone: () => void;
  canDelete: boolean;
}) {
  const { t } = useI18n();
  const [text, setText] = useState(initialKg.toFixed(1));
  const [waistText, setWaistText] = useState(initialWaist != null ? String(initialWaist) : "");
  const kg = readNum(text);
  const valid = Number.isFinite(kg) && kg >= 20 && kg <= 400;

  const nudge = (d: number) => {
    vibrate("tick");
    const base = Number.isFinite(kg) ? kg : initialKg;
    setText((Math.round((base + d) * 10) / 10).toFixed(1));
  };

  const waist = readNum(waistText);
  const waistOk = waistText.trim() === "" || (Number.isFinite(waist) && waist >= 40 && waist <= 200);

  const save = async () => {
    if (!valid || !waistOk) return;
    const [settings, prior] = await Promise.all([getSettings(), db.weights.toArray()]);
    const others = prior.filter((w) => !w.deleted && w.day !== day).map((w) => w.weightKg);
    const win = kgMilestone(settings.startWeightKg, others.length ? Math.min(...others) : null, kg, settings.goalWeightKg);
    await logWeight(day, kg);
    if (win) {
      falconReact("all");
      toast(win.kind === "goal" ? "🏆" : "🎉", win.kind === "goal" ? t("kgwin.goal") : t("kgwin.five", { n: win.down }), 4200);
    }
    if (showWaist) {
      if (waistText.trim() === "") {
        if (initialWaist != null) await deleteWaist(day);
      } else await logWaist(day, waist);
    }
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
        <button type="button" onClick={() => nudge(-0.1)} aria-label={t("wt.minus")} className="grid size-16 shrink-0 place-items-center rounded-2xl bg-sunken press">
          <Icon name="minus" className="size-6" />
        </button>
        <label className="flex flex-1 items-baseline justify-center gap-1">
          <span className="sr-only">{t("wt.aria")}</span>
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
        <button type="button" onClick={() => nudge(0.1)} aria-label={t("wt.plus")} className="grid size-16 shrink-0 place-items-center rounded-2xl bg-sunken press">
          <Icon name="plus" className="size-6" />
        </button>
      </div>
      {!valid && <p className="text-center text-sm text-rose">{t("wt.bad")}</p>}
      <p className="text-center text-sm text-ink-3">{t("wt.fair")}</p>
      {showWaist && (
        <label className="block">
          <span className="text-sm font-semibold text-ink-2">{t("waist.label")}</span>
          <span className="mt-1 flex items-center gap-2">
            <input
              inputMode="decimal"
              value={waistText}
              placeholder="—"
              onChange={(e) => setWaistText(e.target.value)}
              className="figure min-h-12 w-full rounded-2xl bg-sunken px-4 text-2xl font-bold outline-none"
            />
            <span className="font-semibold text-ink-2">{t("unit.cm")}</span>
          </span>
          <span className="mt-1 block text-sm text-ink-3">{t("waist.hint")}</span>
          {!waistOk && <span className="mt-1 block text-sm text-rose">{t("waist.bad")}</span>}
        </label>
      )}
      <Button type="submit" disabled={!valid || !waistOk} className="w-full text-lg">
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
