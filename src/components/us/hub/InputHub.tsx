"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { addWater, deleteWeight, getSettings, logWeight, setMood, setSleep } from "@/lib/actions";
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
import { useDayCheckin, useEntries, useImported, useMealsLogged, usePrefs, useSets, useSettings, useWater, useWeights } from "@/lib/hooks";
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

/** The star attraction on /: zero-friction inline daily logging inside a Tactile Paper-Craft bento. */
export function InputHub({ us, hour }: { us: Us; hour: number | null }) {
  const { today, lang, w, myRole } = us;
  const { t } = useI18n();
  const ar = lang === "ar";
  const settings = useSettings();
  const prefs = usePrefs();
  const water = useWater(today);
  const checkin = useDayCheckin(today);
  const watch = useImported(today);
  const weights = useWeights();
  const drinks = useEntries("drink");
  const energies = useEntries("energy");
  const naps = useEntries(NAP_KIND);
  const whyRows = useEntries(WHY_KIND);
  const sets = useSets();
  const meals = useMealsLogged(today);
  const undo = useUndo();
  const allDay = useMyDay(today);
  const two = sharedNow(us.s).map((h) => h.id);
  const own = allDay && { ...allDay, pile: allDay.pile.filter((h) => !two.includes(h.id)) };
  const box = own && boxed(own.pile);
  const day = own && box && (box.boxes.size ? { ...own, pile: box.pile, isDone: (h: Habit) => box.boxes.get(h.id)?.every(own.isDone) ?? own.isDone(h) } : own);

  // Keep Android countdown widget synchronized with today's numbers.
  useEffect(() => {
    if (day && us.wedding) {
      updateWidget({
        wedding: us.wedding,
        lang: us.lang,
        done: day.did,
        total: day.due.length,
        water: Number(day.rings[2].big),
        waterGoal: day.settings.waterGoal ?? 0,
      });
    }
  }, [allDay, us.wedding, us.lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const [flow, setFlow] = useState(0);
  useEffect(() => {
    setFlow(getFlowCount(today));
    return onInput((ev) => setFlow(ev.combo));
  }, [today]);

  const [mealHist, setMealHist] = useState<NamedMeal[] | null>(null);
  const [mealFavList, setMealFavList] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    void Promise.all([mealHistory(today, 60), mealFavs()])
      .then(([hist, favs]) => {
        if (!alive) return;
        setMealHist(hist);
        setMealFavList(favs);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [today, meals.size]);

  const [poured, setPoured] = useState(0);
  const [mealTray, setMealTray] = useState(false);
  const [habMode, setHabMode] = useState<"deck" | "grid">("deck");
  const [pick, setPick] = useState<string | null>(null);
  const [dragX, setDragX] = useState(0);
  const dragStart = useRef<number | null>(null);
  const waterRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLButtonElement>(null);
  const eveningRows = useEntries(EVENING_KIND);

  const glasses = water?.count ?? 0;
  const waterGoal = settings?.waterGoal || 8;
  const slept = checkin?.sleep ?? null;
  const sleepHours = slept ?? 7.5;
  const todayNap = Number(naps?.find((e) => !e.deleted && (e.id === `nap-${today}` || e.day === today))?.data.minutes) || 0;
  const todaySets = sets?.filter((s) => s.day === today) ?? [];
  const activeWhys = whysOf(whyRows?.find((e) => e.id === whyId(today)));
  const topWhys = whyOrder(whyRows ?? []).slice(0, 4);
  const kgToday = weights?.find((x) => x.day === today);
  const kg = kgToday?.weightKg ?? weights?.filter((x) => x.day < today).at(-1)?.weightKg ?? settings?.startWeightKg ?? 75;
  const energyToday = Number(energies?.find((e) => e.day === today)?.data.level) || 0;
  const teaCount = drinks?.filter((e) => e.day === today && e.data.type === "tea").length ?? 0;
  const coffeeCount = drinks?.filter((e) => e.day === today && e.data.type === "coffee").length ?? 0;
  const isGymDay = !!settings?.gymDays?.includes(String(weekday(today)));
  const isRamadan = prefs.ramadan || occasionOf(today) === "ramadan";
  const nowMeal: MealSlot = mealNow(today, hour ?? 12).slot;
  const behind = isRamadan ? 0 : waterBehind(glasses, waterGoal, hour ?? 12);
  const weightGoalPct = settings?.goalWeightKg && settings.startWeightKg !== settings.goalWeightKg
    ? (settings.startWeightKg - kg) / (settings.startWeightKg - settings.goalWeightKg)
    : 0.5;
  const quickDishes: string[] = nowMeal === "snack"
    ? SNACK_DISHES.slice(0, 4).map(([en, arDish]) => (ar ? arDish : en))
    : mealHist
      ? dishPicks(mealHist, mealFavList, nowMeal as CoreMealSlot, lang, 4).map((p) => p.name)
      : DISH_NAMES[nowMeal as CoreMealSlot].slice(0, 4).map(([en, arDish]) => (ar ? arDish : en));

  const logWaterBy = (by: number) => {
    if (by < 0 && glasses <= 0) return;
    const prev = glasses;
    offerUndo("", async () => {
      const now = (await db.water.get(today))?.count ?? 0;
      await addWater(today, prev - now);
    });
    void addWater(today, by);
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
      emitInput("water", { day: today, role: myRole, goalHit: hitGoal });
    } else {
      vibrate("off");
    }
  };

  const logDrink = async (type: "tea" | "coffee") => {
    const e = await putEntry({ kind: "drink", day: today, data: { type } });
    offerUndo("", () => removeEntry(e.id));
    vibrate("done");
    emitInput("drink", { day: today, role: myRole });
    const tz = settings?.timezone || DEFAULT_TZ;
    if (pastCutoff(prefs.caffeineCutoff, nowMinIn(tz))) {
      toast("☕", ar ? `متأخر شوية (${prefs.caffeineCutoff})` : `Past cutoff (${prefs.caffeineCutoff})`);
    }
  };

  const logQuickDish = async (dish: string) => {
    if (nowMeal === "snack") {
      await setSnackMeta(today, { name: dish });
      offerUndo("", () => setSnackMeta(today, { name: null }));
    } else {
      await setMealName(today, nowMeal as CoreMealSlot, dish);
      offerUndo("", () => setMealName(today, nowMeal as CoreMealSlot, null));
    }
    vibrate("done");
    emitInput("meal", { day: today, role: myRole });
    toast("🍽️", dish);
    setMealTray(false);
  };

  const putSleep = (next: number) => {
    const prev = slept;
    offerUndo("", () => setSleep(today, prev));
    void setSleep(today, next);
    vibrate("tick");
    emitInput("sleep", { day: today, role: myRole });
  };

  const quickNap = async (mins: number) => {
    const e = await putEntry({ id: `nap-${today}`, kind: NAP_KIND, day: today, data: { minutes: mins } });
    offerUndo("", () => removeEntry(e.id));
    vibrate("done");
    toast("💤", ar ? `قيلولة ${mins}د` : `${mins}m nap logged`);
    emitInput("nap", { day: today, role: myRole });
  };

  const pickMood = (m: 1 | 2 | 3 | 4 | 5) => {
    const prev = checkin?.mood ?? null;
    offerUndo("", () => setMood(today, prev));
    void setMood(today, m);
    vibrate("done");
    emitInput("mood", { day: today, role: myRole, face: MOOD_FACES[m - 1] });
  };

  const pickEnergy = (level: number) => {
    const prev = energies?.find((e) => e.day === today);
    offerUndo("", async () => {
      if (prev) await putEntry({ id: prev.id, kind: "energy", day: today, data: prev.data });
      else await removeEntry(`energy-${today}`);
    });
    void putEntry({ id: `energy-${today}`, kind: "energy", day: today, data: { level } });
    vibrate("tick");
    emitInput("energy", { day: today, role: myRole });
  };

  const putKg = (next: number) => {
    const prev = kgToday?.weightKg;
    offerUndo("", () => (prev == null ? deleteWeight(today) : logWeight(today, prev)));
    void logWeight(today, next);
    vibrate("tick");
    emitInput("weight", { day: today, role: myRole });
    void (async () => {
      const [s, all] = await Promise.all([getSettings(), db.weights.toArray()]);
      const others = all.filter((x) => !x.deleted && x.day !== today).map((x) => x.weightKg);
      const win = kgMilestone(s.startWeightKg, others.length ? Math.min(...others) : null, next, s.goalWeightKg);
      if (win) toast(win.kind === "goal" ? "🏆" : "🎉", win.kind === "goal" ? t("kgwin.goal") : t("kgwin.five", { n: win.down }), 3800);
    })();
  };

  const applyQuick = async (actions: ParsedAction[]) => {
    const n = await applyQuickActions(actions, { day: today, hour, role: myRole, emit: true });
    vibrate("done");
    toast("✨", ar ? `تم تسجيل ${n}` : `Logged ${n}`);
  };

  const hNow = hour ?? 12;
  const eveNow = day ? eveningOf(today, day.now) : null;
  const eveClosed = !!eveNow && !!eveningRows?.some((e) => e.day === eveNow);
  const routineChip =
    hNow >= 5 && hNow < 11 && glasses === 0 && !isRamadan
      ? { label: ar ? "☀️ +1 ماي" : "☀️ +1 water", run: () => logWaterBy(1) }
      : hNow >= 19 && eveNow && !eveClosed
        ? { label: ar ? "🌙 اختم يومك" : "🌙 Close day", run: () => { vibrate("tap"); show({ k: "evening" }); } }
        : isGymDay && glasses < waterGoal && !isRamadan
          ? { label: ar ? "🏋️ تمرين +2 ماي" : "🏋️ Gym +2 water", run: () => logWaterBy(2) }
          : null;

  const stageTotal = (watch?.deep ?? 0) + (watch?.rem ?? 0) + (watch?.light ?? 0);

  return (
    <section className="st-hub" aria-label={ar ? "مركز التسجيل اليومي" : "Today Input Hub"}>
      {/* Row 0: QuickBar + Voice Dictation + Undo + Flow Combo / Smart Routine Chip */}
      <div className="st-hub-top">
        <QuickBarStudio lang={lang} onApply={applyQuick} routine={flow < 3 ? routineChip : null} />
        {(undo || flow >= 3) && (
          <div className="st-qmeta">
            {flow >= 3 && (
              <span className="st-flow-pill">
                <FlowBadgeArt size={18} />
                <span>{ar ? `سلسلة ${flow} تسجيلات اليوم` : `${flow}-log flow`}</span>
              </span>
            )}
            {undo && (
              <button type="button" className="st-chip-btn" onClick={() => { vibrate("tap"); void runUndo(); }}>
                <Icon name="undo" className="size-4" />
                <span>{ar ? "تراجع" : "Undo"}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Row 1: Living Water Vessel Hero Card */}
      <div ref={waterRef} className="st-paper st-water" data-paper>
        <button
          type="button"
          className="st-vessel-btn"
          aria-label={ar ? "أضف كوب ماء" : "Add 1 glass of water"}
          onClick={() => logWaterBy(1)}
        >
          <WaterVessel ratio={glasses / waterGoal} drop={poured} size={66} />
        </button>
        <div className="st-water-body">
          <div className="st-water-head">
            <span className="st-micro u-grow" style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
              <span>{ar ? "الماء اليوم" : "Water today"}</span>
              {behind > 0 && <span className="st-pace-pill u-num">{ar ? `متأخر ${behind}` : `${behind} behind`}</span>}
            </span>
            <Roll value={String(glasses)} className="st-figure" />
            <small className="u-num">/ {waterGoal}</small>
          </div>
          <div className="st-water-actions">
            {glasses > 0 && (
              <button type="button" className="st-chip-btn" aria-label={ar ? "إنقاص كوب" : "Remove glass"} onClick={() => logWaterBy(-1)}>-1</button>
            )}
            <button type="button" className="st-chip-btn" data-primary onClick={() => logWaterBy(1)}>+1</button>
            <button type="button" className="st-chip-btn" onClick={() => logWaterBy(2)}>+2</button>
            <button type="button" className="st-chip-btn" onClick={() => logWaterBy(3)}>+3 {ar ? "بطل" : "bottle"}</button>
          </div>
        </div>
      </div>

      {/* Row 2: Dual-Mode Habit Studio Card */}
      {!day ? (
        <div className="st-paper st-habits" aria-busy style={{ minHeight: "10.5rem" }} />
      ) : day.away ? (
        <Away us={us} until={day.settings.awayUntil} />
      ) : (
        <HabitStudioCard
          us={us}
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

      {/* Row 3: 2x2 Interactive Daily Bento Matrix */}
      <div className="st-bento">
        {/* Meals & Drinks */}
        <article className="st-paper st-tile" data-tone="meal" data-paper>
          <div className="st-tile-top">
            <div>
              <b>{ar ? "الوجبات والشاي" : "Meals & Cups"}</b>
              <div className="st-micro">{isRamadan ? (ar ? "سحور / فطور" : "Suhoor / Iftar") : `${meals.size} / ${prefs.mealsPerDay ?? 3}`}</div>
            </div>
            <MealBowl count={meals.size} ramadan={isRamadan} size={42} />
          </div>
          <div className="st-mini-btns">
            <button type="button" aria-expanded={mealTray} onClick={() => { vibrate("tick"); setMealTray((v) => !v); }}>+ {ar ? "وجبة" : "Meal"}</button>
            <button type="button" onClick={() => void logDrink("tea")}>+ {ar ? "شاي" : "Tea"}{teaCount ? ` (${teaCount})` : ""}</button>
            <button type="button" onClick={() => void logDrink("coffee")}>+ {ar ? "قهوة" : "Coffee"}{coffeeCount ? ` (${coffeeCount})` : ""}</button>
            <button type="button" aria-label={ar ? "صوّر وجبتك" : "Photo meal"} onClick={() => { vibrate("tap"); show({ k: "plate", day: today, slot: nowMeal }); }}>
              <Icon name="camera" className="size-4" />
            </button>
          </div>
          {mealTray && (
            <div className="st-dish-tray">
              {quickDishes.map((d) => (
                <button key={d} type="button" onClick={() => void logQuickDish(d)}>
                  <span aria-hidden>{dishArt(d)}</span> {d}
                </button>
              ))}
              <button type="button" data-more onClick={() => { setMealTray(false); vibrate("tap"); openLog("food"); }}>
                {ar ? "المزيد…" : "More…"}
              </button>
            </div>
          )}
        </article>

        {/* Sleep & Naps */}
        <article className="st-paper st-tile" data-tone="sleep" data-paper>
          <div className="st-tile-top">
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.3rem", flexWrap: "wrap" }}>
                <b>{ar ? "النوم" : "Sleep"}</b>
                {todayNap > 0 && <span className="st-nap-pill u-num">💤 {todayNap}{ar ? "د" : "m"}</span>}
              </div>
              <button
                type="button"
                className="st-figure st-sleep-fig"
                data-carried={slept == null || undefined}
                aria-label={slept == null ? (ar ? `تأكيد ${clock(sleepHours)} نوم` : `Confirm ${clock(sleepHours)} sleep`) : (ar ? "تعديل النوم" : "Edit sleep")}
                onClick={() => {
                  if (slept == null) putSleep(sleepHours);
                  else { vibrate("tap"); openLog("sleep"); }
                }}
              >
                <Roll value={clock(sleepHours)} />
              </button>
            </div>
            <SleepMoon asleep={slept != null} size={42} />
          </div>
          {stageTotal > 0 && (
            <div className="up-stage-bar" style={{ margin: "0.1rem 0" }} aria-hidden>
              {(watch?.deep ?? 0) > 0 && <i style={{ width: `${((watch!.deep!) / stageTotal) * 100}%`, background: "#3f7bf6" }} />}
              {(watch?.rem ?? 0) > 0 && <i style={{ width: `${((watch!.rem!) / stageTotal) * 100}%`, background: "#9b59b6" }} />}
              {(watch?.light ?? 0) > 0 && <i style={{ width: `${((watch!.light!) / stageTotal) * 100}%`, background: "#85c1e9" }} />}
            </div>
          )}
          <div className="st-mini-btns">
            <button type="button" onClick={() => putSleep(step(sleepHours, 0.25, -1, 0.5, 16))}>-15m</button>
            <button type="button" onClick={() => putSleep(step(sleepHours, 0.25, 1, 0.5, 16))}>+15m</button>
            <button type="button" onClick={() => void quickNap(20)}>+20m</button>
            <button type="button" onClick={() => void quickNap(45)}>+45m</button>
          </div>
        </article>

        {/* Mood & Energy (Direct 5-Pea picker + inline Why strip!) */}
        <article className="st-paper st-tile" data-tone="mood" data-paper>
          <div className="st-tile-top">
            <b>{ar ? "المزاج والطاقة" : "Mood & Energy"}</b>
            <span className="st-micro">{checkin?.mood ? `${checkin.mood}/5` : ar ? "اختر" : "Tap"}</span>
          </div>
          <div className="st-mood-row" role="group" aria-label={ar ? "المزاج" : "Mood"}>
            {([1, 2, 3, 4, 5] as const).map((m) => (
              <button key={m} type="button" aria-pressed={checkin?.mood === m} aria-label={`${m}/5`} onClick={() => pickMood(m)}>
                <Bean role={myRole} face={MOOD_FACES[m - 1]} size={28} bust />
              </button>
            ))}
          </div>
          <div className="st-energy-row" role="group" aria-label={ar ? "الطاقة" : "Energy"}>
            {[1, 2, 3, 4, 5].map((lv) => (
              <button key={lv} type="button" aria-pressed={energyToday === lv} onClick={() => pickEnergy(lv)}>{lv}</button>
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
                    onClick={() => { vibrate(on ? "off" : "on"); void toggleWhy(today, activeWhys, id); }}
                  >
                    <span aria-hidden>{art}</span>
                    <span>{w(`why.${id}`)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </article>

        {/* Body & Workout */}
        <article className="st-paper st-tile" data-tone={isGymDay ? "gym" : "body"} data-paper>
          <div className="st-tile-top">
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.3rem", flexWrap: "wrap" }}>
                <b>{isGymDay ? (ar ? "يوم تمرين" : "Gym Day") : (ar ? "الوزن والجسم" : "Body")}</b>
                {todaySets.length > 0 && (
                  <span className="st-sets-pill u-num">
                    🏋️ {todaySets.length} {ar ? "جولات" : todaySets.length === 1 ? "set" : "sets"}
                  </span>
                )}
              </div>
              <button type="button" style={{ display: "flex", alignItems: "baseline", gap: "0.2rem", marginTop: "0.15rem" }} onClick={() => { vibrate("tap"); openLog("weight"); }}>
                <Roll value={kg.toFixed(1)} className="st-figure" />
                <span className="st-micro">{ar ? "كجم" : "kg"}</span>
              </button>
            </div>
            {isGymDay ? <GymPlates active size={44} /> : <WeightDial pct={weightGoalPct} size={42} />}
          </div>
          <div className="st-mini-btns">
            <button type="button" onClick={() => putKg(step(kg, 0.1, -1, 20, 400))}>-0.1</button>
            <button type="button" onClick={() => putKg(step(kg, 0.1, 1, 20, 400))}>+0.1</button>
            <button type="button" onClick={() => { vibrate("tap"); openLog("workout"); }}>
              <Icon name="dumbbell" className="size-3.5" /> {isGymDay ? (ar ? "سجّل" : "Log") : (ar ? "تمرين" : "Gym")}
            </button>
          </div>
        </article>
      </div>

      {/* Row 4: Expandable More Inputs Tray */}
      <details className="st-more">
        <summary>
          <span>{ar ? "تسجيلات إضافية" : "More inputs"}</span>
          <Icon name="down" className="size-4" />
        </summary>
        <div className="st-more-grid">
          <button type="button" onClick={() => openLog("journal")}><span>📝</span>{ar ? "مفكرة" : "Journal"}</button>
          <button type="button" onClick={() => openLog("craving")}><span>🍪</span>{ar ? "شهية" : "Craving"}</button>
          <button type="button" onClick={() => openLog("measures")}><span>📏</span>{ar ? "قياسات" : "Vitals & Tape"}</button>
          <button type="button" onClick={() => openLog("photos")}><span>📸</span>{ar ? "صور التقدم" : "Photos"}</button>
          <button type="button" onClick={() => show({ k: "calm" })}><span>🌙</span>{ar ? "هدوء ومزج أصوات" : "Calm & Mixer"}</button>
          <button type="button" onClick={() => openLog(undefined, addDays(today, -1))}><span>⏪</span>{ar ? "تسجيل أمس" : "Yesterday"}</button>
        </div>
      </details>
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
    ? [["2 ماي", "+2 ماي"], ["شاي", "شاي"], ["هدوء 5", "هدوء 5د"]]
    : [["2 water", "+2 water"], ["tea", "Tea"], ["calm 5", "5m calm"]];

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
          placeholder={ar ? "سريع: كاسين ماي، هدوء 5، غداء برياني، مهمة..." : "Quick: 2 water, calm 5, ate kebab, todo..."}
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
  const { w, lang, myRole, today } = us;
  const ar = lang === "ar";
  const one = useTick(us, day);
  const swiped = useRef(false);
  const name = (h: Habit) => boxes.get(h.id)?.map((x) => displayName(x.name, lang)).join(ar ? "، " : ", ") ?? displayName(h.name, lang);
  const run = (h: Habit) => statsOf(h, day.days(h), today, day.settings).current;
  const open = day.pile.filter((h) => !day.isDone(h));
  const top = day.pile.find((h) => h.id === pick) ?? open[0];
  const eveningRows = useEntries(EVENING_KIND);
  const eveOf = eveningOf(today, day.now);
  const progPct = day.due.length ? Math.min(1, day.did / day.due.length) : 0;

  const tickHabit = (h: Habit, from: Element | null) => {
    const wasDone = day.isDone(h);
    const box = boxes.get(h.id);
    const p = box ? Promise.all((wasDone ? box : box.filter((x) => !day.isDone(x))).map((x) => one(x, from))) : one(h, from);
    void p;
    if (!wasDone) {
      const willAllDone = open.length === 1 && open[0]?.id === h.id;
      emitInput("habit", { day: today, role: myRole, goalHit: willAllDone });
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
          <button type="button" aria-pressed={mode === "deck"} onClick={() => onMode("deck")}>{ar ? "بطاقات" : "Deck"}</button>
          <button type="button" aria-pressed={mode === "grid"} onClick={() => onMode("grid")}>{ar ? "الكل" : "Grid"}</button>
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
        <div className="st-hab-grid">
          {day.pile.map((h) => {
            const on = day.isDone(h);
            return (
              <button
                key={h.id}
                type="button"
                className="st-hab-pill"
                role="checkbox"
                aria-checked={on}
                onClick={(e) => tickHabit(h, e.currentTarget)}
              >
                <i aria-hidden>{h.emoji}</i>
                <span dir="auto">{name(h)}</span>
              </button>
            );
          })}
        </div>
      )}

      <TwoStrip us={us} />

      {day.missed.length > 0 && day.now < RESCUE_UNTIL && (
        <button type="button" className="v-yday" onClick={() => { vibrate("tap"); openLog("habits", addDays(today, -1)); }}>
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
