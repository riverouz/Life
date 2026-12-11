"use client";
/* eslint-disable @next/next/no-img-element -- local blob URLs */

import { useRef, useState } from "react";
import { MEAL_SLOTS, type MealSlot, type Photo } from "@/lib/db";
import type { Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { addPhoto, removePhoto, useBlobUrl, usePhotos } from "@/lib/photos";
import { useI18n } from "@/lib/useI18n";

const SLOT_KEY: Record<MealSlot, Key> = { breakfast: "meals.breakfast", lunch: "meals.lunch", dinner: "meals.dinner" };

function Tile({ slot, photo, onPick }: { slot: MealSlot; photo?: Photo; onPick: () => void }) {
  const { t } = useI18n();
  const url = useBlobUrl(photo?.blob);
  return (
    <button onClick={onPick} className="press relative grid aspect-square place-items-center overflow-hidden rounded-2xl border border-dashed border-line bg-sunken">
      {url ? <img src={url} alt="" className="absolute inset-0 size-full object-cover" /> : <span className="text-2xl" aria-hidden>📷</span>}
      <span className={`absolute inset-x-0 bottom-0 px-1 py-1 text-center text-[11px] font-bold ${url ? "bg-black/55 text-white" : "text-ink-3"}`}>{t(SLOT_KEY[slot])}</span>
    </button>
  );
}

/** A photo per meal. No calorie maths: just an honest look back at what the plate held. */
export function MealPhotos({ day }: { day: Day }) {
  const { t } = useI18n();
  const photos = usePhotos("meal");
  const input = useRef<HTMLInputElement>(null);
  const [slot, setSlot] = useState<MealSlot>("breakfast");
  const todays = (photos ?? []).filter((p) => p.day === day);
  const bySlot = new Map(todays.map((p) => [p.tag, p]));
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-sm font-semibold text-ink-2">{t("mealPhoto.title")}</p>
      <div className="grid grid-cols-3 gap-2">
        {MEAL_SLOTS.map((s) => (
          <Tile
            key={s}
            slot={s}
            photo={bySlot.get(s)}
            onPick={() => {
              const had = bySlot.get(s);
              if (had && !window.confirm(t("mealPhoto.replace"))) return;
              setSlot(s);
              input.current?.click();
            }}
          />
        ))}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const had = bySlot.get(slot);
          await addPhoto("meal", day, slot, file);
          if (had) await removePhoto(had.id);
          vibrate("confirm");
          e.target.value = "";
        }}
      />
      <p className="mt-1.5 text-[12px] text-ink-3">{t("mealPhoto.hint")}</p>
    </div>
  );
}
