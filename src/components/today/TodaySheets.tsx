"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { getSettings, setMeal, setMood, setSleep, updateSettings } from "@/lib/actions";
import { addDays, DEFAULT_TZ, formatDay, todayIn } from "@/lib/dates";
import { connectHealth, openHealthSettings, syncHealth, useHealth } from "@/lib/healthBridge";
import { dayIsAway } from "@/lib/streaks";
import { toast } from "@/lib/toast";
import { MealPhotos } from "./MealPhotos";
import { putEntry, removeEntry } from "@/lib/entries";
import { useEntries } from "@/lib/hooks";
import { JOURNAL_KIND, JOURNAL_MAX, journalId, promptFor } from "@/lib/journal";
import { falconReact } from "@/lib/mascot";
import { DrinkButtons, EnergyPicker, GratitudeField } from "../care/Cards";
import { MEAL_SLOTS, type MealQuality, type MealSlot, type Mood } from "@/lib/db";
import type { Day } from "@/lib/dates";
import { MOOD_KEYS, type Key } from "@/lib/i18n";
import { MOODS } from "@/lib/insights";
import { copyMeals, setSkipped, mealFavs, mealHistory, mealPicks, repeatable, saveMealFavs, setMealName, slotStates, toggleFav, type MealPick } from "@/lib/meals";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Button, Sheet, SheetLink, vibrate } from "../ui";

// The check-in pieces of Today, each in its own sheet so the list stays a list.

export type TodaySheet = "sleep" | "mood" | "note" | "meals" | null;

/** Close after a tap, but late enough to see the choice light up. */
const CLOSE_AFTER_MS = 280;

const SLEEP = [
  { hours: 4, label: "<5" },
  { hours: 5, label: "5" },
  { hours: 6, label: "6" },
  { hours: 7, label: "7" },
  { hours: 8, label: "8" },
  { hours: 9, label: "9+" },
];

export function SleepSheet({
  open,
  onClose,
  day,
  sleep,
  fromWatch,
  tz,
}: {
  open: boolean;
  onClose: () => void;
  day: Day;
  sleep: number | null;
  /** The hours came from the watch, so they can be 6.75 rather than a button's 7. */
  fromWatch: boolean;
  /** For reading the watch from here. */
  tz?: string;
}) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={t("check.sleep")}>
      {sleep == null && <SleepFromWatch tz={tz || DEFAULT_TZ} />}
      <p className="mb-3 text-[0.9375rem] text-ink-2">{t("check.hours")}</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("check.sleep")}>
        {SLEEP.map((s) => {
          // Watch values aren't whole hours: light up the nearest button.
          const on = sleep != null && Math.min(9, Math.max(4, Math.round(sleep))) === s.hours;
          return (
            <button
              key={s.hours}
              aria-pressed={on}
              aria-label={s.label === "<5" ? t("sleep.under") : s.label === "9+" ? t("sleep.over") : t("sleep.n", { n: s.label })}
              onClick={() => {
                vibrate();
                const next = on ? null : s.hours;
                void setSleep(day, next);
                offerUndo(next == null ? t("undo.sleepClear") : t("undo.sleep"), async () => {
                  await setSleep(day, sleep);
                });
                if (next != null) window.setTimeout(onClose, CLOSE_AFTER_MS);
              }}
              className={`tabular min-h-16 rounded-2xl text-xl font-bold press ${on ? "bg-accent text-accent-ink" : "bg-sunken text-ink"}`}
            >
              {s.label}
            </button>
          );
        })}
      </div>
      {fromWatch && sleep != null && (
        <p className="tabular mt-3 text-sm text-ink-2">{t("watch.fromWatch", { h: Math.floor(sleep), m: Math.round((sleep % 1) * 60) })}</p>
      )}
    </Sheet>
  );
}

/**
 * Android app only: the watch can fill last night in, so offer that before the buttons.
 * Not connected yet: one tap asks Health Connect. Connected: say what's missing and let
 * them read again. Tapping an hour below always works as the fallback.
 */
function SleepFromWatch({ tz }: { tz: string }) {
  const { t } = useI18n();
  const h = useHealth();
  const [busy, setBusy] = useState(false);
  if (!h.native || h.available === false) return null;
  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await job();
    } finally {
      setBusy(false);
    }
  };

  let body: string;
  let action: { label: string; go: () => Promise<unknown> };
  if (!h.connected) {
    body = t("sleep.watchHow");
    action = { label: busy ? t("watch.connecting") : t("sleep.watchConnect"), go: () => connectHealth(tz) };
  } else if (h.denied.includes("sleep")) {
    body = t("sleep.watchDenied");
    action = { label: t("watch.manage"), go: openHealthSettings };
  } else {
    const seen = h.sleepSeen;
    body = !seen
      ? t("sleep.watchWaiting")
      : seen.error
        ? t("sleep.watchError", { err: seen.error })
        : seen.sessions === 0
          ? t("sleep.watchNone")
          : t("sleep.watchLatest", { when: formatDay(todayIn(tz, new Date(seen.latestEnd!)) as Day, { weekday: "long", day: "numeric", month: "short" }) });
    action = { label: h.syncing || busy ? t("watch.syncing") : t("sleep.watchCheck"), go: () => syncHealth(tz, { force: true }) };
  }
  return (
    <div className="mb-4 rounded-2xl bg-sunken p-4">
      <p className="text-[0.9375rem] text-ink-2">⌚ {body}</p>
      <Button variant={h.connected ? "soft" : "primary"} className="mt-3 w-full" disabled={busy || h.syncing} onClick={() => void run(action.go)}>
        {action.label}
      </Button>
      {h.error && <p className="mt-2 text-sm text-ink-3">{h.error}</p>}
    </div>
  );
}

export function MoodSheet({ open, onClose, day, mood }: { open: boolean; onClose: () => void; day: Day; mood: Mood | null }) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={t("check.mood")}>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={t("check.mood")}>
        {MOODS.map((m) => {
          const on = mood === m.value;
          return (
            <button
              key={m.value}
              aria-pressed={on}
              onClick={() => {
                vibrate();
                const next = on ? null : m.value;
                void setMood(day, next);
                offerUndo(next == null ? t("undo.moodClear") : t("undo.mood"), async () => {
                  await setMood(day, mood);
                });
              }}
              className={`flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-2xl press ${on ? "bg-accent-soft ring-2 ring-accent" : "bg-sunken"}`}
            >
              <span className={`text-3xl ${on ? "animate-pop scale-110" : ""}`} aria-hidden>
                {m.emoji}
              </span>
              <span className="text-xs font-medium text-ink-2">{t(MOOD_KEYS[m.value - 1])}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-4">
        <EnergyPicker today={day} />
      </div>
      {mood != null && (
        <>
          <p className={`mt-3 rounded-2xl px-3 py-2.5 text-[0.9375rem] ${mood <= 2 ? "bg-warm-soft text-ink" : "text-ink-2"}`} aria-live="polite">
            {mood <= 2 ? t("check.rough") : mood === 3 ? t("check.ok") : t("check.good")}
          </p>
          {mood <= 2 && (
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  ["🫁", "help.breathe", "calm"],
                  ["✍️", "help.write", "calm"],
                  ["🎧", "help.sounds", "calm"],
                ] as const
              ).map(([emoji, key, seg]) => (
                <SheetLink
                  key={key}
                  href="/plan"
                  onLeave={() => {
                    try {
                      sessionStorage.setItem("seg-plan", seg);
                    } catch {}
                    onClose();
                  }}
                  className="press flex flex-col items-center gap-1 rounded-2xl bg-sunken px-2 py-2.5 text-center text-[0.7812rem] font-semibold"
                >
                  <span className="text-xl" aria-hidden>
                    {emoji}
                  </span>
                  {t(key)}
                </SheetLink>
              ))}
            </div>
          )}
          {mood <= 2 && (
            <button
              type="button"
              className="press mt-2 flex w-full items-center gap-3 rounded-2xl bg-sunken px-3 py-2.5 text-start"
              onClick={async () => {
                vibrate("tap");
                const s = await getSettings();
                if (dayIsAway(day, s.awayFrom, s.awayUntil)) toast("🤒", t("sick.done"), 3600);
                else if (s.awayUntil && s.awayUntil > day) toast("🧳", t("sick.planned"), 4200); // time away already planned: leave it
                else {
                  await updateSettings({ awayFrom: day, awayUntil: addDays(day, 1) });
                  toast("🤒", t("sick.done"), 3600);
                }
                onClose();
              }}
            >
              <span className="text-xl" aria-hidden>🤒</span>
              <span className="min-w-0">
                <span className="block text-[0.875rem] font-bold">{t("sick.title")}</span>
                <span className="block text-[0.7812rem] text-ink-2">{t("sick.sub")}</span>
              </span>
            </button>
          )}
          <Button className="mt-3 w-full" onClick={onClose}>
            {t("sheet.done")}
          </Button>
        </>
      )}
    </Sheet>
  );
}

/** The journal: one page a day, as long as you like, with today's mood beside it. */
export function JournalSheet({ open, onClose, day, mood, note }: { open: boolean; onClose: () => void; day: Day; mood: Mood | null; note: string }) {
  const { t } = useI18n();
  const entries = useEntries(JOURNAL_KIND);
  const mine = entries?.find((e) => e.id === journalId(day));
  // An older one-line day note carries over as the start of today's page.
  const saved = mine ? String(mine.data.text ?? "") : note;
  return (
    <Sheet open={open} onClose={onClose} title={t("jr.title")}>
      {entries && <JournalForm key={`${day}:${saved}`} day={day} saved={saved} mood={mood} had={!!mine} onDone={onClose} />}
      <div className="mt-5 border-t border-line pt-4">
        <GratitudeField today={day} />
      </div>
    </Sheet>
  );
}

function JournalForm({ day, saved, mood, had, onDone }: { day: Day; saved: string; mood: Mood | null; had: boolean; onDone: () => void }) {
  const { t } = useI18n();
  const [text, setText] = useState(saved);
  const [shift, setShift] = useState(0);
  const m = mood ? MOODS[mood - 1] : null;
  const save = async () => {
    const v = text.trim();
    if (v === saved.trim() && (had || !v)) return;
    const id = journalId(day);
    if (!v) {
      if (!had) return;
      const before = saved;
      await removeEntry(id);
      offerUndo(t("jr.cleared"), async () => {
        await putEntry({ id, kind: JOURNAL_KIND, day, data: { mood, tags: [], text: before } });
      });
      return;
    }
    vibrate("confirm");
    falconReact("log");
    await putEntry({ id, kind: JOURNAL_KIND, day, data: { mood, tags: [], text: v.slice(0, JOURNAL_MAX) } });
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
        onDone();
      }}
      className="space-y-3"
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-[0.9375rem] leading-snug font-semibold text-ink-2">{t(promptFor(day, shift))}</p>
        <button
          type="button"
          onClick={() => setShift((n) => n + 1)}
          aria-label={t("jr.another")}
          className="press grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-ink-3"
        >
          <span aria-hidden>↻</span>
        </button>
      </div>
      <textarea
        dir="auto"
        value={text}
        maxLength={JOURNAL_MAX}
        rows={7}
        autoFocus
        aria-label={t("jr.title")}
        placeholder={t("jr.ph")}
        onChange={(e) => setText(e.target.value)}
        className="w-full resize-none rounded-2xl border border-line bg-sunken px-4 py-3 text-base leading-relaxed outline-none focus:border-mind"
      />
      <div className="flex items-center justify-between gap-2 text-[0.8125rem] text-ink-3">
        <span>{m ? t("jr.mood", { mood: `${m.emoji} ${t(MOOD_KEYS[m.value - 1])}` }) : t("jr.noMood")}</span>
        {text.length > JOURNAL_MAX - 500 && <span className="tabular-nums">{JOURNAL_MAX - text.length}</span>}
      </div>
      <Button type="submit" className="w-full">
        {t("sheet.save")}
      </Button>
    </form>
  );
}

const MEAL_OPTIONS: { q: MealQuality; emoji: string; label: Key; on: string }[] = [
  { q: "healthy", emoji: "🥗", label: "meals.healthy", on: "bg-accent-soft ring-2 ring-accent" },
  { q: "ok", emoji: "🙂", label: "meals.ok", on: "bg-card ring-2 ring-ink-3" },
  { q: "bad", emoji: "🍔", label: "meals.bad", on: "bg-warm-soft ring-2 ring-warm" },
];
const SLOT_KEY: Record<MealSlot, Key> = { breakfast: "meals.breakfast", lunch: "meals.lunch", dinner: "meals.dinner" };

export function MealsSheet({
  open,
  onClose,
  day,
  meals,
  skipped = [],
}: {
  open: boolean;
  onClose: () => void;
  day: Day;
  meals: Partial<Record<MealSlot, MealQuality | null>>;
  skipped?: MealSlot[];
}) {
  const { t, lang } = useI18n();
  const healthy = MEAL_SLOTS.filter((s) => meals[s] === "healthy").length;
  const memory = useLiveQuery(
    async () => {
      if (!open) return null;
      const [history, favs, yesterday, today] = await Promise.all([mealHistory(day), mealFavs(), slotStates(addDays(day, -1)), slotStates(day)]);
      return { history, favs, yesterday, today };
    },
    [open, day],
  );
  const again = memory ? repeatable(memory.yesterday, memory.today) : [];
  return (
    <Sheet open={open} onClose={onClose} title={t("meals.title")}>
      {again.length > 0 && memory && (
        <button
          type="button"
          className="press mb-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent-soft font-bold text-accent"
          onClick={async () => {
            vibrate("done");
            const before = memory.today;
            await copyMeals(memory.yesterday, day, again);
            offerUndo(t("meals.repeated"), async () => {
              for (const s of again) {
                await setMeal(day, s, before[s]?.quality ?? null);
                await setMealName(day, s, before[s]?.name ?? null);
              }
            });
          }}
        >
          <span aria-hidden>🔁</span>
          {again.length === MEAL_SLOTS.length ? t("meals.repeat") : t("meals.repeatN", { n: again.map((s) => t(SLOT_KEY[s])).join(lang === "ar" ? "، " : ", ") })}
        </button>
      )}
      <ul className="space-y-3">
        {MEAL_SLOTS.map((slot) => (
          <li key={slot}>
            <div className="flex items-center gap-2">
              <span className="w-16 shrink-0 font-medium">{t(SLOT_KEY[slot])}</span>
              <div className="grid flex-1 grid-cols-4 gap-1.5" role="group" aria-label={t(SLOT_KEY[slot])}>
                {MEAL_OPTIONS.map((o) => {
                  const on = meals[slot] === o.q;
                  return (
                    <button
                      key={o.q}
                      aria-pressed={on}
                      aria-label={`${t(SLOT_KEY[slot])}: ${t(o.label)}`}
                      onClick={async () => {
                        vibrate();
                        const next = on ? null : o.q;
                        const wasSkipped = skipped.includes(slot);
                        if (wasSkipped) await setSkipped(day, slot, false);
                        void setMeal(day, slot, next);
                        offerUndo(next == null ? t("undo.mealClear") : t("undo.meal"), async () => {
                          await setMeal(day, slot, meals[slot] ?? null);
                          if (wasSkipped) await setSkipped(day, slot, true);
                        });
                      }}
                      className={`flex min-h-14 flex-col items-center justify-center rounded-xl press ${on ? o.on : "bg-sunken"}`}
                    >
                      <span className={`text-xl leading-none ${on ? "animate-pop" : ""}`} aria-hidden>
                        {o.emoji}
                      </span>
                      <span className="mt-0.5 text-[0.6875rem] font-medium text-ink-2">{t(o.label)}</span>
                    </button>
                  );
                })}
                <SkipButton day={day} slot={slot} on={skipped.includes(slot)} prev={meals[slot] ?? null} />
              </div>
            </div>
            {memory && !skipped.includes(slot) && (
              <MealName
                day={day}
                slot={slot}
                name={memory.today[slot]?.name ?? null}
                quality={meals[slot] ?? null}
                favs={memory.favs}
                picks={mealPicks(memory.history, memory.favs, slot)}
              />
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-ink-3">{healthy >= 2 ? t("meals.goodDay") : t("meals.hint")}</p>
      <MealPhotos day={day} />
      <div className="mt-5 border-t border-line pt-4">
        <p className="mb-2 text-[0.8125rem] font-semibold text-ink-3">{t("drink.title")}</p>
        <DrinkButtons today={day} />
      </div>
      <Button className="mt-3 w-full" onClick={onClose}>
        {t("sheet.done")}
      </Button>
    </Sheet>
  );
}

/** "Skipped": a meal you didn't eat on purpose, so it never counts against the day. */
function SkipButton({ day, slot, on, prev }: { day: Day; slot: MealSlot; on: boolean; prev: MealQuality | null }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${t(SLOT_KEY[slot])}: ${t("meals.skipped")}`}
      onClick={async () => {
        vibrate();
        await setSkipped(day, slot, !on);
        offerUndo(on ? t("undo.meal") : t("meals.skippedUndo"), async () => {
          await setSkipped(day, slot, on);
          if (!on && prev) await setMeal(day, slot, prev);
        });
      }}
      className={`flex min-h-14 flex-col items-center justify-center rounded-xl press ${on ? "bg-card ring-2 ring-ink-3" : "bg-sunken"}`}
    >
      <span className={`text-xl leading-none ${on ? "animate-pop" : "opacity-70"}`} aria-hidden>
        ⏭️
      </span>
      <span className="mt-0.5 text-[0.6875rem] font-medium text-ink-2">{t("meals.skipped")}</span>
    </button>
  );
}

/** The name under a meal row: your usual meals as one-tap chips, or what you had. */
function MealName({
  day,
  slot,
  name,
  quality,
  favs,
  picks,
}: {
  day: Day;
  slot: MealSlot;
  name: string | null;
  quality: MealQuality | null;
  favs: string[];
  picks: MealPick[];
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const fav = !!name && favs.some((f) => f.toLocaleLowerCase() === name.toLocaleLowerCase());
  const pick = async (p: MealPick) => {
    vibrate("tick");
    setEditing(false);
    const prev = { name, quality };
    await setMealName(day, slot, p.name);
    if (quality == null && p.quality != null) await setMeal(day, slot, p.quality);
    offerUndo(t("undo.meal"), async () => {
      await setMealName(day, slot, prev.name);
      await setMeal(day, slot, prev.quality);
    });
  };
  const save = async () => {
    setEditing(false);
    const v = text.trim();
    if (v === (name ?? "")) return;
    await setMealName(day, slot, v || null);
  };
  const chips = picks.filter((p) => p.name.toLocaleLowerCase() !== name?.toLocaleLowerCase());

  if (editing) {
    return (
      <div className="ms-[4.5rem] mt-2">
        <input
          autoFocus
          value={text}
          maxLength={60}
          enterKeyHint="done"
          placeholder={t("meals.namePh")}
          aria-label={t("meals.what")}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => void save()}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setEditing(false);
          }}
          className="min-h-11 w-full rounded-xl border border-line bg-sunken px-3 text-base outline-none focus:border-accent"
        />
        {chips.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {chips.map((p) => (
              <button key={p.name} type="button" className="meal-chip press" onMouseDown={(e) => e.preventDefault()} onClick={() => void pick(p)}>
                {p.fav && <span aria-hidden>★ </span>}
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  if (name) {
    return (
      <div className="ms-[4.5rem] mt-2 flex items-center gap-1.5">
        <button
          type="button"
          className="meal-chip meal-chip-on press min-w-0 flex-1 truncate text-start"
          aria-label={t("meals.rename", { name })}
          onClick={() => {
            setText(name);
            setEditing(true);
          }}
        >
          <span aria-hidden>🍽️ </span>
          {name}
        </button>
        <button
          type="button"
          aria-pressed={fav}
          aria-label={t(fav ? "meals.unfav" : "meals.fav", { name })}
          className={`press grid size-11 shrink-0 place-items-center rounded-full text-lg ${fav ? "text-gold" : "text-ink-3"}`}
          onClick={async () => {
            vibrate("tick");
            await saveMealFavs(toggleFav(favs, name));
          }}
        >
          <span aria-hidden>{fav ? "★" : "☆"}</span>
        </button>
      </div>
    );
  }
  return (
    <div className="ms-[4.5rem] mt-2 flex flex-wrap gap-1.5">
      {chips.slice(0, 3).map((p) => (
        <button key={p.name} type="button" className="meal-chip press" onClick={() => void pick(p)}>
          {p.fav && <span aria-hidden>★ </span>}
          {p.name}
        </button>
      ))}
      <button
        type="button"
        className="meal-chip meal-chip-add press"
        onClick={() => {
          setText("");
          setEditing(true);
        }}
      >
        + {chips.length ? t("meals.other") : t("meals.what")}
      </button>
    </div>
  );
}
