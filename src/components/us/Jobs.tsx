"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cutPlan } from "@/lib/bigDay";
import { addDays, daysBetween, formatDay } from "@/lib/dates";
import { useDraft } from "@/lib/drafts";
import { fold } from "@/lib/duo/chat";
import { jobName, putJob, type JobPatch } from "@/lib/duo/jobs";
import { show } from "@/lib/duo/overlay";
import { post } from "@/lib/duo/store";
import type { Member } from "@/lib/duo/types";
import { useEntries, usePrefs } from "@/lib/hooks";
import { countWords, t as say, type Key, type Lang } from "@/lib/i18n";
import { byMonth, type Job, type Who } from "@/lib/jobs";
import { fittingsOf } from "@/lib/suit";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { burst } from "@/lib/burst";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { nextTabId } from "../Segments";
import { cakeOf, playable } from "@/lib/duo/cake";
import { Bean } from "./Bean";
import { CakeArt } from "./cake/art";
import { Count, Over, Pan } from "./parts";
import { useJobs } from "./useJobs";
import type { Us } from "./useUs";

/** Whose job it is, as the two of them: one face, or both together. */
export function Faces({ us, who, size = 44, happy = false }: { us: Us; who: Who; size?: number; happy?: boolean }) {
  // The other one stands first, like everywhere else.
  const both = [us.them, us.me].filter((m): m is Member => !!m && (who === "both" || m.seat === who));
  return <span className="j-faces" data-two={both.length > 1}>{both.map((m) => <Bean key={m.user_id} role={m.role} face={happy ? "laugh" : "calm"} size={size} bust />)}</span>;
}
export const whoName = (us: Us, who: Who): string => (who === "both" ? us.w("jobs.both") : (us.s.members.find((m) => m.seat === who)?.name ?? ""));
const date = (d: string) => formatDay(d, { day: "numeric", month: "long" });

const roleOf = (us: Us, who: Who) => (who === "both" ? "both" : us.s.members.find((m) => m.seat === who)?.role);
/** The two colours of what belongs to both, on the sides where the two stand. */
const sides = ({ dir, me, them }: Us): CSSProperties => {
  const tone = (m: Member | undefined) => `var(--u-${m?.role === "bride" ? "sun-bubble" : "blue-soft"})`;
  return { "--left": tone(dir === "rtl" ? me : them), "--right": tone(dir === "rtl" ? them : me) } as CSSProperties;
};
/** "In 7 days", "today" or "3 days late". */
const soon = (today: string, day: string, lang: Lang): string => {
  const n = daysBetween(today, day);
  return n === 0 ? say(lang, "ck.today") : countWords(say(lang, n > 0 ? "ck.in" : "ck.late", { n: Math.abs(n) }), lang);
};

/** Ticks a job off, or back on, from anywhere it shows. */
export function tickJob(j: Job): void {
  vibrate(j.done ? "off" : "done");
  void putJob(j, { done: !j.done });
}
export function Tick({ us, j, onTick }: { us: Us; j: Job; onTick?: () => void }) {
  const by = us.s.members.find((m) => m.seat === j.doneBy)?.role ?? us.myRole;
  return (
    <button data-paper className="j-tick" role="checkbox" aria-checked={j.done} aria-label={jobName(j, us.lang)} onClick={(e) => { onTick?.(); if (!j.done) burst(e.currentTarget, us.myRole, 14); tickJob(j); }}>
      <span key={String(j.done)} className={j.done ? "u-pop" : ""} data-on={j.done} data-role={by}>{j.done && <Icon name="check" className="size-5" />}</span>
    </button>
  );
}

/** The one wedding list, over any tab. Everything on it has a name, and either of them can change anything. */
export function Jobs({ us, close }: { us: Us; close: () => void }) {
  const { s, w, me, them, today, lang } = us;
  const list = useJobs();
  const [only, setOnly] = useState<Who | null>(null);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Job | "new" | null>(null);
  const [past, setPast] = useState(false);
  const [month, setMonth] = useState<string | null>(null);
  // What was ticked a moment ago stays where it is, so nothing jumps from under the finger.
  const [held, setHeld] = useState<ReadonlySet<string>>(new Set());
  if (!list) return null;
  const needle = fold(q.trim()).text;
  const shown = only === null ? list.all : list.all.filter((j) => j.who === only);
  const hits = needle
    ? shown.filter((j) => fold(jobName(j, lang)).text.includes(needle) || fold(whoName(us, j.who)).text.includes(needle))
    : [];
  const left = list.all.filter((j) => !j.done);
  const open = shown.filter((j) => !j.done || held.has(j.id));
  const done = shown.filter((j) => j.done && !held.has(j.id));
  const all = list.all.length, part = (seat: number | undefined) => list.all.filter((j) => j.done && j.doneBy === seat).length;
  const groups = byMonth(open, today), on = groups.find((g) => g.key === month) ?? groups[0];
  const next = on === groups[0] ? on?.jobs.find((j) => !j.done) : undefined;
  const line = (j: Job, full: boolean) => (
    <li key={j.id} className="j-row st-paper" data-paper data-done={j.done}>
      <Tick us={us} j={j} onTick={() => setHeld((h) => new Set(h).add(j.id))} />
      <button data-paper className="j-what" onClick={() => setEdit(j)} aria-label={`${jobName(j, lang)}, ${whoName(us, j.who)}`}>
        <span className="u-grow"><b><bdi>{jobName(j, lang)}</bdi></b><small data-late={!j.done && j.day < today}>{formatDay(j.day, full ? { day: "numeric", month: "short" } : { weekday: "long", day: "numeric" })}</small></span>
        <Faces us={us} who={j.done && j.doneBy !== null ? j.doneBy : j.who} happy={j.done} />
      </button>
    </li>
  );
  return (
    <Over title={<span className="j-title">{w("jobs")}</span>} right={<button data-paper className="u-round u-go" aria-label={w("jobs.add")} onClick={() => setEdit("new")}><Icon name="plus" className="size-7" /></button>} onClose={close}>
      <div className="j">
        <div className="j-sum st-paper" data-paper>
          <p><b className="u-big u-num">{left.length}</b> <span className="u-h2">{w("jobs.left")}</span></p>
          <span className="u-bar" aria-hidden>{[them, me].map((m) => m && <i key={m.user_id} style={{ width: `${(100 * part(m.seat)) / Math.max(1, all)}%`, background: `var(--u-${m.role === "bride" ? "sun" : "blue-body"})` }} />)}</span>
        </div>

        {list.all.length >= 4 && (
          <input
            className="u-field"
            type="search"
            dir="auto"
            value={q}
            placeholder={lang === "ar" ? "ابحث بالمهام…" : "Search wedding checklist…"}
            aria-label={lang === "ar" ? "ابحث بالمهام" : "Search wedding checklist"}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && q.length > 0) {
                e.preventDefault();
                e.stopPropagation();
                setQ("");
              }
            }}
          />
        )}

        {needle ? (
          hits.length > 0 ? <ul className="j-list j-in">{hits.map((j) => line(j, true))}</ul> : <p className="u-quiet" style={{ textAlign: "center" }}>{lang === "ar" ? "ماكو نتائج مطابقة" : "No matching tasks"}</p>
        ) : (
          <>
            {/* The one to do now, with everything it needs under the thumb. */}
            {next && only === null && (
              <section className="j-now st-paper" data-paper key={next.id}>
                <button data-paper className="j-nowtop" onClick={() => setEdit(next)}>
                  <span className="u-grow"><h2 className="u-h"><bdi>{jobName(next, lang)}</bdi></h2><small data-late={next.day < today}>{soon(today, next.day, lang)}</small></span>
                  <Faces us={us} who={next.who} size={64} />
                </button>
                <div className="j-do">
                  <button data-paper className={`u-btn ${us.myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} onClick={(e) => { burst(e.currentTarget, us.myRole, 18); tickJob(next); offerUndo(jobName(next, lang), () => putJob(next, { done: false }, true)); }}><Icon name="check" className="size-6" />{w("jobs.did")}</button>
                  <button data-paper className="u-btn u-btn-soft" onClick={() => { vibrate("tick"); const was = next.day; void putJob(next, { day: addDays(next.day < today ? today : next.day, 7) }); offerUndo(jobName(next, lang), () => putJob(next, { day: was }, true)); }}>{w("jobs.later")}</button>
                </div>
                {them && playable(next, s.cakes) && <CakeBar us={us} job={next.id} />}
              </section>
            )}

            {/* The months as one row: each with what is left in it. */}
            {groups.length > 1 && on && (
              <div
                className="j-months no-scrollbar"
                role="tablist"
                onKeyDown={(e) => {
                  const nextKey = nextTabId(groups.map((g) => g.key), on.key, e.key, us.dir === "rtl");
                  if (!nextKey) return;
                  e.preventDefault();
                  vibrate("tick");
                  setMonth(nextKey);
                  e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${nextKey}"]`)?.focus();
                }}
              >
                {groups.map((g) => <button key={g.key} data-tab={g.key} data-paper role="tab" aria-selected={g === on} data-late={g.late || undefined} onClick={() => { vibrate("tick"); setMonth(g.key); }}><b>{g.late ? w("jobs.late") : formatDay(`${g.key}-01`, { month: "long" })}</b><i className="u-num">{g.jobs.filter((j) => !j.done).length}</i></button>)}
              </div>
            )}
            {on && <ul key={on.key} className="j-list j-in">{on.jobs.filter((j) => j !== next || only !== null).map((j) => line(j, on.late))}</ul>}
          </>
        )}

        {/* What's left, split by whose it is. The three add up, and each one shows only its own. */}
        <div className="j-who j-split" style={sides(us)}>
          {([them?.seat, "both", me?.seat] as const).map((x) => x !== undefined && (
            <button key={String(x)} data-paper data-who={roleOf(us, x)} aria-pressed={only === x} aria-label={whoName(us, x)} onClick={() => { vibrate("tap"); setOnly(only === x ? null : x); setMonth(null); }}>
              <Faces us={us} who={x} size={x === "both" ? 44 : 48} happy={only === x} />
              <Count className="u-big u-num" n={left.filter((j) => j.who === x).length} />
            </button>
          ))}
        </div>
        {done.length > 0 && (
          <section>
            <button data-paper className="j-past" aria-expanded={past} onClick={() => setPast(!past)}><span className="u-h2 u-grow">{w("jobs.done")}</span><b className="u-num">{done.length}</b><Icon name={past ? "up" : "down"} className="size-6" /></button>
            {past && <ul className="j-list">{done.map((j) => line(j, true))}</ul>}
          </section>
        )}
        {(only === null || only === me?.seat) && <Own us={us} wedding={s.couple?.wedding_on ?? us.wedding} title={w("jobs.own")} />}
      </div>
      {edit && <Edit key={edit === "new" ? "new" : edit.id} us={us} job={edit === "new" ? null : (list.all.find((j) => j.id === edit.id) ?? edit)} close={() => setEdit(null)} hold={(id) => setHeld((h) => new Set(h).add(id))} />}
    </Over>
  );
}

/** Haircuts, beard and fittings: dates this phone keeps to itself, so they're easy to see next to the rest. */
function Own({ us, wedding, title }: { us: Us; wedding: string | null; title: string }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const suit = useEntries("suit");
  const { today, myRole } = us;
  if (!wedding || !suit) return null;
  const rows = [
    ...(myRole === "groom" ? cutPlan(daysBetween(today, wedding), wedding, prefs.groomOff).map((c) => ({ id: `cut-${c.day}`, day: c.day, name: t(c.kind === "beard" ? "ck.l.beard" : c.kind === "lastCut" ? "cut.lastCut" : "cut.cut") })) : []),
    ...fittingsOf(suit).map((f) => ({ id: `fit-${f.id}`, day: f.day, name: t((myRole === "bride" ? "ck.l.dress" : "ck.l.suit") as Key) })),
  ].filter((r) => r.day >= today).sort((a, b) => a.day.localeCompare(b.day));
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="u-h2">{title}</h2>
      <ul className="j-own">{rows.map((r) => <li key={r.id}><b>{r.name}</b><span>{formatDay(r.day, { day: "numeric", month: "short" })}</span></li>)}</ul>
    </section>
  );
}

/** One job: what, whose and when. A new one starts as mine, a week from now. */
function Edit({ us, job, close, hold }: { us: Us; job: Job | null; close: () => void; hold: (id: string) => void }) {
  const { w, wt, me, them, today, lang } = us;
  const [draft, setDraft] = useDraft("job");
  const [title, setTitle] = useState(job?.title ?? "");
  const [who, setWho] = useState<Who>(job?.who ?? me?.seat ?? "both");
  const [day, setDay] = useState(job?.day ?? addDays(today, 7));
  const name = (job ? title : draft).trim();
  const named = !job || job.title !== null;
  const theirs = job && !job.done && them && job.who !== me?.seat;
  const save = () => {
    if (named && !name) return;
    if (job) {
      const p: JobPatch = { ...(named && name !== job.title ? { title: name } : null), ...(who !== job.who ? { who } : null), ...(day !== job.day ? { day } : null) };
      if (Object.keys(p).length) void putJob(job, p);
    } else {
      void putJob({ id: `j-${crypto.randomUUID()}`, title: name }, { title: name, who, day });
      setDraft("");
    }
    vibrate("confirm");
    close();
  };
  const seats: Who[] = [them?.seat, "both" as const, me?.seat].filter((x): x is Who => x !== undefined);
  return (
    <Pan title={named ? w(job ? "jobs.edit" : "jobs.add") : jobName(job!, lang)} onClose={close}>
      <form className="u-stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {named && <input className="u-field" dir="auto" maxLength={80} autoFocus={!job} value={job ? title : draft} placeholder={w("jobs.what")} aria-label={w("jobs.what")} onChange={(e) => (job ? setTitle : setDraft)(e.target.value)} />}
        <div className="j-who" style={sides(us)} role="radiogroup" aria-label={w("jobs.who")}>
          {seats.map((x) => (
            <button key={String(x)} data-paper type="button" role="radio" aria-checked={who === x} data-who={roleOf(us, x)} onClick={() => { vibrate("tick"); setWho(x); }}>
              <Faces us={us} who={x} size={x === "both" ? 46 : 60} happy={who === x} /><b dir="auto">{whoName(us, x)}</b>
            </button>
          ))}
        </div>
        <div className="u-chips" role="group" aria-label={w("jobs.when")}>
          {([["jobs.week", 7], ["jobs.two", 14], ["jobs.month", 30]] as const).map(([k, n]) => <button key={k} data-paper type="button" className="u-chip" aria-pressed={day === addDays(today, n)} onClick={() => { vibrate("tick"); setDay(addDays(today, n)); }}>{w(k)}</button>)}
        </div>
        <label className="j-day"><Icon name="calendar" className="size-6" /><span className="u-grow">{day ? date(day) : ""}</span><input type="date" value={day} aria-label={w("jobs.when")} onChange={(e) => e.target.value && setDay(e.target.value)} /></label>
        <button data-paper className="u-btn" disabled={named && !name}>{w("save")}</button>
        {job && (
          <div className="j-acts">
            {theirs && <button type="button" data-paper className="u-btn u-btn-soft u-btn-sm" onClick={() => { void post({ kind: "todo", body: jobName(job, them.lang) }); toast("", w("me.told")); close(); }}>{wt("jobs.nudge")}</button>}
            {job.done && <button type="button" data-paper className="u-btn u-btn-soft u-btn-sm" onClick={() => { hold(job.id); void putJob(job, { done: false }); close(); }}>{w("jobs.again")}</button>}
            <button type="button" data-paper className="u-btn u-btn-soft u-btn-sm" style={{ color: "var(--u-coral)" }} onClick={() => {
              void putJob(job, { gone: true });
              offerUndo(jobName(job, lang), () => putJob(job, { gone: false }, true));
              close();
            }}>{w("delete")}</button>
          </div>
        )}
      </form>
    </Pan>
  );
}

/** Under the next job: a cake each decides who does it. In both colours, because either can lose. */
function CakeBar({ us, job }: { us: Us; job: string }) {
  const { s, w, wt, theirRole } = us;
  const k = cakeOf(s.cakes, job), theirs = !!k?.theirs_in, mine = !!k?.mine;
  return (
    <button data-paper className="ck-bar" style={sides(us)} data-news={(theirs && !mine) || undefined} onClick={() => show({ k: "cake", job })}>
      <span>{theirs || mine ? <Bean role={theirRole} face={theirs ? "cool" : "look"} look={3} size={44} bust /> : null}<CakeArt size={36} /><b>{mine ? w("plate.wait") : theirs ? wt("cake.theirs") : w("cake.play")}</b></span>
    </button>
  );
}

/** On Home: the next thing to do for the wedding, whose it is, and how far the two have come. */
export function NextJob({ us }: { us: Us }) {
  const { today, lang, w } = us;
  const list = useJobs();
  const [held, setHeld] = useState<string | null>(null);
  const heldTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (heldTimer.current) clearTimeout(heldTimer.current); }, []);
  if (!list?.shared) return null;
  const j = list.all.find((x) => x.id === held && x.done) ?? list.mine.find((x) => !x.done) ?? list.all.find((x) => !x.done);
  const n = list.all.filter((x) => x.done).length;
  const go = () => show({ k: "jobs" });
  return (
    <div className="j-next">
      {j ? (
        <>
          <Tick us={us} j={j} onTick={() => { setHeld(j.id); if (heldTimer.current) clearTimeout(heldTimer.current); heldTimer.current = setTimeout(() => { heldTimer.current = null; setHeld(null); }, 1400); }} />
          <button data-paper className="u-grow" onClick={go}><b className="u-h2"><bdi>{jobName(j, lang)}</bdi></b><small data-late={j.day < today}><bdi>{whoName(us, j.who)}</bdi> · {soon(today, j.day, lang)}</small></button>
        </>
      ) : <button data-paper className="u-grow" onClick={go}><b className="u-h2">{w("jobs.all")}</b></button>}
      <button data-paper className="j-more" onClick={go} aria-label={w("jobs")}>{j && <Faces us={us} who={j.who} size={56} happy={j.done} />}</button>
      {j && us.them && playable(j, us.s.cakes) && <CakeBar us={us} job={j.id} />}
      <span className="j-line" aria-hidden><i style={{ width: `${(100 * n) / Math.max(1, list.all.length)}%` }} /></span>
    </div>
  );
}
