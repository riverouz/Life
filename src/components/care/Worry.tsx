"use client";

import { useDraft } from "@/lib/drafts";
import { useState } from "react";
import { type Day } from "@/lib/dates";
import { putEntry, removeEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { falconReact } from "@/lib/mascot";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Button, Card, CardTitle } from "../ui";

type Worry = { text: string };

/**
 * Worry box: write the worry down, close the lid, and look at it again tomorrow.
 * Putting a worry off to a set time is a known way to stop it running all evening.
 */
export function WorryBox({ today }: { today: Day }) {
  const { t } = useI18n();
  const entries = useEntries("worry");
  const [text, setText] = useDraft("worry");
  const [leaving, setLeaving] = useState<string | null>(null);
  const all = entries ?? [];
  const locked = all.filter((e) => (e.day ?? today) >= today);
  const ready = all.filter((e) => (e.day ?? today) < today);

  const add = async () => {
    const v = text.trim();
    if (!v) return;
    vibrate("confirm");
    falconReact("log");
    await putEntry({ kind: "worry", day: today, data: { text: v.slice(0, 280) } satisfies Worry });
    setText("");
  };
  const letGo = (id: string) => {
    vibrate("done");
    setLeaving(id);
    window.setTimeout(() => {
      void removeEntry(id);
      // Keep a count for the badge, never the words.
      void putEntry({ kind: "worry-gone", day: today, data: {} });
      setLeaving(null);
    }, 650);
  };
  const keep = async (id: string, w: Worry) => {
    vibrate("tap");
    await putEntry({ id, kind: "worry", day: today, data: w });
  };

  return (
    <Card>
      <CardTitle icon="📦" tone="mood">
        {t("worry.title")}
      </CardTitle>
      <div className="flex gap-2">
        <input dir="auto"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void add()}
          maxLength={280}
          placeholder={t("worry.ph")}
          aria-label={t("worry.ph")}
          className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-sunken px-4 text-[0.9375rem]"
        />
        <Button onClick={() => void add()} disabled={!text.trim()}>
          {t("worry.lock")}
        </Button>
      </div>

      {locked.length > 0 && (
        <div className="worry-lid mt-3 flex items-center gap-3 rounded-2xl px-3 py-3">
          <Icon name="box" className="size-7 shrink-0" />
          <p className="text-[0.875rem] text-ink-2">{t("worry.locked", { n: locked.length })}</p>
        </div>
      )}

      {ready.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-[0.8125rem] font-semibold text-ink-3">{t("worry.open")}</p>
          {ready.slice(0, 5).map((e) => {
            const w = e.data as Worry;
            return (
              <div key={e.id} className={`worry-note rounded-2xl bg-sunken p-3${leaving === e.id ? " worry-gone" : ""}`}>
                <p dir="auto" className="text-[0.9375rem] leading-snug">{w.text}</p>
                <div className="mt-2 flex gap-2">
                  <Button className="btn-gold flex-1" onClick={() => letGo(e.id)}>
                    {t("worry.go")}
                  </Button>
                  <Button variant="ghost" className="flex-1" onClick={() => void keep(e.id, w)}>
                    {t("worry.keep")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

const GROUND = [
  { n: 5, key: "ground.see", emoji: "👀" },
  { n: 4, key: "ground.touch", emoji: "✋" },
  { n: 3, key: "ground.hear", emoji: "👂" },
  { n: 2, key: "ground.smell", emoji: "👃" },
  { n: 1, key: "ground.taste", emoji: "👅" },
] as const;

/** 5-4-3-2-1: back into the room when the head runs ahead. One sense at a time, tap to move on. */
export function GroundingCard() {
  const { t } = useI18n();
  const [step, setStep] = useState(-1);
  const done = step >= GROUND.length;
  const next = () => {
    vibrate(step + 1 >= GROUND.length ? "done" : "tick");
    if (step + 1 >= GROUND.length) falconReact("breathe");
    setStep((s) => s + 1);
  };
  return (
    <Card className="ground-card">
      <CardTitle icon="🌿" tone="mind">
        {t("ground.title")}
      </CardTitle>
      {step < 0 ? (
        <Button className="w-full" onClick={next}>
          {t("ground.start")}
        </Button>
      ) : done ? (
        <div className="animate-rise text-center">
          <p className="text-[1.0625rem] leading-snug font-bold">{t("ground.done")}</p>
          <button type="button" className="press mt-2 text-[0.8125rem] font-semibold text-ink-3" onClick={() => setStep(-1)}>
            {t("ground.again")}
          </button>
        </div>
      ) : (
        <button type="button" onClick={next} className="press w-full text-start" aria-live="polite">
          <span key={step} className="flex animate-rise items-center gap-3">
            <span className="ground-n figure tabular" aria-hidden>
              {GROUND[step].n}
            </span>
            <span className="min-w-0">
              <span className="block text-[1.0625rem] leading-snug font-bold">
                {GROUND[step].emoji} {t(GROUND[step].key)}
              </span>
              <span className="mt-1 block text-[0.7812rem] font-semibold text-ink-3">{t("ground.tap")}</span>
            </span>
          </span>
          <span className="mt-3 flex gap-1" aria-hidden>
            {GROUND.map((g, i) => (
              <span key={g.key} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-[var(--c-mind,var(--gold))]" : "bg-[var(--line)]"}`} />
            ))}
          </span>
        </button>
      )}
    </Card>
  );
}
