"use client";
/* eslint-disable @next/next/no-img-element -- pictures already on this phone */
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { setMeal } from "@/lib/actions";
import { addDays, type Day } from "@/lib/dates";
import { MEAL_SLOTS, type MealQuality, type MealSlot as CoreSlot, type Photo as Row } from "@/lib/db";
import { partOf } from "@/lib/duo/rules";
import type { MealSlot } from "@/lib/duo/types";
import { vibrate } from "@/lib/haptics";
import { useDayCheckin, useEntries } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { copyMeals, mealFavs, mealHistory, mealPicks, mealSkipId, MEAL_SKIP_KIND, setMealName, setSkipped, skippedOf, slotStates } from "@/lib/meals";
import { removePhoto, useBlobUrl, usePhotos } from "@/lib/photos";
import { keepMeal, platesShared, sendSoon } from "@/lib/plates";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../../Icon";
import { Pan, Photo, PickPhoto } from "../parts";
import type { Us } from "../useUs";

const SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];

/** The day's meals as plates. An empty one opens the camera; a full one opens what was on it. */
export function Food({ us, day, today, now: meal, lit }: { us: Us; day: Day; today: Day; /** The meal of the hour. */ now: { day: Day; slot: MealSlot }; lit: boolean }) {
  const now = meal.day === day ? meal.slot : null, live = day === today || day === meal.day;
  const { w, s } = us;
  const photos = usePhotos("meal");
  const [open, setOpen] = useState<MealSlot | null>(null);
  const label = (x: MealSlot) => w(x === "snack" ? "log.snack" : `slot.${x}`);
  const take = async (slot: MealSlot, file: Blob) => {
    vibrate("done");
    const back = await keepMeal(day, slot, file, live && platesShared(us.me));
    offerUndo("", back);
    if (live) sendSoon(today);
  };
  const rowOf = (x: MealSlot) => photos?.filter((p) => p.day === day && p.tag === x).at(-1);
  const sentOf = (x: MealSlot) => partOf(s.parts, s.reveals.find((r) => r.kind === "meal" && r.day === day && r.slot === x), s.me)?.photo;
  return (
    <>
    <section id="log-food" className="l-tile l-food u-sun" data-lit={lit || undefined} aria-label={w("log.food")}>
      <h2 className="l-name">
        <span className="n-hidden">{w("log.food")}</span>
        <button className="u-round" aria-label={w("log.details")} onClick={() => setOpen(now ?? "breakfast")}><Icon name="pen" className="size-6" /></button>
      </h2>
      <div className="l-plates">
        {SLOTS.map((x) => {
          const row = rowOf(x), sent = sentOf(x), full = !!row || !!sent;
          const inside = (
            <>
              <i>{row ? <Mine row={row} /> : sent ? <Photo path={sent} /> : <Icon name={x === now ? "camera" : "plus"} className={x === now ? "size-9" : "size-6"} />}</i>
              {label(x)}
            </>
          );
          return full ? (
            <button key={x} className="l-plate" data-now={x === now || undefined} data-in onClick={() => setOpen(x)}>{inside}</button>
          ) : (
            <Shoot key={x} now={x === now} label={`${w("log.shoot")}: ${label(x)}`} onPick={(b) => void take(x, b)}>{inside}</Shoot>
          );
        })}
      </div>
    </section>
    {open && <MealPan us={us} day={day} slot={open} pick={setOpen} label={label} row={rowOf(open)} sent={sentOf(open) ?? null} take={take} close={() => setOpen(null)} />}
    </>
  );
}

function Shoot({ now, label, onPick, children }: { now: boolean; label: string; onPick: (b: Blob) => void; children: React.ReactNode }) {
  return <PickPhoto camera className={`l-plate${now ? " l-now" : ""}`} label={label} onPick={onPick}>{children}</PickPhoto>;
}
function Mine({ row }: { row: Row }) {
  const url = useBlobUrl(row.blob);
  return url ? <img src={url} alt="" /> : null;
}

const MARKS: { q: MealQuality; label: Key }[] = [{ q: "healthy", label: "meals.healthy" }, { q: "ok", label: "meals.ok" }, { q: "bad", label: "meals.bad" }];

/** One meal up close: change its photo, and for whoever wants more, how it was and what it was. */
function MealPan({ us, day, slot, pick, label, row, sent, take, close }: { us: Us; day: Day; slot: MealSlot; pick: (x: MealSlot) => void; label: (x: MealSlot) => string; row?: Row; sent: string | null; take: (slot: MealSlot, b: Blob) => Promise<void>; close: () => void }) {
  const { w } = us;
  const { t } = useI18n();
  const checkin = useDayCheckin(day);
  const skips = useEntries(MEAL_SKIP_KIND);
  const url = useBlobUrl(row?.blob);
  const core = MEAL_SLOTS.includes(slot as CoreSlot) ? (slot as CoreSlot) : null;
  const memory = useLiveQuery(async () => {
    const [history, favs, before, here] = await Promise.all([mealHistory(day), mealFavs(), slotStates(addDays(day, -1)), slotStates(day)]);
    return { history, favs, before, here };
  }, [day]);
  const skipped = !!core && skippedOf(skips?.find((e) => e.id === mealSkipId(day))?.data).includes(core);
  const mark = core ? (checkin?.meals[core] ?? null) : null;
  const name = core ? (memory?.here[core]?.name ?? null) : null;
  const yesterday = core ? memory?.before[core] : undefined;
  const picks = core && memory ? mealPicks(memory.history, memory.favs, core, 4).filter((p) => p.name !== name) : [];
  return (
    <Pan title={label(slot)} onClose={close}>
      <div className="u-stack">
        {!row && !sent && <div className="u-chips">{SLOTS.map((x) => <button key={x} className="u-chip" aria-pressed={x === slot} onClick={() => pick(x)}>{label(x)}</button>)}</div>}
        {(url || sent) && <div className="u-frame" style={{ margin: "0 auto", borderColor: "var(--u-mist)" }}>{url ? <img src={url} alt="" /> : <Photo path={sent} />}</div>}
        <PickPhoto camera className={`u-btn ${row || sent ? "u-btn-soft" : "u-btn-sun"}`} onPick={(b) => void take(slot, b)}><Icon name="camera" className="size-6" />{row || sent ? w("plate.again") : w("log.shoot")}</PickPhoto>
        {core && (
          <>
            <div className="u-chips" role="group">
              {MARKS.map((m) => (
                <button key={m.q} className="u-chip" aria-pressed={mark === m.q} onClick={async () => {
                  vibrate("tap");
                  if (skipped) await setSkipped(day, core, false);
                  await setMeal(day, core, mark === m.q ? null : m.q);
                }}>{t(m.label)}</button>
              ))}
              <button className="u-chip" aria-pressed={skipped} onClick={() => { vibrate("tap"); void setSkipped(day, core, !skipped); }}>{t("meals.skipped")}</button>
            </div>
            {memory && <NameField key={`${day}${slot}${name ?? ""}`} name={name ?? ""} hint={w("log.what")} save={(v) => void setMealName(day, core, v || null)} />}
            {(picks.length > 0 || (yesterday && !name && !mark)) && (
              <div className="u-chips">
                {yesterday && !name && !mark && <button className="u-chip" onClick={() => { vibrate("done"); void copyMeals(memory!.before, day, [core]); }}>{w("log.again")}</button>}
                {picks.map((p) => <button key={p.name} className="u-chip" onClick={async () => { vibrate("tick"); await setMealName(day, core, p.name); if (!mark && p.quality) await setMeal(day, core, p.quality); }}>{p.name}</button>)}
              </div>
            )}
          </>
        )}
        {row && <button className="u-btn u-btn-soft" style={{ color: "var(--u-coral)" }} onClick={() => { vibrate("warn"); void removePhoto(row.id); close(); }}><Icon name="trash" className="size-6" />{w("log.remove")}</button>}
      </div>
    </Pan>
  );
}

function NameField({ name, hint, save }: { name: string; hint: string; save: (v: string) => void }) {
  const [text, setText] = useState(name);
  const put = () => text.trim() !== name && save(text.trim());
  return <input className="u-field" dir="auto" maxLength={60} value={text} placeholder={hint} aria-label={hint} enterKeyHint="done" onChange={(e) => setText(e.target.value)} onBlur={put} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />;
}
