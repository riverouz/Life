"use client";

import { useDraft } from "@/lib/drafts";
import { useEffect, useState } from "react";
import { stepsFor } from "@/lib/care";
import { danceSummary } from "@/lib/dance";
import { show } from "@/lib/duo/overlay";
import { useDuo } from "@/lib/duo/useDuo";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import { cutPlan, LAST_CUT } from "@/lib/bigDay";
import { entriesOn, newId, putEntry, removeEntry, updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries, usePrefs, useSettings } from "@/lib/hooks";
import { countWords, unitFor, type Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { Icon } from "../Icon";
import { Button, Card, CardTitle } from "../ui";

// --- Daily grooming routine -----------------------------------------------------------

const ROUTINE = {
  am: [
    { id: "wash", emoji: "🫧" },
    { id: "moist", emoji: "🧴" },
    { id: "spf", emoji: "☀️" },
  ],
  pm: [
    { id: "cleanse", emoji: "🧼" },
    { id: "night", emoji: "🌙" },
    { id: "floss", emoji: "🦷" },
  ],
} as const;

function Tick({ on, emoji, label, onClick }: { on: boolean; emoji: string; label: string; onClick: () => void }) {
  return (
    <button
      data-paper
      onClick={onClick}
      aria-pressed={on}
      className={`press flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-2xl border text-[0.7812rem] leading-tight font-semibold ${
        on ? "border-transparent bg-mind on-fill" : "border-line bg-card text-ink-2"
      }`}
    >
      <span className={`text-xl ${on ? "animate-pop" : ""}`} aria-hidden>
        {on ? "✓" : emoji}
      </span>
      {label}
    </button>
  );
}

export function GroomingCard({ today, left }: { today: Day; left: number }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const rows = useEntries("groom");
  const dayId = `groom-${today}`;
  const doneToday = new Set(((rows ?? []).find((e) => e.id === dayId)?.data.done as string[] | undefined) ?? []);
  const doneSteps = new Set(((rows ?? []).find((e) => e.id === "groom-steps")?.data.done as string[] | undefined) ?? []);
  const toggle = (id: string, set: Set<string>, entryId: string, day: Day | null) => {
    vibrate("tap");
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else {
      next.add(id);
      falconReact("tick");
    }
    void putEntry({ id: entryId, kind: "groom", day, data: { done: [...next] } });
  };
  const all = [...ROUTINE.am, ...ROUTINE.pm];
  const n = all.filter((s) => doneToday.has(s.id)).length;
  const [editing, setEditing] = useState(false);
  const steps = stepsFor(prefs.role);
  const shown = editing ? steps : steps.filter((s) => !prefs.groomOff.includes(s.id));

  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="✨" tone="mind" sub={t("groom.sub", { n, total: all.length })}>
        {t(prefs.role === "bride" ? "bride.title" : "groom.title")}
      </CardTitle>
      <progress className="st-work-prog mb-3 w-full" value={n} max={all.length} />
      {(["am", "pm"] as const).map((part) => (
        <div key={part} className="mb-3 last:mb-0">
          <p className="mb-1.5 text-[0.75rem] font-bold tracking-wide text-ink-3 uppercase">{t(`groom.${part}` as Key)}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {ROUTINE[part].map((s) => (
              <Tick key={s.id} on={doneToday.has(s.id)} emoji={s.emoji} label={t(`groom.r.${s.id}` as Key)} onClick={() => toggle(s.id, doneToday, dayId, today)} />
            ))}
          </div>
        </div>
      ))}
      {left >= 0 && (
        <div className="mt-4 rounded-2xl border border-gold/30 bg-gold-soft p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[0.8125rem] font-bold text-gold">{t("groom.countdown")}</p>
            <button data-paper onClick={() => setEditing((e) => !e)} className="press rounded-full px-2.5 py-1 text-[0.75rem] font-semibold text-ink-2" aria-pressed={editing}>
              {editing ? t("close.done") : t("today.edit")}
            </button>
          </div>
          {editing && <p className="mb-2 text-[0.75rem] text-ink-3">{t("groom.hide")}</p>}
          <ul className="space-y-1.5">
            {shown.map((s) => {
              const off = prefs.groomOff.includes(s.id);
              const on = doneSteps.has(s.id);
              const inDays = left - s.daysBefore;
              const label = t(`groom.s.${s.id}` as Key);
              if (editing) {
                return (
                  <li key={s.id}>
                    <button
                      data-paper
                      onClick={() => void updatePrefs((p) => ({ groomOff: off ? p.groomOff.filter((x) => x !== s.id) : [...p.groomOff, s.id] }))}
                      className="press flex min-h-9 w-full items-center gap-3 text-start"
                      aria-pressed={!off}
                    >
                      <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs ${off ? "bg-sunken text-ink-3" : "bg-gold on-fill"}`} aria-hidden>{off ? "–" : "👁"}</span>
                      <span className="text-lg" aria-hidden>{s.emoji}</span>
                      <span className={`min-w-0 flex-1 text-[0.875rem] font-semibold ${off ? "text-ink-3 line-through" : ""}`}>{label}</span>
                    </button>
                  </li>
                );
              }
              return (
                <li key={s.id}>
                  <button data-paper onClick={() => toggle(s.id, doneSteps, "groom-steps", null)} className="press flex min-h-9 w-full items-center gap-3 text-start" aria-pressed={on}>
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs ${on ? "border-gold bg-gold on-fill" : "border-gold/50"}`}>{on ? "✓" : ""}</span>
                    <span className="text-lg" aria-hidden>{s.emoji}</span>
                    <span className={`min-w-0 flex-1 text-[0.875rem] font-semibold ${on ? "text-ink-3 line-through" : ""}`}>{label}</span>
                    <span className="text-[0.75rem] font-semibold text-ink-3 tabular">
                      {inDays > 0 ? t("groom.inDays", { n: inDays }) : t("groom.now")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {left >= 0 && !editing && prefs.role !== "bride" && <CutPlan today={today} left={left} off={prefs.groomOff} />}
    </Card>
  );
}

/** The earlier trims that lead up to the last cut. The last cut and the beard already sit in the list above. */
function CutPlan({ today, left, off }: { today: Day; left: number; off: readonly string[] }) {
  const { t } = useI18n();
  const plan = cutPlan(left, addDays(today, left), off).filter((s) => s.kind === "cut");
  if (!plan.length) return null;
  return (
    <div className="mt-3 rounded-2xl bg-sunken p-3">
      <p className="text-[0.8125rem] font-bold">💈 {t("cut.title")}</p>
      <p className="mb-2 text-[0.75rem] text-ink-3">{t("cut.note", { n: LAST_CUT })}</p>
      <ul className="space-y-1">
        {plan.map((s) => (
          <li key={`${s.kind}-${s.day}`} className={`flex items-center gap-3 text-[0.875rem] ${s.day === today ? "font-extrabold" : "font-semibold"}`}>
            <span className="w-16 shrink-0 text-ink-2 tabular">{formatDay(s.day, { day: "numeric", month: "short" })}</span>
            <span className="min-w-0 flex-1">{t(`cut.${s.kind}` as Key)}</span>
            <span className="text-[0.75rem] text-ink-3 tabular">{s.day === today ? t("groom.now") : t("groom.inDays", { n: daysBetween(today, s.day) })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// --- Wedding-day timeline ----------------------------------------------------------------

const STARTER: { time: string; label: Key }[] = [
  { time: "08:00", label: "tl.s.wake" },
  { time: "08:30", label: "tl.s.breakfast" },
  { time: "11:00", label: "tl.s.barber" },
  { time: "14:00", label: "tl.s.rest" },
  { time: "16:30", label: "tl.s.dress" },
  { time: "17:30", label: "tl.s.photos" },
  { time: "19:00", label: "tl.s.party" },
];

export function TimelineCard({ left }: { left: number }) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const [time, setTime] = useState("09:00");
  const [label, setLabel] = useState("");
  const shared = useDuo().phase === "paired";
  const items = [...prefs.timeline].sort((a, b) => a.time.localeCompare(b.time));
  const add = (tm: string, lb: string) => {
    if (!lb.trim()) return;
    vibrate("confirm");
    void updatePrefs((p) => ({ timeline: [...p.timeline, { id: newId(), time: tm, label: lb.trim().slice(0, 80) }] }));
  };
  const remove = (id: string) => {
    const removed = prefs.timeline.find((x) => x.id === id);
    vibrate("off");
    void updatePrefs((p) => ({ timeline: p.timeline.filter((x) => x.id !== id) }));
    if (removed) {
      offerUndo(removed.label, async () => {
        await updatePrefs((p) => ({ timeline: [...p.timeline.filter((x) => x.id !== removed.id), removed] }));
      });
    }
  };
  const copyPlan = () => {
    const text = items.map((it) => `${it.time} — ${it.label}`).join("\n");
    vibrate("tap");
    void navigator.clipboard
      ?.writeText(text)
      .then(() => {
        toast("📋", lang === "ar" ? "تم نسخ الجدول" : "Timeline copied");
      })
      .catch(() => {
        toast("⚠️", lang === "ar" ? "تعذر النسخ" : "Copy failed");
      });
  };
  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="🕰️" tone="gold" sub={left > 0 ? t("tl.sub", { n: left }) : t("tl.subDay")}>
        {t("tl.title")}
      </CardTitle>
      {/* Two phones, one plan: it is changed where both see it. */}
      {shared ? <Button className="btn-gold w-full" onClick={() => { vibrate("tap"); show({ k: "theday" }); }}>{t("tl.shared")}</Button> : <>
      {items.length === 0 ? (
        <div className="rounded-2xl bg-sunken p-3 text-center">
          <p className="text-[0.875rem] text-ink-2">{t("tl.empty")}</p>
          <Button
            className="btn-gold mt-3 w-full"
            onClick={() => {
              vibrate("confirm");
              void updatePrefs({ timeline: STARTER.map((s) => ({ id: newId(), time: s.time, label: t(s.label) })) });
            }}
          >
            {t("tl.starter")}
          </Button>
        </div>
      ) : (
        <>
          <ol className="relative ms-3 border-s-2 border-gold/40 ps-5">
            {items.map((it) => (
              <li key={it.id} className="relative mb-3 last:mb-0">
                <span className="absolute -start-[1.72rem] top-1.5 size-3 rounded-full bg-gold shadow-[0_0_10px_rgb(243_194_90/0.8)]" aria-hidden />
                <div className="flex items-start gap-3">
                  <span className="figure w-12 shrink-0 text-[0.9375rem] text-gold tabular" dir="ltr">{it.time}</span>
                  <span className="min-w-0 flex-1 text-[0.9375rem] font-semibold">{it.label}</span>
                  <button data-paper onClick={() => remove(it.id)} aria-label={t("tl.remove")} className="press -mt-1 grid size-8 place-items-center rounded-full text-ink-3">
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" className="st-chip-btn mt-3" data-paper onClick={copyPlan}>
            {lang === "ar" ? "📋 انسخ الجدول" : "📋 Copy plan"}
          </button>
        </>
      )}
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add(time, label);
          setLabel("");
        }}
      >
        <input type="time" value={time} onChange={(e) => setTime(e.target.value || "09:00")} className="w-[7.75rem] shrink-0 rounded-xl border border-line bg-sunken px-2 py-2 tabular" />
        <input dir="auto" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("tl.ph")} className="min-w-0 flex-1 rounded-xl border border-line bg-sunken px-3 py-2" />
        <button type="submit" data-paper disabled={!label.trim()} className="press btn-gold rounded-xl px-4 font-bold disabled:opacity-40" aria-label={t("tl.add")}>
          +
        </button>
      </form>
      </>}
    </Card>
  );
}

// --- Letter to the groom (opens on the wedding morning) -------------------------------------

export function LetterCard({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const settings = useSettings();
  const letters = useEntries("letter");
  const role = usePrefs().role;
  const [draft, setDraft] = useDraft("letter");
  const [writing, setWriting] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [sureDeleteId, setSureDeleteId] = useState<string | null>(null);
  useEffect(() => {
    if (!sureDeleteId) return;
    const id = window.setTimeout(() => setSureDeleteId(null), 3500);
    return () => window.clearTimeout(id);
  }, [sureDeleteId]);
  if (!settings || !letters) return null;
  const left = daysBetween(today, settings.weddingDate);
  const unlocked = left <= 0;
  const seal = () => {
    if (!draft.trim()) return;
    vibrate("done");
    falconReact("log");
    void putEntry({ kind: "letter", day: today, data: { text: draft.trim().slice(0, 4000) } });
    setDraft("");
    setWriting(false);
  };
  return (
    <Card className="overflow-hidden st-paper" data-paper>
      <CardTitle icon="💌" tone="rose" sub={unlocked ? t("letter.open") : t("letter.sub", { n: left })}>
        {t(role === "bride" ? "letter.titleBride" : "letter.title")}
      </CardTitle>
      {letters.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-2">
          {letters.map((l, i) => (
            <button
              key={l.id}
              data-paper
              disabled={!unlocked}
              onClick={() => { setSureDeleteId(null); setOpenId(openId === l.id ? null : l.id); }}
              className="envelope press relative grid aspect-[4/3] place-items-center rounded-xl"
              aria-label={unlocked ? t("letter.read") : t("letter.sealed")}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <i aria-hidden><Icon name={unlocked ? "mail" : "heart"} className="size-5" /></i>
              <span className="absolute bottom-1 text-[0.625rem] font-semibold text-ink-3 tabular">{l.day ? formatDay(l.day, { day: "numeric", month: "short" }) : ""}</span>
            </button>
          ))}
        </div>
      )}
      {openId && unlocked && (
        <div className="animate-rise mb-3 rounded-2xl border border-rose/30 bg-rose-soft p-4">
          <p dir="auto" className="text-[0.9375rem] leading-relaxed whitespace-pre-wrap">{String(letters.find((l) => l.id === openId)?.data.text ?? "")}</p>
          <button
            data-paper
            className={`mt-2 text-[0.75rem] font-semibold ${sureDeleteId === openId ? "text-rose" : "text-ink-3"}`}
            onClick={() => {
              if (sureDeleteId !== openId) {
                vibrate("tick");
                setSureDeleteId(openId);
                return;
              }
              const removed = letters.find((l) => l.id === openId);
              vibrate("off");
              setSureDeleteId(null);
              setOpenId(null);
              void removeEntry(openId);
              if (removed) {
                offerUndo(t(role === "bride" ? "letter.titleBride" : "letter.title"), async () => {
                  await putEntry({ id: removed.id, kind: "letter", day: removed.day, data: removed.data });
                });
              }
            }}
          >
            {sureDeleteId === openId
              ? (lang === "ar" ? "اضغط مرة ثانية للحذف" : "Tap again to delete")
              : t("letter.delete")}
          </button>
        </div>
      )}
      {!unlocked &&
        (writing ? (
          <>
            <textarea dir="auto"
              value={draft}
              maxLength={4000}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  seal();
                } else if (e.key === "Escape" && !draft.trim()) {
                  e.stopPropagation();
                  setWriting(false);
                }
              }}
              rows={6}
              autoFocus
              placeholder={t("letter.ph")}
              className="w-full resize-none rounded-2xl border border-line bg-sunken p-3 text-[1rem] leading-relaxed outline-none focus:border-rose"
            />
            <p className="mt-1 text-end text-[0.75rem] text-ink-3 tabular" dir="ltr">{draft.length}/4000</p>
            <div className="mt-2 flex gap-2">
              <Button variant="soft" className="flex-1" onClick={() => setWriting(false)}>
                {t("letter.cancel")}
              </Button>
              <Button className="btn-gold flex-1" disabled={!draft.trim()} onClick={seal}>
                <Icon name="mail" className="size-6 shrink-0" /> {t("letter.seal")}
              </Button>
            </div>
            <p className="mt-2 text-[0.75rem] text-ink-3">{t("letter.warn")}</p>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <Falcon mood="proud" size={56} />
            <p className="min-w-0 flex-1 text-[0.875rem] leading-snug text-ink-2">{letters.length ? t("letter.more", { n: letters.length }) : t("letter.empty")}</p>
            <Button className="btn-gold shrink-0" onClick={() => setWriting(true)}>
              <Icon name="pen" className="size-6 shrink-0" /> {t("letter.write")}
            </Button>
          </div>
        ))}
    </Card>
  );
}

// --- Wedding nerves ---------------------------------------------------------------

const NERVES = ["nerves.1", "nerves.2", "nerves.3", "nerves.4", "nerves.5"] as const;

/** Calm, practical lines for the nerves. Tap through them one at a time. */
export function NervesCard({ left }: { left: number }) {
  const { t, lang } = useI18n();
  const [i, setI] = useState(0);
  const next = () => {
    vibrate("tick");
    setI((n) => (n + 1) % NERVES.length);
  };
  return (
    <Card className="nerves-card st-paper" data-paper>
      <CardTitle icon="🫶" tone="mood" sub={left > 0 && left <= 14 ? t("nerves.soon") : t("nerves.sub")}>
        {t("nerves.title")}
      </CardTitle>
      <button
        data-paper
        onClick={next}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          const step = (e.key === "ArrowRight") !== (lang === "ar") ? 1 : -1;
          vibrate("tick");
          setI((n) => (n + step + NERVES.length) % NERVES.length);
        }}
        className="press nerves-line w-full text-start"
        aria-live="polite"
      >
        <span key={i} className="block animate-rise text-[1.0625rem] leading-snug font-bold">
          {t(NERVES[i])}
        </span>
        <span className="mt-2 flex items-center justify-between text-[0.7812rem] font-semibold text-ink-3">
          <span>{t("nerves.next")}</span>
          <span className="flex gap-1" aria-hidden>
            {NERVES.map((k, n) => (
              <span key={k} className={`size-1.5 rounded-full ${n === i ? "bg-[var(--gold)]" : "bg-[var(--line)]"}`} />
            ))}
          </span>
        </span>
      </button>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tick"); setI((n) => (n - 1 + NERVES.length) % NERVES.length); }}>
          {lang === "ar" ? "→ السابق" : "← Previous"}
        </button>
        <button
          type="button"
          className="st-chip-btn"
          data-paper
          onClick={() => {
            vibrate("tap");
            void navigator.clipboard
              ?.writeText(t(NERVES[i]))
              .then(() => toast("🫶", lang === "ar" ? "تم النسخ" : "Copied"))
              .catch(() => toast("⚠️", lang === "ar" ? "تعذر النسخ" : "Copy failed"));
          }}
        >
          {lang === "ar" ? "📋 نسخ" : "📋 Copy"}
        </button>
      </div>
    </Card>
  );
}

// --- Dance practice ------------------------------------------------------------------

const DANCE_ADD = [5, 10, 15] as const;

/** Log a few songs of dancing: dabke for the hall, a slow one for the first dance. It's cardio too. */
export function DanceCard({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const rows = useEntries("dance");
  if (!rows) return null;
  const s = danceSummary(
    rows.map((r) => ({ day: r.day ?? "", min: Number(r.data.min) || 0 })),
    today,
  );
  const max = Math.max(15, ...s.week.map((d) => d.min));
  const id = `dance-${today}`;
  // Read the saved minutes at tap time, so quick taps all count.
  const change = async (by: number) => {
    const cur = (await entriesOn("dance", today)).find((e) => e.id === id);
    const next = (Number(cur?.data.min) || 0) + by;
    if (next <= 0) await removeEntry(id);
    else await putEntry({ id, kind: "dance", day: today, data: { min: next } });
  };
  const add = (min: number) => {
    vibrate("tap");
    falconReact("log");
    void change(min);
  };
  const undo = () => {
    vibrate("tick");
    void change(-5);
  };
  return (
    <Card className="dance-card st-paper" data-paper>
      <CardTitle icon="💃" tone="gold">
        {t("dance.title")}
      </CardTitle>
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[0.75rem] text-ink-3">{t("dance.week")}</p>
          <p className="text-3xl font-bold tabular">
            {s.weekMin}{" "}
            <span className="text-[0.875rem] font-semibold text-ink-3">{unitFor(s.weekMin, t("dance.min"), lang)}</span>
          </p>
        </div>
        <div className="dance-bars flex items-end gap-1.5" aria-hidden>
          {s.week.map((d) => (
            <span key={d.day} className="flex flex-col items-center gap-1">
              <span className="flex h-12 items-end">
                <span
                  className={`w-2.5 rounded-full ${d.day === today ? "bg-[var(--gold)]" : d.min ? "bg-[var(--c-mood)]" : "bg-[var(--line)]"}`}
                  style={{ height: `${Math.max(12, (d.min / max) * 100)}%` }}
                />
              </span>
              <small className="text-[0.625rem] font-bold text-ink-3">{formatDay(d.day, { weekday: "narrow" })}</small>
            </span>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[0.8125rem] leading-snug text-ink-2">{t(`dance.lvl${s.level}` as Key, { total: s.total })}</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {DANCE_ADD.map((m) => (
          <button key={m} data-paper onClick={() => add(m)} className="press rounded-2xl border border-line bg-sunken py-2.5 text-[0.875rem] font-bold tabular">
            {countWords(`+${m} ${t("dance.min")}`, lang)}
          </button>
        ))}
      </div>
      {s.today > 0 && (
        <button data-paper onClick={undo} className="press mt-2 text-[0.7812rem] font-semibold text-ink-3 underline-offset-2 hover:underline">
          {t("dance.today", { min: s.today })} · {t("dance.undo")}
        </button>
      )}
    </Card>
  );
}
