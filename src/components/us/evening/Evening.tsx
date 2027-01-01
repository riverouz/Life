"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { addWater, setMood, toggleHabit } from "@/lib/actions";
import { sortLine } from "@/lib/brainDump";
import { burst } from "@/lib/burst";
import { nowMinIn } from "@/lib/care";
import { chime } from "@/lib/chime";
import { addDays, daysBetween, DEFAULT_TZ, weekday, type Day } from "@/lib/dates";
import type { Habit, Mood } from "@/lib/db";
import { useDraft } from "@/lib/drafts";
import { jobName } from "@/lib/duo/jobs";
import { show } from "@/lib/duo/overlay";
import { putEntry, removeEntry, updatePrefs } from "@/lib/entries";
import { EVENING_KIND, eveningId, eveningOf, eveningRun, eveningSteps, type EveningStep } from "@/lib/evening";
import { useDayCheckin, useDoneDays, useEntries, useHabits, usePrefs, useSets, useSettings, useWater } from "@/lib/hooks";
import { displayName, MOOD_KEYS, t } from "@/lib/i18n";
import { firstOn } from "@/lib/prefs";
import { isDue, scheduleOf } from "@/lib/schedule";
import { USUAL_GOAL } from "@/lib/stats";
import { dayIsAway } from "@/lib/streaks";
import { TASK_KIND, tasksFor, tasksOf } from "@/lib/brainDump";
import { putTask, tickTask } from "@/lib/tasks";
import { offerUndo } from "@/lib/undo";
import { weekGym, workoutDays } from "@/lib/workouts";
import { Icon, type IconName } from "../../Icon";
import { nextTabId } from "../../Segments";
import { vibrate } from "../../ui";
import { Bean, type Face } from "../Bean";
import { asHabit, LOOK } from "../health/data";
import { Rings } from "../health/Rings";
import { rowOf } from "../health/Board";
import { MOOD_FACES } from "../health/Tiles";
import { Glass } from "../log/art";
import { WhyChips } from "../log/Mood";
import { Num } from "../log/Stepper";
import { Moon, Stars } from "../night/art";
import { Over } from "../parts";
import { useJobs } from "../useJobs";
import { useNight, type Us } from "../useUs";

/** The moon behind it fills as the evening goes on: one phase for each page. */
function Phase({ v }: { v: number }) {
  // A new moon, then a crescent that grows until it is full.
  const x = 14 * (1 - 2 * Math.min(1, v));
  return (
    <svg viewBox="-16 -16 32 32" width={26} aria-hidden>
      <circle r={13} fill="currentColor" opacity={0.22} />
      {v > 0 && <path d={`M0 -13A13 13 0 0 1 0 13A${Math.max(0.01, Math.abs(x)).toFixed(2)} 13 0 0 ${x > 0 ? 0 : 1} 0 -13Z`} fill="#ffe9a8" />}
    </svg>
  );
}

/** Closing the day: what is still open, how it was, what comes first tomorrow. A thumb is enough for all of it. */
export function Evening({ us, day: asked, close }: { us: Us; day?: Day; close: () => void }) {
  const { w, lang, today, myRole } = us;
  const settings = useSettings(), prefs = usePrefs(), lists = useHabits(), done = useDoneDays();
  const [nowMin, setNowMin] = useState<number | null>(asked ? 0 : null);
  const hasSettings = !!settings;
  const tz = settings?.timezone || DEFAULT_TZ;
  useEffect(() => {
    if (asked || !hasSettings) return;
    setNowMin(nowMinIn(tz));
  }, [asked, hasSettings, tz]);
  const day: Day = asked ?? (nowMin !== null ? eveningOf(today, nowMin) ?? today : today);
  const water = useWater(day), checkin = useDayCheckin(day), rows = useEntries(TASK_KIND), evenings = useEntries(EVENING_KIND);
  const [at, setAt] = useState(0);
  // Which pages there are, and what was still open, is settled once: nothing goes away under a finger.
  const [plan, setPlan] = useState<{ steps: EveningStep[]; open: ReadonlySet<string>; water: boolean } | null>(null);
  const ready = nowMin !== null && !!settings && !!lists && !!done && water !== undefined && !!checkin && !!rows && !!evenings;
  const goal = settings?.waterGoal || 8, glasses = water?.count ?? 0;
  const off = !!settings && dayIsAway(day, settings.awayFrom, settings.awayUntil);
  const all = !lists || off ? [] : [...lists.habits, ...(settings?.supplementsEnabled ? lists.supplements : [])];
  const due = (d: Day) => all.filter((h) => isDue(scheduleOf(h), d));
  const tasks = rows ? tasksFor(tasksOf(rows), day) : [];
  const isDone = (h: Habit) => tasks.find((x) => x.id === h.id)?.done ?? done?.get(h.id)?.has(day) ?? false;
  const today_ = [...due(day), ...tasks.map(asHabit)];
  if (ready && !plan) {
    const open = today_.filter((h) => !isDone(h)), short = glasses < goal;
    setPlan({ open: new Set(open.map((h) => h.id)), water: short, steps: eveningSteps({ open: open.length, waterShort: short, showMood: settings.showMood, mood: checkin.mood }) });
  }
  const step = plan?.steps[at];
  const page = useRef<HTMLDivElement>(null);
  const go = (n: number) => { setAt(n); page.current?.closest(".u-over")?.scrollTo(0, 0); };
  // The last page closes the day: said once, and the reminder stays quiet tonight.
  const ended = step === "end";
  useEffect(() => {
    if (!ended) return;
    vibrate("done");
    void putEntry({ id: eveningId(day), kind: EVENING_KIND, day, data: { at: new Date().toISOString() } });
  }, [ended, day]);
  if (!plan || !step || !settings || !done || !checkin || !evenings) return <Over title="" tone="k-over" onClose={close}><span /></Over>;

  const list = today_.filter((h) => plan.open.has(h.id)), left = list.filter((h) => !isDone(h)).length;
  const tick = (h: Habit, el: Element) => {
    const on = isDone(h), task = tasks.find((x) => x.id === h.id);
    vibrate(on ? "off" : "done");
    if (!on) { burst(el.querySelector("i"), myRole, 9); if (left === 1) chime(); }
    void (task ? tickTask(task) : toggleHabit(h.id, day));
  };
  const next = <button data-paper className="u-btn k-next" onClick={() => { vibrate("tap"); go(at + 1); }}>{w("pair.next")}</button>;
  let body: ReactNode;
  if (step === "left") body = (
    <>
      <div className="k-say"><span className="u-grow"><h2 className="u-h">{w(left || (plan.water && glasses < goal) ? "eve.left" : "hab.alldone")}</h2>{left > 0 && <b className="u-big u-num">{left}</b>}</span><Bean role={myRole} face={left ? "calm" : "star"} size={112} bust touch act={{ key: left, do: left ? "hop" : ["party", "dance"] }} /></div>
      <div className="lk-habs k-board">
        {list.map((h, i) => { const on = isDone(h); return (
          <button key={h.id} data-paper className="lk-hab" data-of={rowOf(i, list.length)} role="checkbox" aria-checked={on} aria-label={displayName(h.name, lang)} onClick={(e) => tick(h, e.currentTarget.querySelector(".lk-disc") ?? e.currentTarget)}>
            <span className="lk-disc" aria-hidden><i>{h.emoji}</i>{on && <span className="lk-yes"><Icon name="check" className="size-5" draw /></span>}</span><b dir="auto">{displayName(h.name, lang)}</b>
          </button>); })}
      </div>
      {plan.water && <Num wide main icon="drop" art={<Glass full={glasses / goal} />} title={w("log.water")} value={String(glasses)} unit={`/ ${goal}`} tone="k-paper" onMinus={glasses ? () => void addWater(day, -1) : null} onPlus={() => void addWater(day, 1)} slide={{ at: glasses, by: 1, min: 0, max: 40, long: 5, show: String, put: (n) => void addWater(day, Math.round(n) - glasses) }} />}
      <div className="k-foot">{next}</div>
    </>
  );
  else if (step === "mood") body = <MoodPage us={us} day={day} mood={checkin.mood} next={() => go(at + 1)} />;
  else if (step === "tomorrow") body = <Tomorrow us={us} day={addDays(day, 1)} due={due(addDays(day, 1))} first={firstOn(prefs.first, addDays(day, 1))} foot={next} />;
  else {
    const habits = due(day), did = habits.filter(isDone).length, run = eveningRun(evenings, day);
    body = <End us={us} day={day} mood={checkin.mood} run={run} close={close} parts={[{ id: "habits", v: habits.length ? did / habits.length : 0, big: `${did}/${habits.length}` }, { id: "sleep", v: (checkin.sleep ?? 0) / (prefs.goals.sleep ?? USUAL_GOAL.sleep), big: checkin.sleep ? String(Math.round(checkin.sleep * 10) / 10) : "–" }, { id: "water", v: glasses / goal, big: `${glasses}/${goal}` }]} />;
  }
  return (
    <Over title="" tone="k-over" onClose={close} turn={at && !ended ? () => go(at - 1) : null} head={(leave) => (
      <header className="k-head">
        <button data-paper className="u-round" aria-label={w(at && !ended ? "back" : "close")} onClick={() => (at && !ended ? (vibrate("tick"), go(at - 1)) : leave())}><Icon name={at && !ended ? "chevronLeft" : "close"} className="size-6" /></button>
        <span className="k-phases" role="img" aria-label={`${at + 1} / ${plan.steps.length}`}>{plan.steps.map((s, i) => <Phase key={s} v={i < at || ended ? 1 : i === at ? 0.5 : 0} />)}</span>
        <span />
      </header>
    )}>
      <div ref={page} key={step} className="k-page" data-step={step}>{body}</div>
    </Over>
  );
}

const MOOD_IDS = ["1", "2", "3", "4", "5"] as const;

function MoodPage({ us, day, mood, next }: { us: Us; day: Day; mood: Mood | null; next: () => void }) {
  const { w, lang, myRole, dir } = us;
  const face: Face = mood ? MOOD_FACES[mood - 1] : "calm";
  return (
    <div className="k-mood" data-set={mood || undefined}>
      <h2 className="u-h">{w(mood ? "why" : "eve.mood")}</h2>
      <Bean role={myRole} face={face} size={mood ? 168 : 248} touch act={{ key: mood ?? 0, do: mood ? (mood > 3 ? ["party", "cheer"] : "nod") : "wave" }} />
      <div
        className="k-faces"
        role="radiogroup"
        aria-label={w("eve.mood")}
        data-set={mood || undefined}
        onKeyDown={(e) => {
          const curId = MOOD_IDS[(mood ?? 3) - 1] ?? "3";
          const picked = nextTabId(MOOD_IDS, curId, e.key, dir === "rtl");
          if (!picked) return;
          e.preventDefault();
          vibrate("confirm");
          void setMood(day, Number(picked) as Mood);
          const idx = MOOD_IDS.indexOf(picked);
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[idx]?.focus();
        }}
      >
        {MOOD_FACES.map((f, i) => <button key={f} data-paper role="radio" aria-checked={mood === i + 1} aria-label={t(lang, MOOD_KEYS[i])} onClick={() => { vibrate("confirm"); void setMood(day, (i + 1) as Mood); }}><Bean role={myRole} face={f} size={58} bust /></button>)}
      </div>
      {mood ? <><WhyChips us={us} day={day} wrap /><div className="k-foot"><button data-paper className="u-btn k-next" onClick={() => { vibrate("tap"); next(); }}>{w("pair.next")}</button></div></> : <button data-paper className="u-chip k-skip" onClick={() => { vibrate("tap"); next(); }}>{w("eve.skip")}</button>}
    </div>
  );
}

/** What tomorrow holds, one thing written down, and which habit leads. */
function Tomorrow({ us, day, due, first, foot }: { us: Us; day: Day; due: Habit[]; first: string | null; foot: ReactNode }) {
  const { w, lang, wedding } = us;
  const settings = useSettings(), sets = useSets(), jobs = useJobs(), rows = useEntries(TASK_KIND), suits = useEntries("suit");
  const [text, setText] = useDraft("tomorrow");
  const tasks = tasksOf(rows).filter((x) => x.day === day), left = wedding ? daysBetween(day, wedding) : null;
  const add = async () => {
    // Read as written tonight, so "tomorrow" is tomorrow. A later day named in the line counts; anything else is for tomorrow. What repeats is still one thing here.
    const s = sortLine(text, addDays(day, -1));
    if (!s) return;
    vibrate("done");
    await putTask({ title: s.kind === "task" ? s.title : s.name, emoji: s.emoji, day: s.kind === "task" && s.day > day ? s.day : day, time: s.time });
    setText("");
  };
  const gym = sets && settings ? weekGym(day, workoutDays(sets), settings.gymDays || "", settings.workoutGoalDays).plan : null;
  const job = jobs?.mine.find((j) => !j.done && j.day === day);
  const facts: { icon: IconName; text: string }[] = [
    ...(left === 0 ? [{ icon: "ring" as const, text: w("eve.wed") }] : []),
    ...(job ? [{ icon: "flag" as const, text: jobName(job, lang) }] : []),
    ...((suits ?? []).some((e) => e.day === day) ? [{ icon: us.myRole === "bride" ? ("dress" as const) : ("tie" as const), text: w("eve.fitting") }] : []),
    ...(gym?.has(weekday(day)) ? [{ icon: "dumbbell" as const, text: w("eve.gym") }] : []),
  ];
  const lead = [...tasks.map(asHabit), ...due];
  const pick = (id: string) => { vibrate(first === id ? "off" : "on"); void updatePrefs({ first: first === id ? null : { id, from: day, to: day } }); };
  return (
    <>
      <h2 className="u-h k-title">{w("eve.tomorrow")}</h2>
      {facts.length > 0 && <ul className="k-facts">{facts.map((f) => <li key={f.text}><Icon name={f.icon} className="size-6" /><b dir="auto">{f.text}</b></li>)}</ul>}
      <form className="k-one" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <input dir={text ? "auto" : undefined} maxLength={90} value={text} placeholder={w("eve.one")} aria-label={w("eve.one")} onChange={(e) => setText(e.target.value)} enterKeyHint="done" />
        <button data-paper className="u-round u-go" aria-label={w("me.add")} disabled={!text.trim()}><Icon name="plus" className="size-7" /></button>
      </form>
      {lead.length > 0 && (
        <section className="k-lead">
          <h3 className="u-h2">{w("eve.first")}</h3>
          <div role="radiogroup" aria-label={w("eve.first")}>
            {lead.map((h) => { const on = first === h.id, task = tasks.find((x) => x.id === h.id); return (
              <span key={h.id} className="k-pick" data-on={on || undefined}>
                <button data-paper role="radio" aria-checked={on} onClick={() => pick(h.id)}><i aria-hidden>{h.emoji}</i><b className="u-grow" dir="auto">{displayName(h.name, lang)}</b>{task?.time && <small className="u-num" dir="ltr">{task.time}</small>}{on && <span className="k-flag u-pop"><Icon name="flag" className="size-5" /></span>}</button>
                {task && (
                  <button
                    data-paper
                    className="u-round"
                    aria-label={`${w("delete")}: ${h.name}`}
                    onClick={() => {
                      const snap = (rows ?? []).find((r) => r.id === h.id);
                      vibrate("off");
                      void removeEntry(h.id);
                      if (snap) {
                        offerUndo(displayName(h.name, lang), async () => {
                          await putEntry({ id: snap.id, kind: snap.kind, day: snap.day, data: snap.data });
                        });
                      }
                    }}
                  >
                    <Icon name="close" className="size-5" />
                  </button>
                )}
              </span>); })}
          </div>
        </section>
      )}
      <div className="k-foot">{foot}</div>
    </>
  );
}

/** The day is closed: its three rings, its pea asleep in the middle, and the way to a good night. */
function End({ us, day, parts, mood, run, close }: { us: Us; day: Day; parts: { id: "habits" | "sleep" | "water"; v: number; big: string }[]; mood: Mood | null; run: number; close: () => void }) {
  const { w, wt, myRole, lang } = us;
  const night = useNight(us);
  const gratRows = useEntries("gratitude");
  const gid = `gratitude-${day}`;
  const savedGrat = String((gratRows ?? []).find((e) => e.id === gid)?.data.text ?? "");
  const [grat, setGrat] = useState("");
  const say = us.s.phase === "paired" && !!us.them && !!night && !night.mine;
  const saveGrat = () => {
    const body = grat.trim();
    if (!body) return;
    vibrate("done");
    void putEntry({ id: gid, kind: "gratitude", day, data: { text: body } });
    setGrat("");
  };
  return (
    <div className="k-end">
      <svg className="k-sky" viewBox="0 0 390 300" preserveAspectRatio="xMidYMin slice" aria-hidden><Stars at={[[40, 60], [96, 22], [330, 40], [292, 92], [58, 150], [350, 170], [196, 14]]} /><Moon x={318} y={72} r={24} /></svg>
      <Rings size={264} width={19} gap={5} parts={parts.map((p) => ({ id: p.id, v: p.v, hue: LOOK[p.id].hue }))}><Bean role={myRole} face="sleep" size={118} bust /></Rings>
      <div className="k-sum">
        {parts.map((p) => <span key={p.id} style={{ color: LOOK[p.id].hue }}><i><Icon name={LOOK[p.id].icon} className="size-5" /></i><b className="u-num" dir="ltr">{p.big}</b></span>)}
        {mood && <Bean role={myRole} face={MOOD_FACES[mood - 1]} size={46} bust />}
      </div>
      <h2 className="u-h">{w("eve.closed")}</h2>
      {run > 1 && <p className="k-run">🌙 <b className="u-num">{run}</b> {w("hab.run")}</p>}
      {savedGrat && !grat && (
        <button type="button" data-paper className="st-chip-btn" dir="auto" onClick={() => { vibrate("tick"); setGrat(savedGrat); }}>
          ✨ {savedGrat}
        </button>
      )}
      <form className="st-eve-note" onSubmit={(e) => { e.preventDefault(); saveGrat(); }}>
        <input
          className="u-field"
          dir="auto"
          maxLength={160}
          value={grat}
          placeholder={savedGrat || (lang === "ar" ? "شي حلو صار اليوم..." : "One good thing from today...")}
          aria-label={lang === "ar" ? "امتنان اليوم" : "Today's gratitude"}
          onChange={(e) => setGrat(e.target.value)}
        />
        <button type="submit" data-paper className="u-round u-go" disabled={!grat.trim()} aria-label={lang === "ar" ? "حفظ" : "Save"}>
          <Icon name="check" className="size-5" />
        </button>
      </form>
      <div className="k-foot st-eve-actions">
        <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tap"); show({ k: "calm" }); }}>
          <span aria-hidden>🌙</span>
          <span>{lang === "ar" ? "أصوات النوم" : "Sleep Mixer"}</span>
        </button>
        <button data-paper className="u-btn k-next" onClick={() => { vibrate("tap"); if (say) show({ k: "night" }); else close(); }}>{say ? wt("night") : w("done")}</button>
      </div>
    </div>
  );
}
