"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { addStand, addWater, getSettings, logWaist, logWeight, deleteWaist, deleteWeight, setMood, setSleep, toggleHabit } from "@/lib/actions";
import type { Drink } from "@/lib/care";
import { nowMinIn, pastCutoff } from "@/lib/care";
import { celebrationFor, kgMilestone } from "@/lib/celebrate";
import { chime } from "@/lib/chime";
import { addDays, DEFAULT_TZ, formatDay, type Day } from "@/lib/dates";
import { db, type Habit, type Mood } from "@/lib/db";
import { slotAt } from "@/lib/duo/rules";
import { putEntry, removeEntry, restoreEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useDayCheckin, useDoneDays, useEntries, useHabits, useImported, usePrefs, useSettings, useStand, useToday, useWaists, useWater, useWeights } from "@/lib/hooks";
import { displayName, MOOD_KEYS } from "@/lib/i18n";
import { clock, closeLog, step, useLog, type LogAt, type LogOpen } from "@/lib/log";
import { isDue, scheduleOf } from "@/lib/schedule";
import { dayIsAway, habitStats } from "@/lib/streaks";
import { toast } from "@/lib/toast";
import { offerUndo, runUndo, undoNow, useUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Icon, type IconName } from "../../Icon";
import { Bean, type Face } from "../Bean";
import { Over } from "../parts";
import { useHour, useUs } from "../useUs";
import { AskShare } from "./AskShare";
import { Food } from "./Food";
import { MoreSheet, type Rare } from "./More";
import { Num } from "./Stepper";

const MOODS: Face[] = ["cry", "sad", "calm", "happy", "love"];
const RARE: Rare[] = ["measures", "workout", "journal", "drinks2", "craving", "feast", "photos"];
const RARE_ICON: Record<Rare, IconName> = { measures: "ruler", workout: "dumbbell", journal: "book", drinks2: "box", craving: "cookie", feast: "fork", photos: "camera" };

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
  const [day, setDay] = useState<Day>(open.day && open.day <= today ? open.day : today);
  const [rare, setRare] = useState<Rare | null>(() => (RARE.includes(open.at as Rare) ? (open.at as Rare) : null));
  const settings = useSettings();
  const prefs = usePrefs();
  const hour = useHour();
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
  const ready = !!settings && water !== undefined && !!checkin && !!weights && !!waists && !!lists && !!doneDays && !!drinks;

  // Opened from a number, a reminder or the widget: go to that item and light it for a moment.
  const at = open.at === "drinks" ? "tea" : open.at;
  useEffect(() => {
    if (!ready || !at) return;
    document.getElementById(`log-${at}`)?.scrollIntoView({ block: "center" });
  }, [ready, at]);

  // A new low or the goal gets its cheer once the number has settled, not on every tenth on the way.
  const cheer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settle = (kg: number) => {
    clearTimeout(cheer.current);
    cheer.current = setTimeout(async () => {
      const [s, all] = await Promise.all([getSettings(), db.weights.toArray()]);
      if (all.find((x) => x.day === day && !x.deleted)?.weightKg !== kg) return;
      const others = all.filter((x) => !x.deleted && x.day !== day).map((x) => x.weightKg);
      const win = kgMilestone(s.startWeightKg, others.length ? Math.min(...others) : null, kg, s.goalWeightKg);
      if (win) toast(win.kind === "goal" ? "🏆" : "🎉", win.kind === "goal" ? t("kgwin.goal") : t("kgwin.five", { n: win.down }), 4200);
    }, 1600);
  };

  const move = (by: number) => {
    vibrate("tick");
    setDay((d) => (addDays(d, by) > today ? d : addDays(d, by)));
  };
  const name = day === today ? t("tg.today") : day === addDays(today, -1) ? w("log.yesterday") : formatDay(day, { weekday: "long", day: "numeric", month: "short" });
  const lit = (id: LogAt | "tea") => at === id;

  let body: ReactNode = null;
  if (ready && settings && checkin && weights && waists && lists && doneDays && drinks) {
    const glasses = water?.count ?? 0;
    const goal = settings.waterGoal || 8;
    const glass = (by: 1 | -1) => () => {
      undoable(`water ${day}`, async () => {
        const now = (await db.water.get(day))?.count ?? 0;
        await addWater(day, glasses - now);
      });
      void addWater(day, by);
    };

    const cups = (type: Drink) => drinks.filter((e) => e.day === day && e.data.type === type);
    const cup = (type: Drink, by: 1 | -1) => async () => {
      if (by > 0) {
        const e = await putEntry({ kind: "drink", day, data: { type } });
        offerUndo("", () => removeEntry(e.id));
      } else {
        const e = cups(type)[0];
        if (!e) return;
        await removeEntry(e.id);
        offerUndo("", () => restoreEntry(e.id));
      }
    };
    const drink = (type: "tea" | "coffee", icon: IconName) => {
      const n = cups(type).length;
      return <Num key={type} id={`log-${type}`} lit={lit(type as "tea")} icon={icon} title={w(`log.${type}`)} value={String(n)} tone="u-coral" onMinus={n ? () => void cup(type, -1)() : null} onPlus={() => void cup(type, 1)()} />;
    };
    const late = day === today && cups("tea").length + cups("coffee").length > 0 && pastCutoff(prefs.caffeineCutoff, nowMinIn(settings.timezone || DEFAULT_TZ));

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
    const rares = RARE.filter((r) => (r === "journal" ? settings.showNotes : r === "photos" || r === "workout" || r === "craving" ? day === today : true));

    body = (
      <>
        {settings.showMeals && <Food us={us} day={day} today={today} now={day === today ? slotAt(hour ?? 12) : null} lit={lit("food")} />}

        <Num id="log-water" wide lit={lit("water")} icon="drop" title={w("log.water")} value={String(glasses)} unit={`/ ${goal}`} tone="u-skybg" full={glasses / goal} onMinus={glasses ? glass(-1) : null} onPlus={glass(1)} />

        {drink("tea", "leaf")}
        {drink("coffee", "coffee")}
        {late && <p className="u-quiet" style={{ fontWeight: 600 }}>{t("drink.late", { time: prefs.caffeineCutoff })}</p>}

        {settings.showMood && (
          <div id="log-mood" className={`l-moods ${myRole === "bride" ? "u-sun" : "u-blue"}`} role="group" aria-label={w("log.mood")} data-set={checkin.mood || undefined} data-lit={lit("mood") || undefined}>
            {MOODS.map((f, i) => (
              <button key={f} aria-label={t(MOOD_KEYS[i])} aria-pressed={checkin.mood === i + 1} onClick={() => {
                vibrate("tap");
                const was = checkin.mood;
                undoable(`mood ${day}`, () => setMood(day, was));
                void setMood(day, was === i + 1 ? null : ((i + 1) as Mood));
              }}><Bean role={myRole} face={f} size={52} bust /></button>
            ))}
          </div>
        )}

        {settings.showSleep && (
          <Num id="log-sleep" lit={lit("sleep")} icon="moon" title={w("log.sleep")} value={clock(hours)} tone="u-mist" carried={slept == null} onKeep={() => { vibrate("done"); putSleep(hours); }} fromWatch={slept != null && watch?.sleep === slept}
            onMinus={() => putSleep(step(hours, 0.25, -1, 0.5, 16))} onPlus={() => putSleep(step(hours, 0.25, 1, 0.5, 16))} />
        )}
        <Num id="log-weight" lit={lit("weight")} icon="scale" title={w("log.weight")} value={kg.toFixed(1)} unit={w("kg")} tone="u-mist" carried={!kgToday} onKeep={() => { vibrate("done"); putKg(kg); }}
          onMinus={() => putKg(step(kg, 0.1, -1, 20, 400))} onPlus={() => putKg(step(kg, 0.1, 1, 20, 400))} />

        {due.length > 0 && (
          <section id="log-habits" className="l-group" data-lit={undefined}>
            <h2 className="u-h2">{w("log.ticks")}</h2>
            <div className="l-ticks">
              {due.map((h) => {
                const done = isDone(h.id);
                return (
                  <button key={h.id} className="l-tick" role="checkbox" aria-checked={done} onClick={() => { vibrate(done ? "tick" : "done"); void tick(h); }}>
                    <span className="u-grow">{displayName(h.name, lang)}</span>
                    <span className="u-tick" data-on={done} data-role={myRole}>{done && <Icon name="check" className="size-5" />}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section className="l-group">
          <h2 className="u-h2">{w("log.more")}</h2>
          <div className="l-pair">
            {settings.showWaist && (
              <Num id="log-waist" wide lit={lit("waist")} icon="ruler" title={w("log.waist")} value={cm % 1 ? cm.toFixed(1) : String(cm)} unit={w("cm")} tone="u-mist" carried={!cmToday} onKeep={() => { vibrate("done"); putCm(cm); }}
                onMinus={() => putCm(step(cm, 0.5, -1, 40, 200))} onPlus={() => putCm(step(cm, 0.5, 1, 40, 200))} />
            )}
            <Num id="log-energy" lit={lit("energy")} icon="flame" title={w("log.energy")} value={String(power)} unit="/ 5" tone="u-mist" carried={!energy} onKeep={() => { vibrate("done"); putEnergy(power); }}
              onMinus={power > 1 ? () => putEnergy(power - 1) : null} onPlus={power < 5 ? () => putEnergy(power + 1) : null} />
            {settings.showStands && <Num id="log-stand" lit={lit("stand")} icon="stand" title={w("log.stand")} value={String(up)} unit={`/ ${settings.standGoal || 8}`} tone="u-mist" onMinus={up ? () => putStand(-1) : null} onPlus={() => putStand(1)} />}
          </div>
          <div className="l-more">
            {rares.map((r) => (
              <button key={r} onClick={() => { vibrate("tap"); setRare(r); }}><Icon name={RARE_ICON[r]} className="size-6" /><span className="u-grow">{w(r === "drinks2" ? "log.other" : `log.${r}`)}</span></button>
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
      head={
        <header className="l-head">
          <button className="u-round u-mist" onClick={closeLog} aria-label={w("close")}><Icon name="close" className="size-6" /></button>
          <div className="l-day">
            <button className="u-round" onClick={() => move(-1)} aria-label={w("log.before")}><Icon name="chevronLeft" className="size-6" /></button>
            <h1 className="u-h">{name}</h1>
            <button className="u-round" disabled={day === today} onClick={() => move(1)} aria-label={w("log.after")} style={day === today ? { opacity: 0.25 } : undefined}><Icon name="chevronRight" className="size-6" /></button>
          </div>
          {undo ? <button className="u-round l-undo" aria-label={w("log.undo")} onClick={() => { vibrate("tap"); last = null; void runUndo(); }}><Icon name="undo" className="size-6" /></button> : <span />}
        </header>
      }
    >
      {us.s.phase === "paired" && us.me && <AskShare us={us} />}
      <div className="l" aria-busy={!ready}>{body}</div>
    </Over>
    {/* The older cards bring their own look, so they open beside the log and not inside its styles. */}
    <MoreSheet which={rare} close={() => setRare(null)} day={day} />
    </>
  );
}
