"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { addStand, addWater, deleteWeight, getSettings, logWeight, setMood, setSleep } from "@/lib/actions";
import { applyQuickActions } from "@/lib/applyQuickActions";
import { nowMinIn, pastCutoff } from "@/lib/care";
import { burst } from "@/lib/burst";
import { kgMilestone } from "@/lib/celebrate";
import { playWaterChime } from "@/lib/clicks";
import { addDays, DEFAULT_TZ, weekday } from "@/lib/dates";
import { db, type Habit, type MealSlot as CoreMealSlot } from "@/lib/db";
import { DISH_NAMES, dishArt, dishPicks, SNACK_DISHES } from "@/lib/dishNames";
import type { MealSlot } from "@/lib/duo/types";
import { show } from "@/lib/duo/overlay";
import { sharedNow } from "@/lib/duo/habits";
import { mealNow } from "@/lib/duo/rules";
import { putEntry, removeEntry } from "@/lib/entries";
import { EVENING_KIND, eveningOf } from "@/lib/evening";
import { feels, holdStill } from "@/lib/feel";
import { vibrate } from "@/lib/haptics";
import { occasionOf } from "@/lib/hijri";
import { pickDefaultDomainTab, type HomeDomainTab } from "@/lib/homeLayout";
import { useDayCheckin, useEntries, useImported, useMealsLogged, usePrefs, useSets, useSettings, useStand, useWater, useWeights } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { emitInput, getFlowCount, onInput } from "@/lib/inputReaction";
import { clock, openLog, step } from "@/lib/log";
import { mealFavs, mealHistory, setMealName, setSnackMeta, type NamedMeal } from "@/lib/meals";
import { parseQuickLog, type ParsedAction } from "@/lib/quickParse";
import { NAP_KIND } from "@/lib/routines";
import { toast } from "@/lib/toast";
import { offerUndo, runUndo, useUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { withViewTransition } from "@/lib/viewTransition";
import { waterBehind } from "@/lib/waterGoal";
import { toggleWhy, whyId, whyOrder, whysOf, WHYS, WHY_KIND } from "@/lib/why";
import { updateWidget } from "@/lib/widget";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import { FlowBadgeArt, GymPlates, MealBowl, SleepMoon, WaterVessel, WeightDial } from "../art/StudioArt";
import { Away } from "../health/HomeDay";
import { boxed, statsOf, useMyDay } from "../health/data";
import { MOOD_FACES } from "../health/Tiles";
import { useTick } from "../health/useTick";
import { TwoStrip } from "../habits/TwoStrip";
import { Roll } from "../parts";
import type { Us } from "../useUs";

const RESCUE_UNTIL = 16 * 60;
const SWIPE_DONE_PX = 84;

/** Home Layout 2.0 Input Hub: full-width calm studio cards + tabbed Meals / Sleep / Body domain dock. */
export function InputHub({
  us,
  hour,
  onOpenTogether,
  waitingTogether = 0,
}: {
  us: Us;
  hour: number | null;
  onOpenTogether?: () => void;
  waitingTogether?: number;
}) {
  const { today, lang, w, myRole, theirRole } = us;
  const { t } = useI18n();
  const ar = lang === "ar";
  const [yesterdayMode, setYesterdayMode] = useState(false);
  useEffect(() => { setYesterdayMode(false); }, [today]);
  const activeDay = yesterdayMode ? addDays(today, -1) : today;
  const settings = useSettings();
  const prefs = usePrefs();
  const water = useWater(activeDay);
  const standRow = useStand(activeDay);
  const checkin = useDayCheckin(activeDay);
  const watch = useImported(activeDay);
  const weights = useWeights();
  const drinks = useEntries("drink");
  const energies = useEntries("energy");
  const naps = useEntries(NAP_KIND);
  const whyRows = useEntries(WHY_KIND);
  const sets = useSets();
  const meals = useMealsLogged(activeDay);
  const undo = useUndo();
  const allDay = useMyDay(activeDay);
  const two = sharedNow(us.s).map((h) => h.id);
  const own = allDay && { ...allDay, pile: allDay.pile.filter((h) => !two.includes(h.id)) };
  const box = own && boxed(own.pile);
  const day = own && box && (box.boxes.size ? { ...own, pile: box.pile, isDone: (h: Habit) => box.boxes.get(h.id)?.every(own.isDone) ?? own.isDone(h) } : own);

  // Keep Android countdown widget synchronized with today's numbers (never overwrite with yesterday view).
  useEffect(() => {
    if (!yesterdayMode && day && us.wedding) {
      updateWidget({
        wedding: us.wedding,
        lang: us.lang,
        done: day.did,
        total: day.due.length,
        water: Number(day.rings[2].big),
        waterGoal: day.settings.waterGoal ?? 0,
      });
    }
  }, [yesterdayMode, allDay, us.wedding, us.lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const [flow, setFlow] = useState(0);
  useEffect(() => {
    setFlow(getFlowCount(activeDay));
    return onInput((ev) => setFlow(ev.combo));
  }, [activeDay]);

  const [mealHist, setMealHist] = useState<NamedMeal[] | null>(null);
  const [mealFavList, setMealFavList] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    void Promise.all([mealHistory(activeDay, 60), mealFavs()])
      .then(([hist, favs]) => {
        if (!alive) return;
        setMealHist(hist);
        setMealFavList(favs);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [activeDay, meals.size]);

  const [poured, setPoured] = useState(0);
  const [habMode, setHabMode] = useState<"deck" | "grid">("grid");
  const [pick, setPick] = useState<string | null>(null);
  const [dragX, setDragX] = useState(0);
  const dragStart = useRef<number | null>(null);
  const waterRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLButtonElement>(null);
  const eveningRows = useEntries(EVENING_KIND);

  const glasses = water?.count ?? 0;
  const waterGoal = settings?.waterGoal || 8;
  const standCount = standRow?.count ?? 0;
  const standGoal = settings?.standGoal || 8;
  const showStandChip = settings?.showStands !== false && !prefs.travel;
  const slept = checkin?.sleep ?? null;
  const sleepHours = slept ?? 7.5;
  const todayNap = Number(naps?.find((e) => !e.deleted && (e.id === `nap-${activeDay}` || e.day === activeDay))?.data.minutes) || 0;
  const todaySets = sets?.filter((s) => s.day === activeDay) ?? [];
  const activeWhys = whysOf(whyRows?.find((e) => e.id === whyId(activeDay)));
  const topWhys = whyOrder(whyRows ?? []).slice(0, 4);
  const kgToday = weights?.find((x) => x.day === activeDay);
  const kg = kgToday?.weightKg ?? weights?.filter((x) => x.day < activeDay).at(-1)?.weightKg ?? settings?.startWeightKg ?? 75;
  const energyToday = Number(energies?.find((e) => e.day === activeDay)?.data.level) || 0;
  const teaCount = drinks?.filter((e) => e.day === activeDay && e.data.type === "tea").length ?? 0;
  const coffeeCount = drinks?.filter((e) => e.day === activeDay && e.data.type === "coffee").length ?? 0;
  const isGymDay = !!settings?.gymDays?.includes(String(weekday(activeDay)));
  const isRamadan = prefs.ramadan || occasionOf(activeDay) === "ramadan";
  const nowMeal: MealSlot = mealNow(activeDay, yesterdayMode ? 20 : hour ?? 12).slot;
  const behind = isRamadan || yesterdayMode ? 0 : waterBehind(glasses, waterGoal, hour ?? 12);
  const weightGoalPct = settings?.goalWeightKg && settings.startWeightKg !== settings.goalWeightKg
    ? (settings.startWeightKg - kg) / (settings.startWeightKg - settings.goalWeightKg)
    : 0.5;
  const quickDishes: string[] = nowMeal === "snack"
    ? SNACK_DISHES.slice(0, 4).map(([en, arDish]) => (ar ? arDish : en))
    : mealHist
      ? dishPicks(mealHist, mealFavList, nowMeal as CoreMealSlot, lang, 4).map((p) => p.name)
      : DISH_NAMES[nowMeal as CoreMealSlot].slice(0, 4).map(([en, arDish]) => (ar ? arDish : en));

  const [domainTab, setDomainTab] = useState<HomeDomainTab>(() =>
    pickDefaultDomainTab({ hour, sleptLogged: slept != null, isGymDay }),
  );
  const pickedDefaultRef = useRef(false);
  useEffect(() => {
    if (pickedDefaultRef.current || hour === null || checkin === undefined || settings === undefined) return;
    pickedDefaultRef.current = true;
    setDomainTab(pickDefaultDomainTab({ hour, sleptLogged: checkin?.sleep != null, isGymDay }));
  }, [hour, checkin, settings, isGymDay]);

  const logWaterBy = (by: number) => {
    if (by < 0 && glasses <= 0) return;
    const prev = glasses;
    offerUndo("", async () => {
      const now = (await db.water.get(activeDay))?.count ?? 0;
      await addWater(activeDay, prev - now);
    });
    void addWater(activeDay, by);
    if (by > 0) {
      setPoured((n) => n + 1);
      if (feels("clicks")) playWaterChime(glasses + by);
      const hitGoal = glasses < waterGoal && glasses + by >= waterGoal;
      if (hitGoal) {
        vibrate("done");
        burst(waterRef.current, myRole, 18, "party");
      } else {
        vibrate("tap");
      }
      emitInput("water", { day: activeDay, role: myRole, goalHit: hitGoal });
    } else {
      vibrate("off");
    }
  };

  const logStand = async () => {
    const prev = standCount;
    offerUndo("", async () => {
      const now = (await db.stands.get(activeDay))?.count ?? 0;
      await addStand(activeDay, prev - now);
    });
    await addStand(activeDay, 1);
    vibrate("tap");
    emitInput("habit", { day: activeDay, role: myRole });
  };

  const logDrink = async (type: "tea" | "coffee") => {
    const e = await putEntry({ kind: "drink", day: activeDay, data: { type } });
    offerUndo("", () => removeEntry(e.id));
    vibrate("done");
    emitInput("drink", { day: activeDay, role: myRole });
    if (!yesterdayMode) {
      const tz = settings?.timezone || DEFAULT_TZ;
      if (pastCutoff(prefs.caffeineCutoff, nowMinIn(tz))) {
        toast("☕", ar ? `متأخر شوية (${prefs.caffeineCutoff})` : `Past cutoff (${prefs.caffeineCutoff})`);
      }
    }
  };

  const logQuickDish = async (dish: string) => {
    if (nowMeal === "snack") {
      await setSnackMeta(activeDay, { name: dish });
      offerUndo("", () => setSnackMeta(activeDay, { name: null }));
    } else {
      await setMealName(activeDay, nowMeal as CoreMealSlot, dish);
      offerUndo("", () => setMealName(activeDay, nowMeal as CoreMealSlot, null));
    }
    vibrate("done");
    emitInput("meal", { day: activeDay, role: myRole });
    toast("🍽️", dish);
  };

  const putSleep = (next: number) => {
    const prev = slept;
    offerUndo("", () => setSleep(activeDay, prev));
    void setSleep(activeDay, next);
    vibrate("tick");
    emitInput("sleep", { day: activeDay, role: myRole });
  };

  const quickNap = async (mins: number) => {
    const e = await putEntry({ id: `nap-${activeDay}`, kind: NAP_KIND, day: activeDay, data: { minutes: mins } });
    offerUndo("", () => removeEntry(e.id));
    vibrate("done");
    toast("💤", ar ? `قيلولة ${mins}د` : `${mins}m nap logged`);
    emitInput("nap", { day: activeDay, role: myRole });
  };

  const pickMood = (m: 1 | 2 | 3 | 4 | 5) => {
    const prev = checkin?.mood ?? null;
    offerUndo("", () => setMood(activeDay, prev));
    void setMood(activeDay, m);
    vibrate("done");
    emitInput("mood", { day: activeDay, role: myRole, face: MOOD_FACES[m - 1] });
  };

  const pickEnergy = (level: number) => {
    const prev = energies?.find((e) => e.day === activeDay);
    offerUndo("", async () => {
      if (prev) await putEntry({ id: prev.id, kind: "energy", day: activeDay, data: prev.data });
      else await removeEntry(`energy-${activeDay}`);
    });
    void putEntry({ id: `energy-${activeDay}`, kind: "energy", day: activeDay, data: { level } });
    vibrate("tick");
    emitInput("energy", { day: activeDay, role: myRole });
  };

  const putKg = (next: number) => {
    const prev = kgToday?.weightKg;
    offerUndo("", () => (prev == null ? deleteWeight(activeDay) : logWeight(activeDay, prev)));
    void logWeight(activeDay, next);
    vibrate("tick");
    emitInput("weight", { day: activeDay, role: myRole });
    void (async () => {
      const [s, all] = await Promise.all([getSettings(), db.weights.toArray()]);
      const others = all.filter((x) => !x.deleted && x.day !== activeDay).map((x) => x.weightKg);
      const win = kgMilestone(s.startWeightKg, others.length ? Math.min(...others) : null, next, s.goalWeightKg);
      if (win) toast(win.kind === "goal" ? "🏆" : "🎉", win.kind === "goal" ? t("kgwin.goal") : t("kgwin.five", { n: win.down }), 3800);
    })();
  };

  const applyQuick = async (actions: ParsedAction[]) => {
    const n = await applyQuickActions(actions, { day: activeDay, hour: yesterdayMode ? 20 : hour, role: myRole, emit: true });
    vibrate("done");
    toast("✨", ar ? `تم تسجيل ${n}` : `Logged ${n}`);
  };

  const hNow = hour ?? 12;
  const eveNow = day ? eveningOf(activeDay, day.now) : null;
  const eveClosed = !!eveNow && !!eveningRows?.some((e) => e.day === eveNow);
  const routineChip = yesterdayMode
    ? null
    : hNow >= 5 && hNow < 11 && glasses === 0 && !isRamadan
      ? { label: ar ? "☀️ +1 ماي" : "☀️ +1 water", run: () => logWaterBy(1) }
      : hNow >= 19 && eveNow && !eveClosed
        ? { label: ar ? "🌙 اختم يومك" : "🌙 Close day", run: () => { vibrate("tap"); show({ k: "evening" }); } }
        : isGymDay && glasses < waterGoal && !isRamadan
          ? { label: ar ? "🏋️ تمرين +2 ماي" : "🏋️ Gym +2 water", run: () => logWaterBy(2) }
          : null;

  const stageTotal = (watch?.deep ?? 0) + (watch?.rem ?? 0) + (watch?.light ?? 0);

  return (
    <section className="st-hub" aria-label={ar ? "مركز التسجيل اليومي" : "Today Input Hub"}>
      {/* Block 0: Command Row */}
      <div className="st-hub-top">
        <QuickBarStudio lang={lang} onApply={applyQuick} routine={flow < 3 ? routineChip : null} />
        <div className="st-qmeta">
          <button
            type="button"
            className="st-chip-btn"
            aria-pressed={yesterdayMode}
            data-primary={yesterdayMode || undefined}
            onClick={() => { vibrate("tick"); setYesterdayMode((v) => !v); setPick(null); }}
          >
            <span aria-hidden>⏪</span>
            <span>{yesterdayMode ? (ar ? "اليوم" : "Today") : (ar ? "أمس" : "Yesterday")}</span>
          </button>
          {flow >= 3 && !yesterdayMode && (
            <span className="st-flow-pill">
              <FlowBadgeArt size={18} />
              <span>{ar ? `سلسلة ${flow} تسجيلات` : `${flow}-log flow`}</span>
            </span>
          )}
          {undo && (
            <button type="button" className="st-chip-btn" onClick={() => { vibrate("tap"); void runUndo(); }}>
              <Icon name="undo" className="size-4" />
              <span>{ar ? "تراجع" : "Undo"}</span>
            </button>
          )}
        </div>
        {yesterdayMode && (
          <button
            type="button"
            className="st-paper st-yesterday-bar"
            onClick={() => { vibrate("tick"); setYesterdayMode(false); setPick(null); }}
          >
            <span>{ar ? `⏪ تسجيل أمس (${activeDay})` : `⏪ Logging yesterday (${activeDay})`}</span>
            <b>{ar ? "العودة لليوم" : "Back to today"}</b>
          </button>
        )}
      </div>

      {/* Block 1: Habits Studio Card (2-column spacious list or swipe Deck) */}
      {!day ? (
        <div className="st-paper st-habits" aria-busy style={{ minHeight: "8.5rem" }} />
      ) : day.away ? (
        <Away us={us} until={day.settings.awayUntil} />
      ) : (
        <HabitStudioCard
          us={us}
          activeDay={activeDay}
          day={day}
          boxes={box!.boxes}
          restShared={allDay!.pile.some((h) => two.includes(h.id) && !day.isDone(h))}
          mode={habMode}
          onMode={(m) => withViewTransition(() => setHabMode(m))}
          pick={pick}
          setPick={setPick}
          dragX={dragX}
          setDragX={setDragX}
          dragStart={dragStart}
          deckRef={deckRef}
        />
      )}

      {/* Block 2: Unified Full-Width Hydration & Cups Card */}
      <div ref={waterRef} className="st-paper st-water" data-paper>
        <button
          type="button"
          className="st-vessel-btn"
          aria-label={ar ? "أضف كوب ماء" : "Add 1 glass of water"}
          onClick={() => logWaterBy(1)}
        >
          <WaterVessel ratio={glasses / waterGoal} drop={poured} size={62} />
        </button>
        <div className="st-water-body">
          <div className="st-water-head">
            <span className="st-micro u-grow" style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
              <span>{ar ? "الماء والمشروبات" : "Water & Cups"}</span>
              {behind > 0 && <span className="st-pace-pill u-num">{ar ? `متأخر ${behind}` : `${behind} behind`}</span>}
            </span>
            <Roll value={String(glasses)} className="st-figure" />
            <small className="u-num">/ {waterGoal}</small>
          </div>
          <div className="st-water-actions">
            {glasses > 0 && (
              <button type="button" className="st-chip-btn" aria-label={ar ? "إنقاص كوب" : "Remove glass"} onClick={() => logWaterBy(-1)}>-1</button>
            )}
            <button type="button" className="st-chip-btn" data-primary onClick={() => logWaterBy(1)}>+1 💧</button>
            <button type="button" className="st-chip-btn" onClick={() => logWaterBy(2)}>+2</button>
            <button type="button" className="st-chip-btn" onClick={() => logWaterBy(3)}>+3</button>
            <button type="button" className="st-chip-btn" onClick={() => void logDrink("tea")}>🍵 {ar ? "شاي" : "Tea"}{teaCount ? ` (${teaCount})` : ""}</button>
            <button type="button" className="st-chip-btn" onClick={() => void logDrink("coffee")}>☕ {ar ? "قهوة" : "Coffee"}{coffeeCount ? ` (${coffeeCount})` : ""}</button>
          </div>
        </div>
      </div>

      {/* Block 3: Spacious Full-Width Mood & Energy Strip */}
      <article className="st-paper st-mood-card" data-tone="mood" data-paper>
        <div className="st-tile-top">
          <b>{ar ? "المزاج والطاقة" : "Mood & Energy"}</b>
          <span className="st-micro u-num">
            {checkin?.mood ? `${checkin.mood}/5` : (ar ? "اختر" : "Tap")}
            {energyToday ? ` · ⚡ ${energyToday}/5` : ""}
          </span>
        </div>
        <div className="st-mood-row" role="group" aria-label={ar ? "المزاج" : "Mood"}>
          {([1, 2, 3, 4, 5] as const).map((m) => (
            <button key={m} type="button" aria-pressed={checkin?.mood === m} aria-label={`${m}/5`} onClick={() => pickMood(m)}>
              <Bean role={myRole} face={MOOD_FACES[m - 1]} size={34} bust />
            </button>
          ))}
        </div>
        <div className="st-energy-row" role="group" aria-label={ar ? "الطاقة" : "Energy"}>
          {[1, 2, 3, 4, 5].map((lv) => (
            <button key={lv} type="button" aria-pressed={energyToday === lv} onClick={() => pickEnergy(lv)}>
              {lv === 1 ? "🪫 1" : lv === 5 ? "⚡ 5" : String(lv)}
            </button>
          ))}
        </div>
        {checkin?.mood != null && (
          <div className="st-why-strip no-scrollbar" role="group" aria-label={w("why")}>
            {topWhys.map((id) => {
              const on = activeWhys.includes(id);
              const art = WHYS.find((x) => x.id === id)?.art ?? "";
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => { vibrate(on ? "off" : "on"); void toggleWhy(activeDay, activeWhys, id); }}
                >
                  <span aria-hidden>{art}</span>
                  <span>{w(`why.${id}`)}</span>
                </button>
              );
            })}
          </div>
        )}
      </article>

      {/* Block 4: Tabbed Domain Dock (Meals | Sleep | Body & Gym) */}
      <section className="st-domain-dock" aria-label={ar ? "الأقسام اليومية" : "Daily sections"}>
        <div className="st-domain-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={domainTab === "meals"}
            onClick={() => { vibrate("tick"); setDomainTab("meals"); }}
          >
            <span>🍽️ {ar ? "وجبات" : "Meals"}</span>
            <small className="u-num">{meals.size}/{prefs.mealsPerDay ?? 3}</small>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={domainTab === "sleep"}
            onClick={() => { vibrate("tick"); setDomainTab("sleep"); }}
          >
            <span>😴 {ar ? "نوم" : "Sleep"}</span>
            <small className="u-num">{slept != null ? clock(sleepHours) : "—"}</small>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={domainTab === "body"}
            onClick={() => { vibrate("tick"); setDomainTab("body"); }}
          >
            <span>{isGymDay ? "🏋️" : "⚖️"} {isGymDay ? (ar ? "تمرين" : "Gym") : (ar ? "جسم" : "Body")}</span>
            <small className="u-num">{kg.toFixed(1)}</small>
          </button>
        </div>

        {domainTab === "meals" && (
          <div className="st-paper st-domain-panel" data-tone="meal" role="tabpanel">
            <div className="st-tile-top">
              <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                <MealBowl count={meals.size} ramadan={isRamadan} size={42} />
                <div>
                  <b>{isRamadan ? (ar ? "سحور / فطور" : "Suhoor / Iftar") : (ar ? "سجّل وجبتك بسرعة" : "Quick log a meal")}</b>
                  <div className="st-micro u-num">{meals.size} / {prefs.mealsPerDay ?? 3}</div>
                </div>
              </div>
              <button type="button" className="st-chip-btn" onClick={() => { vibrate("tap"); show({ k: "plate", day: activeDay, slot: nowMeal }); }}>
                <Icon name="camera" className="size-4" />
                <span>{ar ? "صوّر" : "Photo"}</span>
              </button>
            </div>
            <div className="st-dish-grid">
              {quickDishes.map((d) => (
                <button key={d} type="button" className="st-chip-btn" onClick={() => void logQuickDish(d)}>
                  <span aria-hidden>{dishArt(d)}</span>
                  <span dir="auto">{d}</span>
                </button>
              ))}
            </div>
            <div className="st-domain-foot">
              <button type="button" className="st-chip-btn" onClick={() => { vibrate("tap"); openLog("food", activeDay); }}>
                <span>{ar ? "سجل الأكل الكامل…" : "Full food log…"}</span>
              </button>
            </div>
          </div>
        )}

        {domainTab === "sleep" && (
          <div className="st-paper st-domain-panel" data-tone="sleep" role="tabpanel">
            <div className="st-tile-top">
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                  <b>{ar ? "ساعات النوم" : "Sleep last night"}</b>
                  {todayNap > 0 && <span className="st-nap-pill u-num">💤 {todayNap}{ar ? "د" : "m"}</span>}
                </div>
                <button
                  type="button"
                  className="st-figure st-sleep-fig"
                  data-carried={slept == null || undefined}
                  aria-label={slept == null ? (ar ? `تأكيد ${clock(sleepHours)} نوم` : `Confirm ${clock(sleepHours)} sleep`) : (ar ? "تعديل النوم" : "Edit sleep")}
                  onClick={() => {
                    if (slept == null) putSleep(sleepHours);
                    else { vibrate("tap"); openLog("sleep", activeDay); }
                  }}
                >
                  <Roll value={clock(sleepHours)} />
                </button>
              </div>
              <SleepMoon asleep={slept != null} size={46} />
            </div>
            {stageTotal > 0 && (
              <div className="up-stage-bar" style={{ margin: "0.1rem 0" }} aria-hidden>
                {(watch?.deep ?? 0) > 0 && <i style={{ width: `${((watch!.deep!) / stageTotal) * 100}%`, background: "#3f7bf6" }} />}
                {(watch?.rem ?? 0) > 0 && <i style={{ width: `${((watch!.rem!) / stageTotal) * 100}%`, background: "#9b59b6" }} />}
                {(watch?.light ?? 0) > 0 && <i style={{ width: `${((watch!.light!) / stageTotal) * 100}%`, background: "#85c1e9" }} />}
              </div>
            )}
            <div className="st-mini-btns">
              <button type="button" onClick={() => putSleep(step(sleepHours, 0.5, -1, 0.5, 16))}>-30m</button>
              <button type="button" onClick={() => putSleep(step(sleepHours, 0.25, -1, 0.5, 16))}>-15m</button>
              <button type="button" onClick={() => putSleep(step(sleepHours, 0.25, 1, 0.5, 16))}>+15m</button>
              <button type="button" onClick={() => putSleep(step(sleepHours, 0.5, 1, 0.5, 16))}>+30m</button>
              <button type="button" onClick={() => void quickNap(20)}>💤 20m</button>
              <button type="button" onClick={() => void quickNap(45)}>💤 45m</button>
              <button type="button" onClick={() => { vibrate("tap"); show({ k: "calm" }); }}>🌙 {ar ? "أصوات النوم" : "Mixer"}</button>
            </div>
          </div>
        )}

        {domainTab === "body" && (
          <div className="st-paper st-domain-panel" data-tone={isGymDay ? "gym" : "body"} role="tabpanel">
            <div className="st-tile-top">
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                  <b>{isGymDay ? (ar ? "يوم تمرين" : "Gym Day") : (ar ? "الوزن والجسم" : "Body & Weight")}</b>
                  {todaySets.length > 0 && (
                    <span className="st-sets-pill u-num">
                      🏋️ {todaySets.length} {ar ? "جولات" : todaySets.length === 1 ? "set" : "sets"}
                    </span>
                  )}
                </div>
                <button type="button" style={{ display: "flex", alignItems: "baseline", gap: "0.25rem", marginTop: "0.15rem" }} onClick={() => { vibrate("tap"); openLog("weight", activeDay); }}>
                  <Roll value={kg.toFixed(1)} className="st-figure" />
                  <span className="st-micro">{ar ? "كجم" : "kg"}</span>
                </button>
              </div>
              {isGymDay ? <GymPlates active size={46} /> : <WeightDial pct={weightGoalPct} size={46} />}
            </div>
            <div className="st-mini-btns">
              <button type="button" onClick={() => putKg(step(kg, 0.5, -1, 20, 400))}>-0.5</button>
              <button type="button" onClick={() => putKg(step(kg, 0.1, -1, 20, 400))}>-0.1</button>
              <button type="button" onClick={() => putKg(step(kg, 0.1, 1, 20, 400))}>+0.1</button>
              <button type="button" onClick={() => putKg(step(kg, 0.5, 1, 20, 400))}>+0.5</button>
              <button type="button" onClick={() => { vibrate("tap"); openLog("workout", activeDay); }}>
                <Icon name="dumbbell" className="size-3.5" /> {isGymDay ? (ar ? "سجّل تمرين" : "Log workout") : (ar ? "تمرين" : "Gym")}
              </button>
              {showStandChip && (
                <button type="button" className="u-num" aria-label={ar ? "تسجيل وقوف" : "Log stand-up"} onClick={() => void logStand()}>
                  +1 🧍 {standCount}/{standGoal}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Block 5: Single-Row Quick Tools Strip */}
      <nav className="st-tools-strip no-scrollbar" aria-label={ar ? "تسجيلات إضافية" : "More tools"}>
        <button type="button" className="st-chip-btn" data-paper onClick={() => openLog("journal", activeDay)}><span>📝</span><span>{ar ? "مفكرة" : "Journal"}</span></button>
        <button type="button" className="st-chip-btn" data-paper onClick={() => show({ k: "evening" })}><span>🌆</span><span>{ar ? "إغلاق اليوم" : "Close day"}</span></button>
        <button type="button" className="st-chip-btn" data-paper onClick={() => show({ k: "calm" })}><span>🧘</span><span>{ar ? "هدوء" : "Calm"}</span></button>
        <button type="button" className="st-chip-btn" data-paper onClick={() => openLog("measures", activeDay)}><span>📏</span><span>{ar ? "قياسات" : "Vitals"}</span></button>
        <button type="button" className="st-chip-btn" data-paper onClick={() => openLog("photos", activeDay)}><span>📸</span><span>{ar ? "صور" : "Photos"}</span></button>
        <button type="button" className="st-chip-btn" data-paper onClick={() => openLog("craving", activeDay)}><span>🍪</span><span>{ar ? "شهية" : "Craving"}</span></button>
      </nav>

      {/* Block 6: Slim Partner Peek Card */}
      {onOpenTogether && (
        <button type="button" className="st-paper st-partner-peek" data-paper onClick={() => { vibrate("tick"); onOpenTogether(); }}>
          <span className="st-partner-peek-duo" aria-hidden>
            <Bean role={theirRole} face={waitingTogether > 0 ? "wink" : "happy"} size={36} bust />
            <Bean role={myRole} face="calm" size={32} bust />
          </span>
          <span className="u-grow" style={{ textAlign: "start", minWidth: 0 }}>
            <b>{ar ? "سوا وعالمنا" : "Together & Our World"}</b>
            <small>
              {waitingTogether > 0
                ? (ar ? `${waitingTogether} بانتظارك الآن` : `${waitingTogether} waiting for you`)
                : (ar ? "الألعاب، سؤال اليوم، جرة الحب وبيتنا" : "Games, daily question, Love Jar & Our Home")}
            </small>
          </span>
          {waitingTogether > 0 && <span className="st-badge u-num">{waitingTogether > 9 ? "9+" : waitingTogether}</span>}
          <Icon name="chevronRight" className="size-5" />
        </button>
      )}
    </section>
  );
}

function QuickBarStudio({
  lang,
  onApply,
  routine,
}: {
  lang: "en" | "ar";
  onApply: (a: ParsedAction[]) => Promise<void>;
  routine: { label: string; run: () => void } | null;
}) {
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const [canVoice, setCanVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ar = lang === "ar";
  const parsed = parseQuickLog(text);
  const hints: readonly [string, string][] = ar
    ? [["2 ماي", "+2 ماي"], ["شاي", "شاي"], ["هدوء 5", "هدوء 5د"], ["ملاحظة: ", "ملاحظة"]]
    : [["2 water", "+2 water"], ["tea", "Tea"], ["calm 5", "5m calm"], ["note: ", "Note"]];

  useEffect(() => () => clearTimeout(blurTimer.current), []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    if (w.SpeechRecognition || w.webkitSpeechRecognition) setCanVoice(true);
  }, []);

  const dictate = () => {
    const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SR) return;
    try {
      const rec = new SR();
      rec.lang = ar ? "ar-IQ" : "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (e: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => {
        const heard = e.results?.[0]?.[0]?.transcript ?? "";
        if (heard) setText((t) => (t ? `${t} ${heard}` : heard));
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <>
      <form
        className="st-qbar"
        onSubmit={(e) => {
          e.preventDefault();
          if (parsed.length) {
            void onApply(parsed);
            setText("");
          }
        }}
      >
        <input
          value={text}
          dir="auto"
          placeholder={ar ? "سريع: 2 ماي، وقفت، ملاحظة: ...، غداء برياني" : "Quick: 2 water, 1 stand, note: ..., ate kebab"}
          onFocus={() => { clearTimeout(blurTimer.current); setFocused(true); }}
          onBlur={() => { clearTimeout(blurTimer.current); blurTimer.current = setTimeout(() => setFocused(false), 120); }}
          onChange={(e) => setText(e.target.value)}
        />
        {canVoice && (
          <button type="button" className="st-qbar-btn" data-listen={listening || undefined} aria-label={ar ? "إملاء صوتي" : "Voice input"} onClick={dictate}>
            <Icon name="mic" className="size-4" />
          </button>
        )}
        {parsed.length > 0 && (
          <button type="submit" className="st-qbar-btn" data-go aria-label={ar ? "سجّل" : "Log"}>
            <Icon name="check" className="size-4" />
          </button>
        )}
      </form>
      {parsed.length > 0 ? (
        <div className="up-qchips" style={{ margin: 0 }}>
          {parsed.map((a, i) => (
            <button key={i} type="button" onClick={() => { void onApply([a]); setText(""); }}>{a.label[lang]}</button>
          ))}
        </div>
      ) : focused && !text.trim() ? (
        <div className="st-qhints">
          {hints.map(([sample, label]) => (
            <button
              key={sample}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const actions = parseQuickLog(sample);
                if (actions.length) void onApply(actions);
                setFocused(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      ) : routine && !text.trim() ? (
        <div className="st-qmeta">
          <button type="button" className="st-routine-chip" onClick={routine.run}>{routine.label}</button>
        </div>
      ) : null}
    </>
  );
}

function HabitStudioCard({
  us,
  activeDay,
  day,
  boxes,
  restShared,
  mode,
  onMode,
  pick,
  setPick,
  dragX,
  setDragX,
  dragStart,
  deckRef,
}: {
  us: Us;
  activeDay: string;
  day: NonNullable<ReturnType<typeof useMyDay>>;
  boxes: ReadonlyMap<string, Habit[]>;
  restShared: boolean;
  mode: "deck" | "grid";
  onMode: (m: "deck" | "grid") => void;
  pick: string | null;
  setPick: (id: string | null) => void;
  dragX: number;
  setDragX: (x: number) => void;
  dragStart: React.MutableRefObject<number | null>;
  deckRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const { w, lang, myRole } = us;
  const ar = lang === "ar";
  const one = useTick(us, day, activeDay);
  const swiped = useRef(false);
  const name = (h: Habit) => boxes.get(h.id)?.map((x) => displayName(x.name, lang)).join(ar ? "، " : ", ") ?? displayName(h.name, lang);
  const run = (h: Habit) => statsOf(h, day.days(h), activeDay as typeof us.today, day.settings).current;
  const open = day.pile.filter((h) => !day.isDone(h));
  const top = day.pile.find((h) => h.id === pick) ?? open[0];
  const eveningRows = useEntries(EVENING_KIND);
  const eveOf = eveningOf(activeDay as typeof us.today, day.now);
  const progPct = day.due.length ? Math.min(1, day.did / day.due.length) : 0;

  const tickHabit = (h: Habit, from: Element | null) => {
    const wasDone = day.isDone(h);
    const box = boxes.get(h.id);
    const p = box ? Promise.all((wasDone ? box : box.filter((x) => !day.isDone(x))).map((x) => one(x, from))) : one(h, from);
    void p;
    if (!wasDone) {
      const willAllDone = open.length === 1 && open[0]?.id === h.id;
      emitInput("habit", { day: activeDay as typeof us.today, role: myRole, goalHit: willAllDone });
      setPick(null);
    }
  };

  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    swiped.current = false;
    if (holdStill() || !top || day.isDone(top)) return;
    dragStart.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (dragStart.current == null) return;
    const dx = e.clientX - dragStart.current;
    if (Math.abs(dx) > 12) swiped.current = true;
    const clamped = Math.max(-100, Math.min(130, us.dir === "rtl" ? -dx : dx));
    setDragX(clamped);
  };
  const onUp = () => {
    if (dragStart.current == null) return;
    dragStart.current = null;
    if (dragX >= SWIPE_DONE_PX && top) {
      tickHabit(top, deckRef.current?.querySelector(".st-deck-check") ?? null);
    } else if (dragX <= -68 && top && open.length > 1) {
      const curIdx = open.findIndex((h) => h.id === top.id);
      const next = open[(curIdx + 1) % open.length];
      if (next) {
        vibrate("tick");
        setPick(next.id);
      }
    }
    setDragX(0);
  };

  const swipeState = dragX >= 48 ? "done" : dragX <= -40 && open.length > 1 ? "next" : undefined;

  return (
    <div className="st-paper st-habits" data-paper>
      <div className="st-hab-prog" aria-hidden>
        <span style={{ transform: `scaleX(${progPct})` }} />
      </div>
      <div className="st-card-head">
        <h2>{ar ? "العادات" : "Habits"} <span className="st-micro u-num">{day.did}/{day.due.length}</span></h2>
        <div className="st-seg" role="group" aria-label={ar ? "عرض العادات" : "Habit view"}>
          <button type="button" aria-pressed={mode === "grid"} onClick={() => onMode("grid")}>{ar ? "قائمة" : "List"}</button>
          <button type="button" aria-pressed={mode === "deck"} onClick={() => onMode("deck")}>{ar ? "بطاقات" : "Deck"}</button>
        </div>
      </div>

      {day.pile.length === 0 && !restShared ? (
        <button type="button" className="st-deck-card" onClick={() => { vibrate("tap"); show({ k: "habits", id: "new" }); }}>
          <i aria-hidden>🌱</i>
          <span className="u-grow"><b>{w("hab.add")}</b></span>
          <span className="st-deck-check"><Icon name="plus" className="size-5" /></span>
        </button>
      ) : mode === "deck" ? (
        <>
          <div className="st-deck-wrap">
            {open.length > 1 && <div className="st-deck-back" aria-hidden />}
            {top ? (
              <button
                ref={deckRef}
                type="button"
                className="st-deck-card"
                data-firm
                data-swipe={swipeState}
                role="checkbox"
                aria-checked={day.isDone(top)}
                data-done={day.isDone(top) || undefined}
                style={dragX ? { transform: `translateX(${us.dir === "rtl" ? -dragX : dragX}px) rotate(${dragX * 0.04}deg)` } : undefined}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onClick={() => {
                  if (swiped.current) {
                    swiped.current = false;
                    return;
                  }
                  tickHabit(top, deckRef.current?.querySelector(".st-deck-check") ?? null);
                }}
              >
                <i aria-hidden>{top.emoji}</i>
                <span className="u-grow">
                  <b dir="auto">{name(top)}</b>
                  <small>
                    {swipeState === "done"
                      ? (ar ? "اترك للإنجاز ✓" : "Release to complete ✓")
                      : swipeState === "next"
                        ? (ar ? "اترك للتخطي →" : "Release to skip →")
                        : run(top) > 1
                          ? `🔥 ${run(top)}`
                          : open.length > 1
                            ? (ar ? "اسحب للإنجاز أو التخطي" : "Swipe to do or skip")
                            : (ar ? "اضغط أو اسحب للإنجاز" : "Tap or swipe to complete")}
                  </small>
                </span>
                <span className="st-deck-check" data-on={day.isDone(top) || undefined}>
                  <Icon name="check" className="size-5" />
                </span>
              </button>
            ) : (
              <button type="button" className="st-deck-card" onClick={() => { vibrate("tap"); show({ k: "habits" }); }}>
                <span className="u-grow"><b>{w("hab.alldone")}</b></span>
                <Bean role={myRole} face="star" size={50} bust act={{ key: "all", do: ["party", "dance"] }} />
              </button>
            )}
          </div>
          {day.pile.length > 1 && (
            <div className="v-strip no-scrollbar" style={{ paddingBottom: 0 }}>
              {day.pile.map((h) => {
                const on = day.isDone(h);
                return (
                  <button key={h.id} type="button" aria-label={name(h)} data-on={on || undefined} aria-pressed={top?.id === h.id} onClick={() => { vibrate("tick"); setPick(h.id); }}>
                    <i aria-hidden>{h.emoji}</i>
                    {on && <span className="u-pop"><Icon name="check" className="size-4" /></span>}
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="st-hab-list2">
          {day.pile.map((h) => {
            const on = day.isDone(h);
            const streak = run(h);
            return (
              <button
                key={h.id}
                type="button"
                className="st-hab-row"
                role="checkbox"
                aria-checked={on}
                onClick={(e) => tickHabit(h, e.currentTarget)}
              >
                <i aria-hidden>{h.emoji}</i>
                <span className="u-grow">
                  <b dir="auto">{name(h)}</b>
                  {streak > 1 && <small className="u-num">🔥 {streak}</small>}
                </span>
                <span className="st-hab-dot" data-on={on || undefined} aria-hidden>
                  {on && <Icon name="check" className="size-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <TwoStrip us={us} />

      {day.missed.length > 0 && day.now < RESCUE_UNTIL && (
        <button type="button" className="v-yday" onClick={() => { vibrate("tap"); openLog("habits", addDays(activeDay, -1)); }}>
          <span className="u-grow">{w("hd.yday")}</span>
          <span aria-hidden>{day.missed.slice(0, 4).map((h) => <i key={h.id}>{h.emoji}</i>)}</span>
          <b className="u-num">{day.missed.length}</b>
        </button>
      )}

      {eveOf && eveningRows && !eveningRows.some((e) => e.day === eveOf) && (
        <button type="button" className="st-chip-btn" style={{ width: "100%", justifyContent: "space-between" }} onClick={() => { vibrate("tap"); show({ k: "evening" }); }}>
          <span>🌙 {w("eve")}</span>
          <Icon name="chevronRight" className="size-4" />
        </button>
      )}
    </div>
  );
}
