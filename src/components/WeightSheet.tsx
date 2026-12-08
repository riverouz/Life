"use client";

import { useState } from "react";
import { deleteWeight, logWeight } from "@/lib/actions";
import { formatDay, type Day } from "@/lib/dates";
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
  return (
    <Sheet open={open} onClose={onClose} title={`Weight · ${formatDay(day, { day: "numeric", month: "short" })}`}>
      <WeightForm key={`${day}-${initialKg}`} day={day} initialKg={initialKg} onDone={onClose} canDelete={canDelete} />
    </Sheet>
  );
}

function WeightForm({ day, initialKg, onDone, canDelete }: { day: Day; initialKg: number; onDone: () => void; canDelete: boolean }) {
  const [text, setText] = useState(initialKg.toFixed(1));
  const kg = Number(text.replace(",", "."));
  const valid = Number.isFinite(kg) && kg >= 20 && kg <= 400;

  const nudge = (d: number) => {
    vibrate(8);
    const base = Number.isFinite(kg) ? kg : initialKg;
    setText((Math.round((base + d) * 10) / 10).toFixed(1));
  };

  const save = async () => {
    if (!valid) return;
    await logWeight(day, kg);
    vibrate(20);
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
        <button type="button" onClick={() => nudge(-0.1)} aria-label="Minus 0.1 kg" className="grid size-16 shrink-0 place-items-center rounded-2xl bg-sunken active:scale-95">
          <Icon name="minus" className="size-6" />
        </button>
        <label className="flex flex-1 items-baseline justify-center gap-1">
          <span className="sr-only">Weight in kilograms</span>
          <input
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.target.select()}
            className="tabular w-32 bg-transparent text-center text-5xl font-bold outline-none"
            style={{ fontSize: 48 }}
          />
          <span className="text-xl font-semibold text-ink-2">kg</span>
        </label>
        <button type="button" onClick={() => nudge(0.1)} aria-label="Plus 0.1 kg" className="grid size-16 shrink-0 place-items-center rounded-2xl bg-sunken active:scale-95">
          <Icon name="plus" className="size-6" />
        </button>
      </div>
      {!valid && <p className="text-center text-sm text-rose">Enter a weight between 20 and 400 kg.</p>}
      <p className="text-center text-sm text-ink-3">Same time of day, after the bathroom, before breakfast = the fairest number.</p>
      <Button type="submit" disabled={!valid} className="w-full text-lg">
        Save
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
          <Icon name="trash" /> Delete this entry
        </Button>
      )}
    </form>
  );
}
