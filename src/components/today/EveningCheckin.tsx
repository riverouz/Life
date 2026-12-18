"use client";

import { useState } from "react";
import { setMeal, setMood, toggleHabit } from "@/lib/actions";
import type { Day } from "@/lib/dates";
import { type MealQuality, type MealSlot, type Mood } from "@/lib/db";
import { putEntry } from "@/lib/entries";
import { eveningSteps, openMeals, type EveningInput, type EveningStep } from "@/lib/evening";
import { MOOD_KEYS, type Key } from "@/lib/i18n";
import { MOODS } from "@/lib/insights";
import { JOURNAL_KIND, JOURNAL_MAX, journalId } from "@/lib/journal";
import { setSkipped } from "@/lib/meals";
import { useI18n } from "@/lib/useI18n";
import { Button, Sheet, vibrate } from "../ui";

export interface OpenSupp {
  id: string;
  emoji: string;
  title: string;
}

const SLOT_KEY: Record<MealSlot, Key> = { breakfast: "meals.breakfast", lunch: "meals.lunch", dinner: "meals.dinner" };
const MEAL_PICKS: { q: MealQuality | "skip"; emoji: string; label: Key }[] = [
  { q: "healthy", emoji: "🥗", label: "meals.healthy" },
  { q: "ok", emoji: "🙂", label: "meals.ok" },
  { q: "bad", emoji: "🍔", label: "meals.bad" },
  { q: "skip", emoji: "⏭️", label: "meals.skipped" },
];

/**
 * One short flow at night for what the watch can't see. The steps are fixed when it opens,
 * so answering one never makes the next one vanish under your thumb.
 */
export function EveningCheckin({ open, onClose, day, input, supps }: { open: boolean; onClose: () => void; day: Day; input: EveningInput; supps: OpenSupp[] }) {
  return (
    <Sheet open={open} onClose={onClose} title="">
      {open && <Flow key={day} day={day} input={input} supps={supps} onClose={onClose} />}
    </Sheet>
  );
}

function Flow({ day, input, supps, onClose }: { day: Day; input: EveningInput; supps: OpenSupp[]; onClose: () => void }) {
  const { t } = useI18n();
  const [steps] = useState<EveningStep[]>(() => eveningSteps(input));
  const [meals] = useState<MealSlot[]>(() => openMeals(input));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<Partial<Record<MealSlot, MealQuality | "skip">>>({});
  const [took, setTook] = useState<Set<string>>(new Set());
  const [line, setLine] = useState("");
  const step = steps[at] as EveningStep | undefined;
  const next = () => setAt((n) => n + 1);

  const done = (
    <div className="py-6 text-center">
      <p className="text-4xl" aria-hidden>
        🌙
      </p>
      <p className="mt-3 text-[1.125rem] font-extrabold">{t(steps.length ? "eve.done" : "eve.nothing")}</p>
      <Button className="mt-5 w-full" onClick={onClose}>
        {t("sheet.done")}
      </Button>
    </div>
  );
  if (!step) return done;

  return (
    <div>
      <div className="mb-4 flex items-center gap-1.5" aria-hidden>
        {steps.map((s, i) => (
          <i key={s} className={`h-1.5 flex-1 rounded-full ${i <= at ? "bg-accent" : "bg-sunken"}`} />
        ))}
      </div>

      {step === "mood" && (
        <>
          <h2 className="mb-3 text-[1.125rem] font-extrabold">{t("eve.mood")}</h2>
          <div className="grid grid-cols-5 gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m.value}
                type="button"
                className="press flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-2xl bg-sunken"
                onClick={() => {
                  vibrate("tick");
                  void setMood(day, m.value as Mood);
                  next();
                }}
              >
                <span className="text-3xl" aria-hidden>
                  {m.emoji}
                </span>
                <span className="text-xs font-medium text-ink-2">{t(MOOD_KEYS[m.value - 1])}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === "meals" && (
        <>
          <h2 className="mb-3 text-[1.125rem] font-extrabold">{t("eve.meals")}</h2>
          <ul className="space-y-3">
            {meals.map((slot) => (
              <li key={slot} className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-[0.875rem] font-semibold">{t(SLOT_KEY[slot])}</span>
                <div className="grid flex-1 grid-cols-4 gap-1.5">
                  {MEAL_PICKS.map((o) => {
                    const on = picked[slot] === o.q;
                    return (
                      <button
                        key={o.q}
                        type="button"
                        aria-pressed={on}
                        aria-label={`${t(SLOT_KEY[slot])}: ${t(o.label)}`}
                        className={`press flex min-h-12 flex-col items-center justify-center rounded-xl ${on ? "bg-accent-soft ring-2 ring-accent" : "bg-sunken"}`}
                        onClick={async () => {
                          vibrate("tick");
                          const was = picked[slot];
                          setPicked((p) => ({ ...p, [slot]: o.q }));
                          if (was === "skip") await setSkipped(day, slot, false);
                          if (o.q === "skip") {
                            await setMeal(day, slot, null);
                            await setSkipped(day, slot, true);
                          } else await setMeal(day, slot, o.q);
                        }}
                      >
                        <span className="text-lg leading-none" aria-hidden>
                          {o.emoji}
                        </span>
                        <span className="mt-0.5 text-[0.6875rem] font-medium text-ink-2">{t(o.label)}</span>
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
          <Button className="mt-4 w-full" onClick={next}>
            {t("eve.next")}
          </Button>
        </>
      )}

      {step === "supps" && (
        <>
          <h2 className="mb-3 text-[1.125rem] font-extrabold">{t("eve.supps")}</h2>
          <div className="flex flex-wrap gap-2">
            {supps.map((s) => {
              const on = took.has(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  className="supp-chip press"
                  data-on={on ? "1" : "0"}
                  onClick={async () => {
                    vibrate("tick");
                    setTook((x) => {
                      const n = new Set(x);
                      if (on) n.delete(s.id);
                      else n.add(s.id);
                      return n;
                    });
                    await toggleHabit(s.id, day);
                  }}
                >
                  <span aria-hidden>{on ? "✓" : s.emoji}</span>
                  <bdi>{s.title}</bdi>
                </button>
              );
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              variant="soft"
              onClick={async () => {
                vibrate("done");
                for (const s of supps) if (!took.has(s.id)) await toggleHabit(s.id, day);
                next();
              }}
            >
              {t("eve.tookAll")}
            </Button>
            <Button onClick={next}>{t("eve.next")}</Button>
          </div>
        </>
      )}

      {step === "journal" && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const v = line.trim();
            if (v) {
              vibrate("confirm");
              await putEntry({ id: journalId(day), kind: JOURNAL_KIND, day, data: { mood: input.mood, tags: [], text: v.slice(0, JOURNAL_MAX) } });
            }
            next();
          }}
        >
          <h2 className="mb-3 text-[1.125rem] font-extrabold">{t("eve.journal")}</h2>
          <input
            dir="auto"
            value={line}
            maxLength={280}
            onChange={(e) => setLine(e.target.value)}
            placeholder={t("eve.journalPh")}
            aria-label={t("eve.journal")}
            className="min-h-12 w-full rounded-2xl border border-line bg-sunken px-4 text-base outline-none focus:border-mind"
          />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button type="button" variant="soft" onClick={next}>
              {t("eve.skip")}
            </Button>
            <Button type="submit">{t("sheet.save")}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
