"use client";
/* eslint-disable @next/next/no-img-element -- pictures already on this phone */
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { setMeal } from "@/lib/actions";
import { addDays, type Day } from "@/lib/dates";
import { db, MEAL_SLOTS, type MealQuality, type MealSlot as CoreSlot, type Photo as Row } from "@/lib/db";
import { partOf } from "@/lib/duo/rules";
import type { MealSlot } from "@/lib/duo/types";
import { vibrate } from "@/lib/haptics";
import { useDayCheckin, useEntries, usePrefs } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { dishArt, dishKey, dishPicks, SNACK_DISHES } from "@/lib/dishNames";
import { type MealPick, type MealTag, copyMeals, getMealTags, getSnackMeta, mealFavs, mealHistory, mealSkipId, MEAL_SKIP_KIND, setMealName, setMealTags, setSkipped, setSnackMeta, skippedOf, slotStates } from "@/lib/meals";
import { removePhoto, useBlobUrl, usePhotos } from "@/lib/photos";
import { keepMeal, platesShared, sendSoon } from "@/lib/plates";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../../Icon";
import { Pan, Photo, PickPhoto } from "../parts";
import type { Us } from "../useUs";

const SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];
const TAGS: { id: MealTag; emoji: string; en: string; ar: string }[] = [
  { id: "protein", emoji: "🥩", en: "Protein", ar: "بروتين" },
  { id: "veggies", emoji: "🥗", en: "Veggies", ar: "خضرة" },
  { id: "light", emoji: "🌿", en: "Light", ar: "خفيف" },
];

function slotLabel(x: MealSlot, ramadan: boolean, lang: "en" | "ar", w: Us["w"]): string {
  if (ramadan) {
    if (x === "breakfast") return lang === "ar" ? "السحور" : "Suhoor";
    if (x === "dinner") return lang === "ar" ? "الفطور" : "Iftar";
  }
  return w(x === "snack" ? "log.snack" : `slot.${x}`);
}

/** The day's meals as plates. An empty one opens the camera; a full one opens what was on it. */
export function Food({ us, day, today, now: meal, lit }: { us: Us; day: Day; today: Day; /** The meal of the hour. */ now: { day: Day; slot: MealSlot }; lit: boolean }) {
  const now = meal.day === day ? meal.slot : null, live = day === today || day === meal.day;
  const { w, s } = us;
  const { t, lang } = useI18n();
  const ramadan = usePrefs().ramadan;
  const photos = usePhotos("meal");
  const [open, setOpen] = useState<MealSlot | null>(null);
  const label = (x: MealSlot) => slotLabel(x, ramadan, lang, w);
  const take = async (slot: MealSlot, file: Blob) => {
    vibrate("done");
    const back = await keepMeal(day, slot, file, live && platesShared(us.me));
    offerUndo("", back);
    if (live) sendSoon(today);
  };
  const rowOf = (x: MealSlot) => photos?.filter((p) => p.day === day && p.tag === x).at(-1);
  const sentOf = (x: MealSlot) => partOf(s.parts, s.reveals.find((r) => r.kind === "meal" && r.day === day && r.slot === x), s.me)?.photo;
  // A meal can be noted without a photo, too: how it was, what it was, or that there was none.
  const told = useLiveQuery(() => slotStates(day), [day]);
  const snackMeta = useLiveQuery(() => getSnackMeta(day), [day]);
  const skips = useEntries(MEAL_SKIP_KIND);
  const skipped = skippedOf(skips?.find((e) => e.id === mealSkipId(day))?.data);
  const coreOf = (x: MealSlot | null) => (x && MEAL_SLOTS.includes(x as CoreSlot) ? (x as CoreSlot) : null);
  const bare = (x: MealSlot) => {
    if (x === "snack") return !!(snackMeta?.name || snackMeta?.quality || snackMeta?.skipped);
    const c = coreOf(x);
    return !!c && (skipped.includes(c) || !!told?.[c]);
  };
  // The two ways round a photo stay where they are until the log is closed, so nothing slides from under the finger.
  const hour = coreOf(now), [ways, setWays] = useState<{ key: string; on: boolean } | null>(null), key = `${day}${hour}`;
  if (hour && photos && skips && told && ways?.key !== key) setWays({ key, on: !rowOf(hour) && !sentOf(hour) && !bare(hour) });
  const noted = hour && (!!rowOf(hour) || !!sentOf(hour));
  return (
    <>
    <section id="log-food" className="l-food u-sun" data-lit={lit || undefined} aria-label={w("log.food")}>
      <div className="l-plates">
        {SLOTS.map((x) => {
          const row = rowOf(x), sent = sentOf(x), skip = x === "snack" ? !!snackMeta?.skipped : skipped.includes(x as CoreSlot), said = bare(x), full = !!row || !!sent || said;
          const inside = (
            <>
              <i>{row ? <Mine row={row} /> : sent ? <Photo path={sent} /> : said ? <Icon name={skip ? "minus" : "check"} className={x === now ? "size-9" : "size-6"} /> : <Icon name={x === now ? "camera" : "plus"} className={x === now ? "size-9" : "size-6"} />}</i>
              {label(x)}
            </>
          );
          return full ? (
            <button key={x} type="button" className="l-plate" data-now={x === now || undefined} data-in={row || sent ? "photo" : skip ? "skip" : "told"} onClick={() => setOpen(x)}>{inside}</button>
          ) : (
            <Shoot key={x} now={x === now} label={`${w("log.shoot")}: ${label(x)}`} onPick={(b) => void take(x, b)}>{inside}</Shoot>
          );
        })}
        {!(ways?.on && hour) && <button type="button" className="l-plate l-pen" aria-label={w("log.details")} onClick={() => setOpen(now ?? "breakfast")}><i><Icon name="pen" className="size-6" /></i></button>}
      </div>
      {ways?.on && hour && (
        <div className="l-ways" data-off={noted || undefined}>
          <button type="button" onClick={() => { vibrate("tap"); setOpen(hour); }}><Icon name="pen" className="size-5" />{w("log.bare")}</button>
          <button type="button" aria-pressed={skipped.includes(hour)} onClick={() => { const on = !skipped.includes(hour); vibrate(on ? "on" : "off"); void setSkipped(day, hour, on); }}>{t("meals.skipped")}</button>
        </div>
      )}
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

/** The panel a meal opens in the log, from anywhere else: any day, and the same photo, name and marks. */
export function MealSheet({ us, day, slot, close }: { us: Us; day: Day; slot: MealSlot; close: () => void }) {
  const { w, s, today } = us, { lang } = useI18n(), ramadan = usePrefs().ramadan, photos = usePhotos("meal"), [at, setAt] = useState(slot), live = day === today;
  const take = async (x: MealSlot, file: Blob) => { vibrate("done"); offerUndo("", await keepMeal(day, x, file, live && platesShared(us.me))); if (live) sendSoon(today); };
  if (!photos) return null;
  return <MealPan us={us} day={day} slot={at} pick={setAt} label={(x) => slotLabel(x, ramadan, lang, w)} row={photos.filter((p) => p.day === day && p.tag === at).at(-1)} sent={partOf(s.parts, s.reveals.find((r) => r.kind === "meal" && r.day === day && r.slot === at), s.me)?.photo ?? null} take={take} close={close} />;
}

/** One meal up close: change its photo, how it was, what it was, and optional balance tags (snacks included!). */
function MealPan({ us, day, slot, pick, label, row, sent, take, close }: { us: Us; day: Day; slot: MealSlot; pick: (x: MealSlot) => void; label: (x: MealSlot) => string; row?: Row; sent: string | null; take: (slot: MealSlot, b: Blob) => Promise<void>; close: () => void }) {
  const { w } = us;
  const { t, lang } = useI18n();
  const checkin = useDayCheckin(day);
  const skips = useEntries(MEAL_SKIP_KIND);
  const url = useBlobUrl(row?.blob);
  const isSnack = slot === "snack";
  const core = MEAL_SLOTS.includes(slot as CoreSlot) ? (slot as CoreSlot) : null;
  const memory = useLiveQuery(async () => {
    const [before, here, snack, tags] = await Promise.all([slotStates(addDays(day, -1)), slotStates(day), getSnackMeta(day), getMealTags(day, slot)]);
    return { before, here, snack, tags };
  }, [day, slot]);
  const skipped = isSnack ? !!memory?.snack.skipped : !!core && skippedOf(skips?.find((e) => e.id === mealSkipId(day))?.data).includes(core);
  const mark = isSnack ? (memory?.snack.quality ?? null) : core ? (checkin?.meals[core] ?? null) : null;
  const name = isSnack ? (memory?.snack.name ?? null) : core ? (memory?.here[core]?.name ?? null) : null;
  const tags = memory?.tags ?? [];
  const yesterday = core ? memory?.before[core] : undefined;

  const setQuality = async (q: MealQuality | null) => {
    vibrate("tap");
    if (isSnack) return void (await setSnackMeta(day, { quality: q, skipped: q ? false : skipped }));
    if (!core) return;
    if (skipped) await setSkipped(day, core, false);
    await setMeal(day, core, q);
  };
  const toggleSkip = async () => {
    vibrate("tap");
    if (isSnack) return void (await setSnackMeta(day, { skipped: !skipped }));
    if (core) await setSkipped(day, core, !skipped);
  };
  const toggleTag = async (tag: MealTag) => {
    vibrate("tick");
    const next = tags.includes(tag) ? tags.filter((x) => x !== tag) : [...tags, tag];
    await setMealTags(day, slot, next);
  };
  const [sureRemove, setSureRemove] = useState(false);
  useEffect(() => { setSureRemove(false); }, [day, slot, row?.id]);
  useEffect(() => {
    if (!sureRemove) return;
    const id = setTimeout(() => setSureRemove(false), 3500);
    return () => clearTimeout(id);
  }, [sureRemove]);

  const removeWithUndo = async () => {
    if (!row) return;
    if (!sureRemove) {
      vibrate("tick");
      setSureRemove(true);
      return;
    }
    setSureRemove(false);
    const saved = row;
    vibrate("warn");
    await removePhoto(saved.id);
    offerUndo("", async () => { await db.photos.put(saved); });
    close();
  };

  return (
    <Pan title={label(slot)} onClose={close}>
      <div className="u-stack">
        {!row && !sent && <div className="u-chips">{SLOTS.map((x) => <button key={x} type="button" data-paper className="u-chip" aria-pressed={x === slot} onClick={() => pick(x)}>{label(x)}</button>)}</div>}
        {(url || sent) && <div className="u-frame" style={{ margin: "0 auto", borderColor: "var(--u-mist)" }}>{url ? <img src={url} alt="" /> : <Photo path={sent} />}</div>}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <PickPhoto camera className={`u-btn ${row || sent ? "u-btn-soft" : "u-btn-sun"}`} onPick={(b) => void take(slot, b)}>
            <Icon name="camera" className="size-6" />{row || sent ? w("plate.again") : w("log.shoot")}
          </PickPhoto>
          <PickPhoto className="u-btn u-btn-soft" label={lang === "ar" ? "من المعرض" : "From gallery"} onPick={(b) => void take(slot, b)}>
            <Icon name="image" className="size-6" />{lang === "ar" ? "من المعرض" : "From gallery"}
          </PickPhoto>
        </div>
        <div className="u-chips" role="group">
          {MARKS.map((m) => (
            <button key={m.q} type="button" data-paper className="u-chip" aria-pressed={mark === m.q} onClick={() => void setQuality(mark === m.q ? null : m.q)}>{t(m.label)}</button>
          ))}
          <button type="button" data-paper className="u-chip" aria-pressed={skipped} onClick={() => void toggleSkip()}>{t("meals.skipped")}</button>
        </div>
        <div className="u-chips" role="group" aria-label={lang === "ar" ? "توازن الوجبة" : "Meal balance"}>
          {TAGS.map((tg) => (
            <button key={tg.id} type="button" data-paper className="u-chip" aria-pressed={tags.includes(tg.id)} onClick={() => void toggleTag(tg.id)}>{tg.emoji} {lang === "ar" ? tg.ar : tg.en}</button>
          ))}
        </div>
        {memory && (
          <NameField
            key={`${day}${slot}${name ?? ""}`}
            name={name ?? ""}
            hint={w("log.what")}
            save={(v) => void (isSnack ? setSnackMeta(day, { name: v || null }) : core ? setMealName(day, core, v || null) : undefined)}
          />
        )}
        {isSnack ? (
          <div className="l-dishes no-scrollbar">
            {SNACK_DISHES.map(([en, ar]) => {
              const labelTxt = lang === "ar" ? ar : en;
              const on = !!name && dishKey(name) === dishKey(labelTxt);
              return (
                <button key={en} type="button" data-paper className="u-chip" dir="auto" aria-pressed={on} onClick={() => { vibrate(on ? "off" : "on"); void setSnackMeta(day, { name: on ? null : labelTxt }); }}>
                  <i aria-hidden>{dishArt(en)}</i>{labelTxt}
                </button>
              );
            })}
          </div>
        ) : core && (
          <DishChips day={day} slot={core} first={yesterday && !name && !mark ? <button type="button" data-paper className="u-chip" onClick={() => { vibrate("done"); void copyMeals(memory!.before, day, [core]); }}>{w("log.again")}</button> : null} />
        )}
        {row && <button type="button" data-paper className="u-btn u-btn-soft" style={{ color: "var(--u-coral)", ...(sureRemove ? { fontWeight: 800 } : {}) }} onClick={() => void removeWithUndo()}><Icon name="trash" className="size-6" />{sureRemove ? (lang === "ar" ? "أكيد الحذف؟" : "Tap again to remove") : w("log.remove")}</button>}
      </div>
    </Pan>
  );
}

/** One tap says what it was: one's own usual meals first, then what an Iraqi table has at that hour. The row slides sideways. */
export function DishChips({ day, slot, first }: { day: Day; slot: CoreSlot; first?: React.ReactNode }) {
  const { lang } = useI18n();
  const got = useLiveQuery(async () => {
    const [history, favs, here] = await Promise.all([mealHistory(day), mealFavs(), slotStates(day)]);
    return { history, favs, here: here[slot] };
  }, [day, slot]);
  // The order is settled once, so the row holds still while one is picked.
  const [list, setList] = useState<{ key: string; picks: MealPick[] } | null>(null), key = `${day}${slot}${lang}`;
  if (got && list?.key !== key) setList({ key, picks: dishPicks(got.history, got.favs, slot, lang) });
  if (!got || !list) return <div className="l-dishes" />;
  const now = got.here?.name ?? null, is = (p: MealPick) => !!now && dishKey(now) === dishKey(p.name);
  return (
    <div className="l-dishes no-scrollbar">
      {first}
      {list.picks.map((p) => (
        <button key={p.name} type="button" data-paper className="u-chip" dir="auto" aria-pressed={is(p)} onClick={async () => {
          vibrate(is(p) ? "off" : "on");
          if (is(p)) return void (await setMealName(day, slot, null));
          await setMealName(day, slot, p.name);
          if (!got.here?.quality && p.quality) await setMeal(day, slot, p.quality);
        }}><i aria-hidden>{dishArt(p.name)}</i>{p.name}</button>
      ))}
    </div>
  );
}

function NameField({ name, hint, save }: { name: string; hint: string; save: (v: string) => void }) {
  const [text, setText] = useState(name);
  const put = () => text.trim() !== name && save(text.trim());
  return (
    <input
      className="u-field"
      dir="auto"
      maxLength={60}
      value={text}
      placeholder={hint}
      aria-label={hint}
      enterKeyHint="done"
      onChange={(e) => setText(e.target.value)}
      onBlur={put}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          setText(name);
          e.currentTarget.blur();
        } else if (e.key === "Enter") {
          e.currentTarget.blur();
        }
      }}
    />
  );
}
