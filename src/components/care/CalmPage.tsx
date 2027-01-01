"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { nowMinIn, windDown } from "@/lib/care";
import { DEFAULT_TZ, type Day } from "@/lib/dates";
import { useDraft } from "@/lib/drafts";
import { putEntry, removeEntry, updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries, usePrefs, useSettings } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { show } from "@/lib/duo/overlay";
import { falconReact } from "@/lib/mascot";
import { clock, MIXER_PRESETS, mixerState, onMixer, onSound, playSound, setMixer, SOUNDS, soundState, stopMixer, stopSound, TIMERS, type MixerState, type SoundId } from "@/lib/sounds";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Icon, type IconName } from "../Icon";
import { nextTabId } from "../Segments";
import { ToolList } from "../ToolList";
import { Bean } from "../us/Bean";
import { Moon, Stars } from "../us/night/art";
import { BodyScanCard } from "./BodyScan";
import { Breathing } from "./Breathing";
import { StretchCard } from "./Cards";
import { ReframeCard } from "./Reframe";
import { GroundingCard } from "./Worry";

/** Calm on one page: breathe with the pea, get ready for tonight, put a worry away. What takes a few steps opens on its own. */
export function CalmPage({ today, left }: { today: Day; left: number }) {
  const { t } = useI18n();
  return (
    <div className="u z-page">
      <Breathing today={today} />
      <Tonight left={left} />
      <WorryBox today={today} />
      <ToolList grid tools={[
        { id: "ground", emoji: "🌿", title: t("ground.title"), render: () => <GroundingCard /> },
        { id: "scan", emoji: "⭐", title: t("scan.title"), render: () => <BodyScanCard /> },
        { id: "reframe", emoji: "🔁", title: t("reframe.title"), render: () => <ReframeCard /> },
        { id: "stretch", emoji: "🧍", title: t("stretch.title"), render: () => <StretchCard today={today} /> },
      ]} />
    </div>
  );
}

const SOUND: Record<SoundId, IconName> = { rain: "rain", waves: "waves", brown: "hum", fan: "fan" };
const SILENT = { sound: null, endsAt: null };
const SERVER_MIXER_SNAP: MixerState = { levels: { rain: 0, warmth: 0, wind: 0 }, endsAt: null, active: false };
/** Tonight as one night sky: when the phone goes away, when it's bed, and a sound to fall asleep to. */
function Tonight({ left }: { left: number }) {
  const { t, lang } = useI18n();
  const ar = lang === "ar";
  const prefs = usePrefs(), tz = useSettings()?.timezone || DEFAULT_TZ;
  const st = useSyncExternalStore(onSound, soundState, () => SILENT);
  const mixer = useSyncExternalStore(onMixer, mixerState, () => SERVER_MIXER_SNAP);
  const [now, setNow] = useState(0), [ms, setMs] = useState(0), [minutes, setMinutes] = useState<number>(30), [failed, setFailed] = useState(false);
  useEffect(() => {
    setNow(nowMinIn(tz));
    const id = window.setInterval(() => setNow(nowMinIn(tz)), 30_000);
    return () => window.clearInterval(id);
  }, [tz]);
  useEffect(() => {
    if (!st.sound && !mixer.active) return;
    setMs(Date.now());
    const id = window.setInterval(() => setMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [st.sound, mixer.active]);
  const n = windDown(prefs, left, now);
  const soon = (m: number) => (m <= 0 ? (m > -60 ? t("wind.now") : "") : m < 60 ? t("wind.inMin", { n: m }) : m < 360 ? t("wind.inH", { h: Math.floor(m / 60), m: m % 60 }) : "");
  const step = (icon: IconName, name: string, at: string, m: number) => <li data-now={(m <= 0 && m > -60) || undefined}><i><Icon name={icon} className="size-6" /></i><span className="u-grow"><b>{name}</b>{soon(m) && <small>{soon(m)}</small>}</span><b className="u-num" dir="ltr">{at}</b></li>;
  const mixLeft = mixer.active && mixer.endsAt && ms > 0 ? Math.max(0, mixer.endsAt - ms) : 0;
  const timerIds = TIMERS.map(String);
  return (
    <section className="z-night st-paper">
      <svg className="z-sky" viewBox="0 0 340 120" preserveAspectRatio="xMidYMin slice" aria-hidden><Stars at={[[30, 34], [84, 18], [128, 52], [176, 22], [214, 60], [326, 96]]} /><Moon x={286} y={46} r={24} /></svg>
      <h2 className="u-h">{t("wind.title")}</h2>
      <ol>{step("vibrate", t("wind.phone"), n.phoneAway, n.untilPhone)}{step("moon", t("wind.bed"), n.bedtime, n.untilBed)}</ol>
      <h3 className="u-h2">{t("snd.title")}</h3>
      <div className="z-sounds">{SOUNDS.map((s) => <button key={s.id} data-paper aria-pressed={st.sound === s.id} onClick={() => { vibrate("tap"); if (st.sound === s.id) stopSound(); else void playSound(s.id, minutes).then((ok) => setFailed(!ok)); }}><i><Icon name={SOUND[s.id]} className="size-7" /></i><b>{t(`snd.${s.id}` as Key)}</b></button>)}</div>
      <div
        className="z-mins"
        role="radiogroup"
        aria-label={t("snd.timer")}
        onKeyDown={(e) => {
          const next = nextTabId(timerIds, String(minutes), e.key, ar);
          if (!next || next === String(minutes)) return;
          e.preventDefault();
          const m = Number(next);
          vibrate("tick");
          setMinutes(m);
          if (st.sound) void playSound(st.sound, m);
          if (mixer.active) void setMixer(mixer.levels, m);
          const idx = timerIds.indexOf(next);
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[idx]?.focus();
        }}
      >
        {TIMERS.map((m) => <button key={m} data-paper role="radio" aria-checked={minutes === m} onClick={() => { vibrate("tick"); setMinutes(m); if (st.sound) void playSound(st.sound, m); if (mixer.active) void setMixer(mixer.levels, m); }}>{t("snd.min", { n: m })}</button>)}
      </div>
      {(failed || (st.sound && st.endsAt && ms > 0)) && <p className="z-left u-num">{failed ? t("snd.fail") : t("snd.left", { t: clock(Math.max(0, st.endsAt! - ms)) })}</p>}
      <div className="st-calm-presets" role="group" aria-label={ar ? "مزجات جاهزة" : "Sound presets"}>
        {MIXER_PRESETS.map((p) => {
          const on = mixer.active && Math.abs(mixer.levels.rain - p.levels.rain) < 0.03 && Math.abs(mixer.levels.warmth - p.levels.warmth) < 0.03 && Math.abs(mixer.levels.wind - p.levels.wind) < 0.03;
          return (
            <button key={p.id} type="button" data-paper className="st-chip-btn" aria-pressed={on} data-primary={on || undefined} onClick={() => { vibrate("tap"); if (on) stopMixer(); else void setMixer(p.levels, minutes); }}>
              <span aria-hidden>{p.emoji}</span>
              <span>{ar ? p.ar : p.en}</span>
            </button>
          );
        })}
        <button type="button" data-paper className="st-chip-btn" onClick={() => { vibrate("tap"); show({ k: "calm" }); }}>
          🎛️ {ar ? "مزج خاص…" : "Custom mix…"}
        </button>
      </div>
      {mixer.active && mixer.endsAt && ms > 0 && <p className="z-left u-num">{t("snd.left", { t: clock(mixLeft) })}</p>}
      <button data-paper className="z-row" role="switch" aria-checked={prefs.nightTint} onClick={() => { vibrate("tick"); void updatePrefs((p) => ({ nightTint: !p.nightTint })); }}><i><Icon name="sunset" className="size-6" /></i><b className="u-grow">{t("tint.title")}</b><span className="q-switch" data-on={prefs.nightTint || undefined} aria-hidden /></button>
    </section>
  );
}

type Worry = { text: string };
/** Write it down, close the lid, look again tomorrow: putting a worry off to a set time stops it running all evening. */
export function WorryBox({ today }: { today: Day }) {
  const { t } = useI18n();
  const all = useEntries("worry") ?? [], [text, setText] = useDraft("worry"), [gone, setGone] = useState<string | null>(null), role = usePrefs().role;
  const goneTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (goneTimerRef.current !== null) window.clearTimeout(goneTimerRef.current);
  }, []);
  const locked = all.filter((e) => (e.day ?? today) >= today).length, ready = all.filter((e) => (e.day ?? today) < today);
  const add = async () => {
    const v = text.trim();
    if (!v) return;
    vibrate("confirm");
    await putEntry({ kind: "worry", day: today, data: { text: v.slice(0, 280) } satisfies Worry });
    setText("");
  };
  const letGo = (entry: (typeof all)[number]) => {
    const snap = entry;
    vibrate("done");
    falconReact("log");
    setGone(snap.id);
    if (goneTimerRef.current !== null) window.clearTimeout(goneTimerRef.current);
    // Only the count is kept for the badge, never the words.
    goneTimerRef.current = window.setTimeout(() => {
      goneTimerRef.current = null;
      void removeEntry(snap.id);
      void putEntry({ kind: "worry-gone", day: today, data: {} });
      offerUndo(t("worry.title"), async () => {
        await putEntry({ id: snap.id, kind: "worry", day: snap.day, data: snap.data });
      });
      setGone(null);
    }, 420);
  };
  return (
    <section className="z-worry st-paper">
      <header><Bean role={role} face={ready.length ? "look" : locked ? "happy" : "calm"} size={84} bust touch act={{ key: locked, do: "nod" }} /><h2 className="u-h2 u-grow">{t("worry.title")}</h2>
        <svg viewBox="0 0 84 72" width={84} aria-hidden><rect x={8} y={26} width={68} height={42} rx={10} fill="#c98a5a" /><rect x={4} y={14} width={76} height={18} rx={8} fill="#e0a36f" transform={locked ? undefined : "rotate(-9 6 30)"} /><rect x={34} y={26} width={16} height={18} rx={5} fill="#ffd257" /></svg>
      </header>
      <form className="k-one" onSubmit={(e) => { e.preventDefault(); void add(); }}><input dir={text ? "auto" : undefined} value={text} maxLength={280} placeholder={t("worry.ph")} aria-label={t("worry.ph")} onChange={(e) => setText(e.target.value)} enterKeyHint="done" /><button data-paper className="u-round u-go" aria-label={t("worry.lock")} disabled={!text.trim()}><Icon name="check" className="size-6" /></button></form>
      {locked > 0 && <p className="z-left">{t("worry.locked", { n: locked })}</p>}
      {ready.slice(0, 5).map((e) => (
        <article key={e.id} data-gone={gone === e.id || undefined}><small>{t("worry.open")}</small><p dir="auto">{(e.data as Worry).text}</p><div className="q-yes"><button data-paper className="u-btn u-btn-sm" onClick={() => letGo(e)}>{t("worry.go")}</button><button data-paper className="u-btn u-btn-sm u-btn-soft" onClick={() => { vibrate("tap"); void putEntry({ id: e.id, kind: "worry", day: today, data: e.data }); }}>{t("worry.keep")}</button></div></article>
      ))}
    </section>
  );
}
