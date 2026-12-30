"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { addStand, addWater, getSettings, logWaist, logWeight, deleteWaist, deleteWeight, setMood, setSleep, toggleHabit } from "@/lib/actions";
import type { Drink } from "@/lib/care";
import { nowMinIn, pastCutoff } from "@/lib/care";
import { celebrationFor, kgMilestone } from "@/lib/celebrate";
import { chime } from "@/lib/chime";
import { addDays, DEFAULT_TZ, formatDay, weekday, type Day } from "@/lib/dates";
import { applyQuickActions } from "@/lib/applyQuickActions";
import { db, type Habit } from "@/lib/db";
import { show } from "@/lib/duo/overlay";
import { mealNow } from "@/lib/duo/rules";
import { putEntry, removeEntry, restoreEntry } from "@/lib/entries";
import { burst } from "@/lib/burst";
import { playWaterChime } from "@/lib/clicks";
import { feels } from "@/lib/feel";
import { vibrate } from "@/lib/haptics";
import { useDayCheckin, useDoneDays, useEntries, useHabits, useImported, usePrefs, useSettings, useStand, useToday, useWaists, useWater, useWeights } from "@/lib/hooks";
import { clock, closeLog, step, useLog, type LogAt, type LogOpen } from "@/lib/log";
import { byUse, keptOpen, notedOn, REST, spans, usedLately, type Rest, type Used } from "@/lib/logUse";
import { isDue, scheduleOf } from "@/lib/schedule";
import { dayIsAway, habitStats } from "@/lib/streaks";
import { toast } from "@/lib/toast";
import { offerUndo, runUndo, undoNow, useUndo } from "@/lib/undo";
import { parseQuickLog, type ParsedAction } from "@/lib/quickParse";
import { useI18n } from "@/lib/useI18n";
import { Icon, type IconName } from "../../Icon";
import { Bean } from "../Bean";
import { Over } from "../parts";
import { useHour, useUs } from "../useUs";
import { firstOn } from "@/lib/prefs";
import { inTurn } from "../health/data";
import { MOOD_FACES } from "../health/Tiles";
import { AskShare } from "./AskShare";
import { Coffee, Glass, Tea } from "./art";
import { Food } from "./Food";
import { NightPan } from "./NightPan";
import { MoodCard } from "./Mood";
import { MoreSheet, type Rare } from "./More";
import { Cup, Mini, Num } from "./Stepper";
import { Ticks } from "./Ticks";

const RARE: Rare[] = ["measures", "workout", "journal", "drinks2", "craving", "feast", "photos"];
const REST_ICON: Record<Rest, IconName> = { waist: "ruler", energy: "flame", stand: "stand", measures: "tape", workout: "dumbbell", journal: "book", drinks2: "box", craving: "cookie", feast: "fork", photos: "camera" };

export function LogHost() {
  const open = useLog();
  const today = useToday();
  return open && today ? <Log key={open.n} open={open} today={today} /> : null;
}

let last: { key: string; id: number } | null = null;
/** One press on Undo takes back a whole run of taps on the same thing, not just the last one. */
function undoable(key: string, restore: () => Promise<unknown>) {
  const now = undoNow();
  if (now && last?.key === key && now.id === last.id) offerUndo("", now.undo);
  else offerUndo("", async () => void (await restore()));
  last = { key, id: undoNow()!.id };
}

/** Everything he or she notes down, on one screen: open, tap, close. */
function Log({ open, today }: { open: LogOpen; today: Day }) {
  const us = useUs();
  const { w, myRole } = us;
  const { t, lang } = useI18n();
  const [asked, setDay] = useState<Day>(open.day ?? today);
  // The phone's own day can turn out to be an earlier one once its time zone is known.
  const day = asked > today ? today : asked;
  const [rare, setRare] = useState<Rare | null>(() => (RARE.includes(open.at as Rare) ? (open.at as Rare) : null));
  const settings = useSettings();
  const prefs = usePrefs();
  const hour = useHour();
  // The order of the habits follows the clock at the moment the log opens.
  const [opened] = useState(() => nowMinIn(DEFAULT_TZ));
  const [night, setNight] = useState(false);
  const warned = useRef(false);
  const [poured, setPoured] = useState(0);
  const water = useWater(day);
  const checkin = useDayCheckin(day);
  const watch = useImported(day);
  const weights = useWeights();
  const waists = useWaists();
  const stand = useStand(day);
  const drinks = useEntries("drink");
  const energies = useEntries("energy");
  const lists = useHabits();
  const doneDays = useDoneDays();
  const undo = useUndo();
  // What was noted before this day was opened starts out small. It's read once, so nothing shrinks or moves under a finger.
  const [noted, setNoted] = useState<{ day: Day; ids: ReadonlySet<string> } | null>(null);
  const [used, setUsed] = useState<Used | null>(null);
  const [grown, setGrown] = useState<ReadonlySet<string>>(() => new Set(open.at === "habits" ? ["did"] : open.at ? [open.at] : []));
  const grow = (id: string) => setGrown((g) => new Set(g).add(id));
  useEffect(() => {
    let on = true;
    void notedOn(day).then((ids) => on && setNoted({ day, ids }));
    return () => {
      on = false;
    };
  }, [day]);
  useEffect(() => void usedLately(today).then(setUsed), [today]);
  const small = (id: string) => !!noted?.ids.has(id) && !grown.has(id);
  const ready = noted?.day === day && !!used && !!settings && water !== undefined && !!checkin && !!weights && !!waists && !!lists && !!doneDays && !!drinks;

  // Opened from a number, a reminder or the widget: go to that item and light it for a moment.
  const at = open.at === "drinks" ? "tea" : open.at;
  useEffect(() => {
    if (!ready || !at) return;
    document.getElementById(`log-${at}`)?.scrollIntoView({ block: "center" });
  }, [ready, at]);

  // A new low or the goal gets its cheer once the number has settled, not on every tenth on the way.
  const alive = useRef(true);
  const cheer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => {
    alive.current = false;
    clearTimeout(cheer.current);
  }, []);
  const settle = (kg: number) => {
    clearTimeout(cheer.current);
    cheer.current = setTimeout(() => {
      void (async () => {
        try {
          const [s, all] = await Promise.all([getSettings(), db.weights.toArray()]);
          if (!alive.current || all.find((x) => x.day === day && !x.deleted)?.weightKg !== kg) return;
          const others = all.filter((x) => !x.deleted && x.day !== day).map((x) => x.weightKg);
          const win = kgMilestone(s.startWeightKg, others.length ? Math.min(...others) : null, kg, s.goalWeightKg);
          if (win) toast(win.kind === "goal" ? "🏆" : "🎉", win.kind === "goal" ? t("kgwin.goal") : t("kgwin.five", { n: win.down }), 4200);
        } catch {}
      })();
    }, 1600);
  };

  const move = (by: number) => {
    vibrate("tick");
    if (addDays(day, by) <= today) setDay(addDays(day, by));
  };
  const name = day === today ? t("tg.today") : day === addDays(today, -1) ? w("log.yesterday") : formatDay(day, { weekday: "long", day: "numeric", month: "short" });
  const lit = (id: LogAt | "tea") => at === id;

  let body: ReactNode = null;
  if (ready && settings && checkin && weights && waists && lists && doneDays && drinks) {
    const glasses = water?.count ?? 0;
    const goal = settings.waterGoal || 8;
    const glassBy = (by: number) => () => {
      undoable(`water ${day}`, async () => {
        const now = (await db.water.get(day))?.count ?? 0;
        await addWater(day, glasses - now);
      });
      void addWater(day, by);
      if (by > 0) {
        setPoured((n) => n + 1);
        if (feels("clicks")) playWaterChime(glasses + by);
        if (glasses < goal && glasses + by >= goal) {
          vibrate("done");
          burst(document.querySelector("#log-water .l-art"), myRole, 16);
        } else {
          vibrate("tap");
        }
      }
    };
    const glass = (by: 1 | -1) => glassBy(by);

    const cups = (type: Drink) => drinks.filter((e) => e.day === day && e.data.type === type);
    const cup = (type: Drink, by: 1 | -1) => async () => {
      if (by > 0) {
        const e = await putEntry({ kind: "drink", day, data: { type } });
        offerUndo("", () => removeEntry(e.id));
        // Said once, over the page: a line between the cups and the habits would push everything down.
        if (!warned.current && day === today && type !== "other" && pastCutoff(prefs.caffeineCutoff, nowMinIn(settings.timezone || DEFAULT_TZ))) { warned.current = true; toast("☕", t("drink.late", { time: prefs.caffeineCutoff })); }
      } else {
        const e = cups(type)[0];
        if (!e) return;
        await removeEntry(e.id);
        offerUndo("", () => restoreEntry(e.id));
      }
    };
    const drink = (type: "tea" | "coffee") => {
      const n = cups(type).length;
      return <Cup id={`log-${type}`} lit={lit(type as "tea")} art={type === "tea" ? <Tea on={n > 0} size={40} /> : <Coffee on={n > 0} size={40} />} title={w(`log.${type}`)} n={n} onMinus={n ? () => void cup(type, -1)() : null} onPlus={() => void cup(type, 1)()} />;
    };

    const kgToday = weights.find((x) => x.day === day);
    const kg = kgToday?.weightKg ?? weights.filter((x) => x.day < day).at(-1)?.weightKg ?? settings.startWeightKg;
    const putKg = (next: number) => {
      const was = kgToday?.weightKg;
      undoable(`weight ${day}`, () => (was == null ? deleteWeight(day) : logWeight(day, was)));
      void logWeight(day, next);
      settle(next);
    };
    const cmToday = waists.find((x) => x.day === day);
    const cm = cmToday?.cm ?? waists.filter((x) => x.day < day).at(-1)?.cm ?? 90;
    const putCm = (next: number) => {
      const was = cmToday?.cm;
      undoable(`waist ${day}`, () => (was == null ? deleteWaist(day) : logWaist(day, was)));
      void logWaist(day, next);
    };
    const energy = energies?.find((e) => e.day === day);
    const power = Math.min(5, Math.max(1, Number(energy?.data.level) || 3));
    const putEnergy = (level: number) => {
      const was = energy;
      undoable(`energy ${day}`, () => (was ? putEntry({ id: was.id, kind: "energy", day, data: was.data }) : removeEntry(`energy-${day}`)));
      void putEntry({ id: `energy-${day}`, kind: "energy", day, data: { level } });
    };
    const up = stand?.count ?? 0;
    const putStand = (by: number) => {
      undoable(`stand ${day}`, async () => addStand(day, up - ((await db.stands.get(day))?.count ?? 0)));
      void addStand(day, by);
    };
    const slept = checkin.sleep;
    const hours = slept ?? 7.5;
    const putSleep = (next: number) => {
      undoable(`sleep ${day}`, () => setSleep(day, slept));
      void setSleep(day, next);
    };

    const due = [...lists.habits, ...(settings.supplementsEnabled ? lists.supplements : [])].filter((h) => (h.startDay <= day && isDue(scheduleOf(h), day)) || doneDays.get(h.id)?.has(day));
    const isDone = (id: string) => doneDays.get(id)?.has(day) ?? false;
    const tick = async (h: Habit) => {
      const done = await toggleHabit(h.id, day);
      undoable(`tick ${h.id} ${day} ${done}`, () => toggleHabit(h.id, day));
      if (!done || day !== today || h.kind !== "habit") return;
      const mine = due.filter((x) => x.kind === "habit");
      const all = mine.every((x) => x.id === h.id || isDone(x.id));
      const days = new Set(doneDays.get(h.id)).add(day);
      const streak = habitStats(days, h.startDay, today, scheduleOf(h), (d) => dayIsAway(d, settings.awayFrom, settings.awayUntil)).current;
      const c = celebrationFor(h, streak, all, mine.length, lang);
      if (c) toast(c.emoji, c.text);
      if (all) chime();
    };
    const turn = inTurn(due, day === today ? opened : 0, prefs.auto, firstOn(prefs.first, day));
    const early = grown.has("did") ? [] : turn.filter((h) => small(h.id) && isDone(h.id)), still = turn.filter((h) => !early.includes(h));

    // Mood, sleep and weight in their usual order, each small once it's noted.
    const once: { id: "mood" | "sleep" | "weight"; mini: boolean }[] = [
      ...(settings.showMood ? [{ id: "mood" as const, mini: small("mood") && !!checkin.mood }] : []),
      ...(settings.showSleep ? [{ id: "sleep" as const, mini: small("sleep") && slept != null }] : []),
      { id: "weight" as const, mini: small("weight") && !!kgToday },
    ];
    const faces = !once[0].mini && once[0].id === "mood";
    const sized = faces ? once.slice(1) : once;
    const size = spans(sized.map((x) => x.mini));

    const rest = byUse(REST.filter((r) => (r === "waist" ? settings.showWaist : r === "stand" ? settings.showStands : r === "journal" ? settings.showNotes : r === "photos" || r === "workout" || r === "craving" ? day === today : true)), used);
    const nums = rest.filter((r) => (keptOpen(r, used) || grown.has(r)) && (r === "waist" || r === "energy" || r === "stand"));
    const restNum = (r: Rest) => r === "waist" ? (
      <Num key={r} id="log-waist" wide lit={lit("waist")} icon="ruler" title={w("log.waist")} value={cm % 1 ? cm.toFixed(1) : String(cm)} unit={w("cm")} tone="u-mist" carried={!cmToday} onKeep={() => { vibrate("done"); putCm(cm); }}
        onMinus={() => putCm(step(cm, 0.5, -1, 40, 200))} onPlus={() => putCm(step(cm, 0.5, 1, 40, 200))} />
    ) : r === "energy" ? (
      <Num key={r} id="log-energy" wide lit={lit("energy")} icon="flame" title={w("log.energy")} value={String(power)} unit="/ 5" tone="u-mist" carried={!energy} onKeep={() => { vibrate("done"); putEnergy(power); }}
        onMinus={power > 1 ? () => putEnergy(power - 1) : null} onPlus={power < 5 ? () => putEnergy(power + 1) : null} />
    ) : (
      <Num key={r} id="log-stand" wide lit={lit("stand")} icon="stand" title={w("log.stand")} value={String(up)} unit={`/ ${settings.standGoal || 8}`} tone="u-mist" onMinus={up ? () => putStand(-1) : null} onPlus={() => putStand(1)} />
    );

    body = (
      <>
        <QuickBar lang={lang} onApply={async (actions) => {
          const n = await applyQuickActions(actions, { day, hour, role: myRole, emit: false });
          vibrate("done");
          toast("✨", lang === "ar" ? `تم تسجيل ${n}` : `Logged ${n}`);
        }} />

        {small("water") && glasses >= goal ? (
          <Mini id="log-water" wide art={<Glass full={1} width={30} />} title={w("log.water")} value={`${glasses} / ${goal}`} onOpen={() => grow("water")} />
        ) : (
          <>
          <Num id="log-water" wide main lit={lit("water")} icon="drop" art={<Glass full={glasses / goal} drop={poured} />} title={w("log.water")} value={String(glasses)} unit={`/ ${goal}`} tone="u-skybg" onMinus={glasses ? glass(-1) : null} onPlus={glass(1)} />
          <div className="up-qchips" style={{ marginTop: "-0.25rem", justifyContent: "center" }}>
            <button data-paper type="button" onClick={glassBy(2)}>+2</button>
            <button data-paper type="button" onClick={glassBy(3)}>+3 {lang === "ar" ? "بطل" : "bottle"}</button>
          </div>
          </>
        )}

        <div className="l-cups">{drink("tea")}{drink("coffee")}</div>

        {due.length > 0 && (
          <Ticks us={us} day={day} open={still} early={early} all={due} isDone={isDone} onEarly={() => grow("did")} onEdit={() => { vibrate("tap"); closeLog(); show({ k: "habits" }); }}
            onTick={(h, from) => { const done = isDone(h.id); vibrate(done ? "off" : "done"); if (!done) burst(from, myRole, 7); void tick(h); }} />
        )}

        {day === today && settings.gymDays?.includes(String(weekday(day))) && (
          <button data-paper className="u-btn u-btn-soft" style={{ width: "100%", marginBottom: "0.75rem" }} onClick={() => { vibrate("tap"); setRare("workout"); }}>
            <Icon name="dumbbell" className="size-6" />{lang === "ar" ? "اليوم يوم تمرين — سجّل" : "Gym day — log sets"}
          </button>
        )}

        {settings.showMeals && <Food us={us} day={day} today={today} now={mealNow(today, hour ?? 12)} lit={lit("food")} />}

        {faces && <MoodCard key={`mood${day}`} us={us} day={day} mood={checkin.mood} lit={lit("mood")} onPick={(m) => { const was = checkin.mood; undoable(`mood ${day}`, () => setMood(day, was)); void setMood(day, m); }} />}
        {sized.map(({ id, mini }, i) => {
          const wide = size[i] === "wide";
          if (id === "mood") return <Mini key={id} id="log-mood" wide={wide} art={<Bean role={myRole} face={MOOD_FACES[(checkin.mood ?? 3) - 1]} size={44} bust />} title={w("log.mood")} onOpen={() => grow("mood")} />;
          if (id === "sleep") return mini ? <Mini key={id} id="log-sleep" wide={wide} icon="moon" title={w("log.sleep")} value={clock(hours)} onOpen={() => grow("sleep")} /> : (
            <Num key={id} id="log-sleep" wide={wide} lit={lit("sleep")} icon="moon" title={w("log.sleep")} value={clock(hours)} tone="u-mist" carried={slept == null} onKeep={() => { vibrate("done"); putSleep(hours); }} fromWatch={slept != null && watch?.sleep === slept}
              onWhen={() => { vibrate("tap"); setNight(true); }} slide={{ at: hours, by: 0.25, min: 0.5, max: 16, long: 4, show: clock, put: putSleep }} onMinus={() => putSleep(step(hours, 0.25, -1, 0.5, 16))} onPlus={() => putSleep(step(hours, 0.25, 1, 0.5, 16))} />
          );
          return mini ? <Mini key={id} id="log-weight" wide={wide} icon="scale" title={w("log.weight")} value={kg.toFixed(1)} unit={wide ? w("kg") : undefined} onOpen={() => grow("weight")} /> : (
            <Num key={id} id="log-weight" wide={wide} lit={lit("weight")} icon="scale" title={w("log.weight")} value={kg.toFixed(1)} unit={w("kg")} tone="u-mist" carried={!kgToday} onKeep={() => { vibrate("done"); putKg(kg); }}
              slide={{ at: kg, by: 0.1, min: 20, max: 400, long: 10, show: (v) => v.toFixed(1), put: (v) => putKg(Math.round(v * 10) / 10) }} onMinus={() => putKg(step(kg, 0.1, -1, 20, 400))} onPlus={() => putKg(step(kg, 0.1, 1, 20, 400))} />
          );
        })}

        <section className="l-group">
          <h2 className="u-h2">{w("log.more")}</h2>
          {nums.length > 0 && <div className="l-pair">{nums.map(restNum)}</div>}
          <div className="l-more">
            {rest.filter((r) => !nums.includes(r)).map((r) => (
              <button data-paper key={r} onClick={() => { vibrate("tap"); if (r === "waist" || r === "energy" || r === "stand") grow(r); else setRare(r); }}><i><Icon name={REST_ICON[r]} className="size-7" /></i>{w(r === "drinks2" ? "log.other" : `log.${r}`)}</button>
            ))}
          </div>
        </section>
      </>
    );
  }

  return (
    <>
    <Over
      onClose={closeLog}
      title=""
      head={(leave) => (
        <header className="l-head">
          <button data-paper className="u-round u-mist" onClick={leave} aria-label={w("close")}><Icon name="close" className="size-6" /></button>
          <div className="l-day">
            <button data-paper className="u-round" onClick={() => move(-1)} aria-label={w("log.before")}><Icon name="chevronLeft" className="size-6" /></button>
            <h1 className="u-h">{name}</h1>
            <button data-paper className="u-round" disabled={day === today} onClick={() => move(1)} aria-label={w("log.after")} style={day === today ? { opacity: 0.25 } : undefined}><Icon name="chevronRight" className="size-6" /></button>
          </div>
          {undo ? <button data-paper className="u-round l-undo" aria-label={w("log.undo")} onClick={() => { vibrate("tap"); last = null; void runUndo(); }}><Icon name="undo" className="size-6" /></button> : <span />}
        </header>
      )}
    >
      {us.s.phase === "paired" && us.me && <AskShare us={us} />}
      <div className="l" aria-busy={!ready}>{body}</div>
    </Over>
    {/* The older cards bring their own look, so they open beside the log and not inside its styles. */}
    {night && checkin && <NightPan us={us} day={day} hours={checkin.sleep} close={() => setNight(false)} />}
    <MoreSheet which={rare} close={() => setRare(null)} day={day} />
    </>
  );
}

/** Natural-language bilingual quick multi-log bar ("2 water 81.5kg slept 7.5h" / "كاسين ماي وزن 81.5"). */
function QuickBar({ lang, onApply }: { lang: "en" | "ar"; onApply: (a: ParsedAction[]) => Promise<void> }) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const parsed = parseQuickLog(text);
  const ar = lang === "ar";
  const quickTap = (cmd: string) => {
    const actions = parseQuickLog(cmd);
    if (actions.length) void onApply(actions);
  };
  return (
    <>
      <form className="up-qbar" onSubmit={(e) => { e.preventDefault(); if (parsed.length) { void onApply(parsed); setText(""); } }}>
        <input ref={inputRef} value={text} dir="auto" placeholder={ar ? "سريع: كاسين ماي، هدوء 5، وقفة، ملاحظة: ..." : "Quick: 2 water, calm 5, 1 stand, note: ..."} onChange={(e) => setText(e.target.value)} />
        {parsed.length > 0 && <button data-paper type="submit" className="u-round u-go" aria-label={ar ? "سجّل" : "Log"}><Icon name="check" className="size-5" /></button>}
      </form>
      {parsed.length > 0 ? (
        <div className="up-qchips">
          {parsed.map((a, i) => <button data-paper key={i} type="button" onClick={() => { void onApply([a]); setText(""); }}>{a.label[lang]}</button>)}
        </div>
      ) : !text.trim() ? (
        <div className="up-qchips">
          <button data-paper type="button" onClick={() => quickTap("2 water")}>+2 💧</button>
          <button data-paper type="button" onClick={() => quickTap("tea")}>🍵</button>
          <button data-paper type="button" onClick={() => quickTap("calm 5")}>🧘 5m</button>
          <button data-paper type="button" onClick={() => quickTap("1 stand")}>🧍 +1</button>
          <button data-paper type="button" onClick={() => { setText(ar ? "ملاحظة: " : "note: "); inputRef.current?.focus(); }}>{ar ? "📓 ملاحظة" : "📓 Note"}</button>
        </div>
      ) : null}
    </>
  );
}
