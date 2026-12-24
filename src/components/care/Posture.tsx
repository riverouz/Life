"use client";

import { useEffect, useState } from "react";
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
  const { t } = useI18n();
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (left == null || left <= 0) return;
    const id = window.setTimeout(() => {
      const next = left - 1;
      setLeft(next);
      if (next === 0) {
        vibrate("done");
        falconReact("all");
        // Each full minute counts toward the "Stand tall" badge.
        void putEntry({ kind: "posture", day: today, data: { secs: WALL_SECONDS } });
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [left, today]);

  return (
    <Card>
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
          <Button className="w-full" onClick={() => {
              vibrate("tap");
              setLeft(WALL_SECONDS);
            }}>
            <Icon name="stand" className="size-6 shrink-0" /> {t("posture.wall")}
          </Button>
        ) : left > 0 ? (
          <button type="button" className="press flex w-full items-center gap-3 text-start" onClick={() => setLeft(null)} role="timer">
            <span className="figure tabular text-3xl font-extrabold text-gold">{left}</span>
            <span className="text-[0.8438rem] leading-snug text-ink-2">{t("posture.wallHow")}</span>
          </button>
        ) : (
          <p className="animate-rise text-[0.9375rem] font-bold">
            {t("posture.wallDone")}{" "}
            <button type="button" className="press text-[0.8125rem] font-semibold text-ink-3" onClick={() => setLeft(null)}>
              {t("ground.again")}
            </button>
          </p>
        )}
      </div>
    </Card>
  );
}
