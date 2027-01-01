"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { clockOf, MAX_SECS, nextRate, pauseVoice, playVoice, readMeta, record, useVoice, useVoiceTime, voiceRate, type Recording, type Take } from "@/lib/duo/voice";
import type { Post } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { vibrate } from "@/lib/haptics";
import { Icon } from "../Icon";
import { Bean } from "./Bean";
import type { Us } from "./useUs";

type Phase = "off" | "asking" | "held" | "open" | "ready";
const SLIDE = 96;

/**
 * Hold to talk, let go to send, slide away to drop it. A tap does the same without holding: it records
 * until the bin or the arrow. When the phone asks about the microphone first, the finger is long gone,
 * so that first one goes on by itself too.
 */
export function useRecorder(us: Us, onTake: (t: Take) => void) {
  const [phase, setPhase] = useState<Phase>("off");
  const [levels, setLevels] = useState<number[]>([]);
  const [secs, setSecs] = useState(0);
  const [slide, setSlide] = useState(0);
  const live = useRef<{ rec: Recording | null; at: number; down: boolean; x: number; dropped: boolean; asking: boolean; take: Take | null; /** This press started it, so its own click must not end it. */ began: boolean }>({ rec: null, at: 0, down: false, x: 0, dropped: false, asking: false, take: null, began: false });
  const { w, dir } = us;

  const reset = useCallback(() => {
    live.current.rec = null;
    live.current.take = null;
    live.current.asking = false;
    setPhase("off");
    setLevels([]);
    setSecs(0);
    setSlide(0);
  }, []);
  const drop = useCallback(() => {
    live.current.dropped = true;
    live.current.rec?.drop();
    vibrate("warn");
    reset();
  }, [reset]);
  const send = useCallback(async () => {
    const l = live.current, rec = l.rec;
    l.rec = null;
    let take: Take | null = l.take;
    try {
      if (!take && rec) take = await rec.stop();
    } catch {
      take = null;
    } finally {
      reset();
    }
    if (take && take.secs >= 0.5) onTake(take);
  }, [onTake, reset]);
  /** Lets go of the microphone and keeps what was said until it's sent or dropped. */
  const hold = useCallback(async () => {
    const l = live.current, rec = l.rec;
    if (!rec) return;
    l.rec = null;
    l.down = false;
    try {
      l.take = await rec.stop();
    } catch {
      l.take = null;
    }
    if (l.take) setPhase("ready");
    else reset();
  }, [reset]);

  const begin = async () => {
    const l = live.current;
    if (l.asking || l.rec) return;
    l.asking = true;
    l.dropped = false;
    setPhase("asking");
    const rec = await record((v) => setLevels((a) => [...a.slice(-23), v]));
    l.asking = false;
    if (typeof rec === "string") {
      reset();
      return toast("", w(rec === "old" ? "voice.old" : "voice.no"), 4000);
    }
    if (l.dropped) return rec.drop();
    l.rec = rec;
    l.at = performance.now();
    vibrate("confirm");
    setPhase(l.down ? "held" : "open");
  };

  const on = phase === "held" || phase === "open";
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => {
      const s = (performance.now() - live.current.at) / 1000;
      setSecs(s);
      if (s >= MAX_SECS) void hold();
    }, 200);
    // Nothing listens once Life is out of sight.
    const away = () => document.visibilityState !== "visible" && void hold();
    document.addEventListener("visibilitychange", away);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", away);
    };
  }, [on, hold]);
  useEffect(() => {
    const l = live.current;
    // The chat stays in memory behind the other tabs, so it has to be put back as it was too.
    return () => {
      l.dropped = true;
      l.rec?.drop();
      reset();
    };
  }, [reset]);

  const button = {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      live.current.began = phase === "off";
      if (phase !== "off" || e.button) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      Object.assign(live.current, { down: true, x: e.clientX });
      void begin();
    },
    onPointerMove: (e: PointerEvent) => {
      if (phase !== "held" || !live.current.down) return;
      const d = (live.current.x - e.clientX) * (dir === "rtl" ? -1 : 1);
      if (d > SLIDE) return drop();
      setSlide(Math.max(0, d));
    },
    onPointerUp: () => {
      const l = live.current;
      if (!l.down) return;
      l.down = false;
      setSlide(0);
      if (phase !== "held") return;
      if (performance.now() - l.at < 350) setPhase("open");
      else void send();
    },
    onPointerCancel: () => {
      live.current.down = false;
      setSlide(0);
      setPhase((p) => (p === "held" ? "open" : p));
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    // A keyboard or a screen reader presses without a finger.
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0 && phase === "off") void begin();
      else if (e.detail && live.current.began) live.current.began = false;
      else if (phase === "open" || phase === "ready") void send();
    },
  };
  const sendTake = useCallback(() => void send(), [send]);
  return { phase, busy: phase !== "off" && phase !== "asking", levels, secs, slide, drop, hold, send: sendTake, button };
}
export type Rec = ReturnType<typeof useRecorder>;

export function stepVoiceSeek(current: number, secs: number, key: string, rtl: boolean, step = 3): number | null {
  const end = Math.max(0, secs * 0.98);
  if (key === "Home") return 0;
  if (key === "End") return end;
  if (key !== "ArrowLeft" && key !== "ArrowRight") return null;
  const delta = (key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1) * step;
  return Math.min(end, Math.max(0, current + delta));
}

/** In place of the text field while something is being said. */
export function RecordBar({ us, rec }: { us: Us; rec: Rec }) {
  const { w, myRole, lang } = us;
  const near = Math.min(1, rec.slide / SLIDE);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        rec.drop();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [rec]);
  return (
    <div className={`v-bar ${myRole === "bride" ? "u-sun" : "u-blue"}`} role="status" aria-label={w("voice")}>
      <button data-paper className="v-bin" style={{ transform: `scale(${1 + near * 0.35})`, color: near > 0.45 ? "var(--u-coral)" : undefined }} aria-label={w("voice.drop")} onClick={rec.drop}><Icon name="trash" className="size-6" /></button>
      {rec.phase === "held" && <Icon name="chevronLeft" className="size-5 v-way" />}
      <span className="v-live" aria-hidden>{Array.from({ length: 24 }, (_, i) => rec.levels[rec.levels.length - 24 + i] ?? 0).map((l, i) => <i key={i} style={{ transform: `scaleY(${Math.min(1, 0.1 + Math.sqrt(l) * 1.7)})` }} />)}</span>
      <b className="u-num" dir="ltr">{clockOf(rec.secs)}</b>
      {rec.phase === "open" && (
        <button type="button" data-paper className="u-round" aria-label={lang === "ar" ? "إيقاف مؤقت" : "Pause preview"} onClick={() => { vibrate("tick"); void rec.hold(); }}><Icon name="clock" className="size-5" /></button>
      )}
      {rec.phase === "ready" && (
        <button type="button" data-paper className="u-round u-go" aria-label={w("send")} onClick={rec.send}><Icon name="send" className="size-5" /></button>
      )}
      <Bean role={myRole} face="calm" size={46} bust talking={rec.phase !== "ready" && (rec.levels.at(-1) ?? 0) > 0.03} />
    </div>
  );
}

/** A voice message in the chat. The button plays it, pointer dragging scrubs the waveform. */
export function VoiceBody({ us, p, held }: { us: Us; p: Post; /** The finger stayed down and opened the menu, so this tap is spent. */ held: () => boolean }) {
  const { w, dir } = us;
  const v = useVoice();
  const time = useVoiceTime(p.id);
  const { secs, bars } = readMeta(p.meta);
  const here = v.id === p.id, at = here ? time : 0;
  const scrubbing = useRef(false);
  const go = async (from?: number) => {
    if (held()) return;
    vibrate("tap");
    if (!(await playVoice(p.id, p.photo, from))) toast("", w("voice.lost"));
  };
  const scrubAt = (e: PointerEvent<HTMLSpanElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - r.left) / Math.max(1, r.width);
    void go(Math.max(0, Math.min(0.98, dir === "rtl" ? 1 - f : f)) * secs);
  };
  return (
    <span className="v-body">
      <button data-paper className="v-play" aria-label={w(here && v.on ? "voice.stop" : "voice.play")} onClick={() => { if (here && v.on) pauseVoice(); else void go(); }}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>{here && v.on ? <path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" /> : <path d="M8 5.200v13.600a1 1 0 0 0 1.500.850l11-6.800a1 1 0 0 0 0-1.700l-11-6.800A1 1 0 0 0 8 5.200Z" />}</svg>
      </button>
      <span className="v-side">
        <span className="v-wave" role="slider" tabIndex={0} aria-label={w("voice")} aria-valuemin={0} aria-valuemax={Math.max(1, Math.round(secs))} aria-valuenow={Math.round(at)} aria-valuetext={clockOf(here ? at : secs)} style={{ touchAction: "none" }}
          onPointerDown={(e) => { e.stopPropagation(); scrubbing.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); scrubAt(e); }}
          onPointerMove={(e) => { if (scrubbing.current) scrubAt(e); }}
          onPointerUp={() => { scrubbing.current = false; }}
          onPointerCancel={() => { scrubbing.current = false; }}
          onKeyDown={(e) => {
            const next = stepVoiceSeek(at, secs, e.key, dir === "rtl");
            if (next === null) return;
            e.preventDefault();
            e.stopPropagation();
            void go(next);
          }}>
          {bars.map((b, i) => <i key={i} data-on={!here || i / bars.length <= at / Math.max(0.1, secs)} style={{ height: `${b}%` }} />)}
        </span>
        <span className="v-foot"><small className="u-num" dir="ltr">{clockOf(here ? at : secs)}</small>
          {here && <button data-paper className="v-rate u-num" dir="ltr" aria-label={w("voice.speed")} onPointerDown={(e) => e.stopPropagation()} onClick={() => { vibrate("tick"); nextRate(); }}>{v.rate}×</button>}</span>
      </span>
    </span>
  );
}
