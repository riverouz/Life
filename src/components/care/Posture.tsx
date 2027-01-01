"use client";

import { useEffect, useRef, useState } from "react";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { putEntry } from "@/lib/entries";
import type { Day } from "@/lib/dates";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Button, Card, CardTitle } from "../ui";

export const POSTURE_CUES: Key[] = ["posture.c1", "posture.c2", "posture.c3", "posture.c4"];
const WALL_SECONDS = 60;

/** How to stand in photos, plus a one-minute wall stand that teaches the body the shape. */
export function PostureCard({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const [left, setLeft] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const remainMsRef = useRef(WALL_SECONDS * 1000);
  const endAtRef = useRef(0);
  const lastTickSecRef = useRef<number | null>(null);
  const running = left !== null && left > 0 && !paused;

  useEffect(() => {
    if (!running) return;
    endAtRef.current = performance.now() + remainMsRef.current;
    let gone = false, lock: { release(): Promise<void> } | null = null;
    void (navigator as { wakeLock?: { request(k: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock
      ?.request("screen")
      .then((l) => { if (gone) void l.release(); else lock = l; })
      .catch(() => {});
    const tick = () => {
      const remMs = Math.max(0, endAtRef.current - performance.now());
      remainMsRef.current = remMs;
      const nextSec = Math.ceil(remMs / 1000);
      setLeft(nextSec);
      if (nextSec <= 3 && nextSec > 0 && lastTickSecRef.current !== nextSec) {
        lastTickSecRef.current = nextSec;
        vibrate("tick");
      }
      if (remMs <= 0) {
        window.clearInterval(id);
        vibrate("done");
        falconReact("all");
        // Each full minute counts toward the "Stand tall" badge.
        void putEntry({ kind: "posture", day: today, data: { secs: WALL_SECONDS } });
      }
    };
    const id = window.setInterval(tick, 200);
    const onVis = () => { if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      gone = true;
      void lock?.release().catch(() => {});
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [running, today]);

  const start = () => {
    vibrate("tap");
    remainMsRef.current = WALL_SECONDS * 1000;
    lastTickSecRef.current = null;
    setPaused(false);
    setLeft(WALL_SECONDS);
  };
  const pause = () => {
    remainMsRef.current = Math.max(0, endAtRef.current - performance.now());
    setLeft(Math.ceil(remainMsRef.current / 1000));
    setPaused(true);
    vibrate("tick");
  };
  const resume = () => {
    setPaused(false);
    vibrate("tap");
  };
  const reset = () => {
    remainMsRef.current = WALL_SECONDS * 1000;
    lastTickSecRef.current = null;
    setPaused(false);
    setLeft(null);
  };

  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="📷" tone="body">
        {t("posture.title")}
      </CardTitle>
      <ol className="space-y-1.5">
        {POSTURE_CUES.map((k, i) => (
          <li key={k} className="flex gap-2.5 text-[0.9062rem] leading-snug">
            <span className="figure tabular w-4 shrink-0 font-extrabold text-gold">{i + 1}</span>
            <span>{t(k)}</span>
          </li>
        ))}
      </ol>
      <div className="mt-3 border-t border-line pt-3">
        {left == null ? (
          <Button className="w-full" onClick={start}>
            <Icon name="stand" className="size-6 shrink-0" /> {t("posture.wall")}
          </Button>
        ) : left > 0 ? (
          <div
            onKeyDown={(e) => {
              if (e.key === " " && e.target === e.currentTarget) {
                e.preventDefault();
                if (paused) resume();
                else pause();
              } else if (e.key === "Escape") {
                e.preventDefault();
                reset();
              }
            }}
            tabIndex={0}
          >
            <progress className="st-work-prog mb-2.5 w-full" value={WALL_SECONDS - left} max={WALL_SECONDS} />
            <div className="flex flex-wrap items-center gap-3" role="timer">
              <span className="figure tabular text-3xl font-extrabold text-gold">{left}</span>
              <span className="min-w-0 flex-1 text-[0.8438rem] leading-snug text-ink-2">{t("posture.wallHow")}</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" className="st-chip-btn" data-paper onClick={paused ? resume : pause}>
                {paused ? (lang === "ar" ? "▶ متابعة" : "▶ Resume") : (lang === "ar" ? "⏸ إيقاف" : "⏸ Pause")}
              </button>
              <button type="button" className="st-chip-btn" data-paper onClick={reset}>
                {lang === "ar" ? "إلغاء" : "Cancel"}
              </button>
            </div>
          </div>
        ) : (
          <div className="animate-rise flex flex-wrap items-center justify-between gap-2">
            <p className="text-[0.9375rem] font-bold">{t("posture.wallDone")}</p>
            <button type="button" className="st-chip-btn" data-paper onClick={reset}>
              {t("ground.again")}
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}
