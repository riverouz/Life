"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { fastingState, nowMinIn } from "@/lib/care";
import { DEFAULT_TZ } from "@/lib/dates";
import type { MealSlot as CoreMealSlot } from "@/lib/db";
import { mealNow } from "@/lib/duo/rules";
import { updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { usePrefs, useSettings, useToday } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { setMealName, setSnackMeta } from "@/lib/meals";
import { shiftTime, type Prefs } from "@/lib/prefs";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { nextTabId } from "../Segments";
import { Bean } from "../us/Bean";

/** Food, laid out on one page: how many meals a day has, what a plate looks like, when to eat, and the dishes made lighter. */
export function FoodPage() {
  return <div className="u z-page"><Meals /><HandPlate /><Window /><Dishes /></div>;
}

const MEAL_OPTIONS = [1, 2, 3, 0] as const;
const MEAL_IDS = MEAL_OPTIONS.map(String);
const DISH = (n: number) => <svg viewBox="0 0 40 40" aria-hidden key={n}><circle cx={20} cy={20} r={18} fill="var(--u-paper)" /><circle cx={20} cy={20} r={11} fill="currentColor" /></svg>;
/** How many meals a normal day has, so nothing asks for more. */
function Meals() {
  const { t, dir } = useI18n();
  const prefs = usePrefs();
  return (
    <section><h2 className="u-h2">{t("mpd.title")}</h2>
      <div
        className="z-meals"
        role="radiogroup"
        aria-label={t("mpd.title")}
        onKeyDown={(e) => {
          const next = nextTabId(MEAL_IDS, String(prefs.mealsPerDay), e.key, dir === "rtl");
          if (!next || next === String(prefs.mealsPerDay)) return;
          e.preventDefault();
          vibrate("tick");
          void updatePrefs({ mealsPerDay: Number(next) });
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[MEAL_IDS.indexOf(next)]?.focus();
        }}
      >
        {MEAL_OPTIONS.map((n) => <button key={n} data-paper role="radio" aria-checked={prefs.mealsPerDay === n} onClick={() => { vibrate("tick"); void updatePrefs({ mealsPerDay: n }); }}><span data-n={n || undefined}>{n ? Array.from({ length: n }, (_, i) => DISH(i)) : <Icon name="repeat" className="size-8" />}</span><b>{t(`mpd.${n}` as Key)}</b></button>)}
      </div>
    </section>
  );
}

const PARTS = [
  { key: "veg", hand: "🙌", food: "🥗", hue: "#79c98a" }, { key: "carbs", hand: "✊", food: "🍚", hue: "#f3cf7a" },
  { key: "protein", hand: "🫲", food: "🍗", hue: "#e79a6d" }, { key: "fat", hand: "👍", food: "🫒", hue: "#a9b94c" },
] as const;
/** One plate, measured by hand: the picture shows how much of it each one takes. */
function HandPlate() {
  const { t } = useI18n();
  const [on, setOn] = useState<string | null>(null);
  const fade = (k: string) => (on && on !== k ? 0.3 : 1), pick = (k: string) => { vibrate("tick"); setOn(on === k ? null : k); };
  return (
    <section className="z-hand st-paper"><h2 className="u-h2">{t("portion.title")}</h2>
      <svg viewBox="0 0 220 220" aria-hidden>
        <circle cx={110} cy={110} r={108} fill="var(--u-paper)" /><circle cx={110} cy={110} r={92} fill="color-mix(in srgb, var(--u-ink) 7%, var(--u-paper))" />
        <g style={{ opacity: fade("veg") }} onClick={() => pick("veg")}><path d="M106 24A86 86 0 0 0 106 196Z" fill={PARTS[0].hue} /><text x={64} y={126} fontSize={46} textAnchor="middle">🥗</text></g>
        <g style={{ opacity: fade("carbs") }} onClick={() => pick("carbs")}><path d="M114 24A86 86 0 0 1 196 106H114Z" fill={PARTS[1].hue} /><text x={148} y={84} fontSize={38} textAnchor="middle">🍚</text></g>
        <g style={{ opacity: fade("protein") }} onClick={() => pick("protein")}><path d="M114 114H196A86 86 0 0 1 114 196Z" fill={PARTS[2].hue} /><text x={148} y={162} fontSize={38} textAnchor="middle">🍗</text></g>
        <g style={{ opacity: fade("fat") }} onClick={() => pick("fat")}><circle cx={110} cy={110} r={21} fill="var(--u-paper)" /><circle cx={110} cy={110} r={17} fill={PARTS[3].hue} /><text x={110} y={118} fontSize={20} textAnchor="middle">🫒</text></g>
      </svg>
      <ul>{PARTS.map((p) => <li key={p.key}><button data-paper aria-pressed={on === p.key} style={{ "--hue": p.hue } as CSSProperties} onClick={() => pick(p.key)}><i aria-hidden>{p.hand}</i><span className="u-grow"><b>{t(`portion.${p.key}` as Key)}</b><small>{t(`portion.${p.key}.hand` as Key)}</small></span></button></li>)}</ul>
    </section>
  );
}

const WINDOWS: Prefs["fasting"]["window"][] = ["12:12", "14:10", "16:8", "18:6"];
const min = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
/** An eating window round a clock of the whole day, with now as a hand on it. Off, it is one quiet row. */
function Window() {
  const { t, dir } = useI18n();
  const prefs = usePrefs(), tz = useSettings()?.timezone || DEFAULT_TZ, f = prefs.fasting;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const look = () => setNow(nowMinIn(tz));
    look();
    const id = window.setInterval(look, 30_000);
    return () => window.clearInterval(id);
  }, [tz]);
  const eat = (24 - Number(f.window.split(":")[0])) * 60, st = now === null ? null : fastingState(f.window, f.start, now);
  const set = (p: Partial<Prefs["fasting"]>) => { vibrate("tick"); void updatePrefs((x) => ({ fasting: { ...x.fasting, ...p } })); };
  const turn = (m: number) => (m / 1440) * 360;
  return (
    <section className="z-fast st-paper" data-on={f.on || undefined}>
      <button data-paper className="z-row" role="switch" aria-checked={f.on} onClick={() => set({ on: !f.on })}><i><Icon name="hourglass" className="size-6" /></i><h2 className="u-h2 u-grow">{t("fast.title")}</h2><span className="q-switch" data-on={f.on || undefined} aria-hidden /></button>
      {f.on && <>
        <div className="z-clock">
          <svg viewBox="-70 -70 140 140" aria-hidden>
            <circle r={56} fill="none" stroke="var(--p-sleep)" strokeWidth={18} opacity={0.35} />
            <circle r={56} fill="none" stroke="#5cc48a" strokeWidth={18} strokeLinecap="round" pathLength={360} strokeDasharray={`${turn(eat)} 400`} transform={`rotate(${turn(min(f.start)) - 90})`} />
            {now !== null && <g transform={`rotate(${turn(now)})`}><circle cy={-56} r={12} fill="var(--u-paper)" /><circle cy={-56} r={7} fill="var(--u-ink)" /></g>}
          </svg>
          <Bean role={prefs.role} face={st?.eating ? "happy" : "calm"} size={64} bust />
          <div><b>{st ? t(st.eating ? "fast.eating" : "fast.fasting") : ""}</b><span className="u-big u-num" dir="ltr">{st ? `${Math.floor(st.minutes / 60)}:${String(st.minutes % 60).padStart(2, "0")}` : "–"}</span><small>{st ? t(st.eating ? "fast.closesIn" : "fast.opensIn") : ""}</small><small className="u-num" dir="ltr">{f.start} – {shiftTime(f.start, eat)}</small></div>
        </div>
        <div
          className="w-tabs z-tabs"
          role="radiogroup"
          aria-label={t("fast.title")}
          onKeyDown={(e) => {
            const next = nextTabId(WINDOWS, f.window, e.key, dir === "rtl");
            if (!next || next === f.window) return;
            e.preventDefault();
            set({ window: next });
            e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[WINDOWS.indexOf(next)]?.focus();
          }}
        >
          {WINDOWS.map((x) => <button key={x} data-paper role="radio" aria-checked={f.window === x} onClick={() => set({ window: x })}><span className="u-num" dir="ltr">{x}</span></button>)}
        </div>
        <label className="j-day"><Icon name="clock" className="size-6" /><span className="u-grow">{t("fast.start")}</span><b className="u-num" dir="ltr">{f.start}</b><input type="time" value={f.start} aria-label={t("fast.start")} onChange={(e) => e.target.value && set({ start: e.target.value })} /></label>
      </>}
    </section>
  );
}

const DISHES = { dolma: "🫑", tashreeb: "🍲", quzi: "🍛", kubba: "🧆", masgouf: "🐟", bamya: "🥘", tepsi: "🍆", kahi: "🥐", samoon: "🥖", kebab: "🍢", shawarma: "🌯", biryani: "🍚", pacha: "🥣" } as const;
type DishId = keyof typeof DISHES;
const DISH_IDS = Object.keys(DISHES) as DishId[];
/** The dishes as a menu: one is open on top, the rest a tap away, with 1-tap logging. */
function Dishes() {
  const { t, lang, dir } = useI18n();
  const ar = lang === "ar";
  const today = useToday();
  const tz = useSettings()?.timezone || DEFAULT_TZ;
  const [at, setAt] = useState<DishId>("dolma");
  const [nowHour, setNowHour] = useState(12);
  useEffect(() => {
    setNowHour(Math.floor(nowMinIn(tz) / 60));
  }, [tz]);
  const logDish = async () => {
    if (!today) return;
    const dishName = t(`dish.${at}` as Key);
    const slot = mealNow(today, nowHour).slot;
    if (slot === "snack") {
      await setSnackMeta(today, { name: dishName });
      offerUndo(dishName, () => setSnackMeta(today, { name: null }));
    } else {
      await setMealName(today, slot as CoreMealSlot, dishName);
      offerUndo(dishName, () => setMealName(today, slot as CoreMealSlot, null));
    }
    vibrate("done");
    toast("🍽️", dishName);
  };
  return (
    <section><h2 className="u-h2">{t("dish.title")}</h2>
      <article className="z-dish st-paper" key={at} aria-live="polite">
        <i aria-hidden>{DISHES[at]}</i>
        <div><h3 className="u-h2">{t(`dish.${at}` as Key)}</h3><b>{t(`dish.${at}.swap` as Key)}</b></div>
        <p>{t(`dish.${at}.how` as Key)}</p>
        {today && (
          <button type="button" data-paper className="st-chip-btn" data-primary style={{ gridColumn: "1 / -1", justifySelf: "start", marginTop: "0.35rem" }} onClick={() => void logDish()}>
            {DISHES[at]} {ar ? "سجّلها وجبة اليوم" : "Log as today's meal"}
          </button>
        )}
      </article>
      <div
        className="z-menu"
        role="radiogroup"
        aria-label={t("dish.title")}
        onKeyDown={(e) => {
          const next = nextTabId(DISH_IDS, at, e.key, dir === "rtl");
          if (!next || next === at) return;
          e.preventDefault();
          vibrate("tick");
          setAt(next);
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[DISH_IDS.indexOf(next)]?.focus();
        }}
      >
        {DISH_IDS.map((d) => <button key={d} data-paper role="radio" aria-checked={d === at} onClick={() => { vibrate("tick"); setAt(d); }}><i aria-hidden>{DISHES[d]}</i><b>{t(`dish.${d}` as Key)}</b></button>)}
      </div>
    </section>
  );
}
