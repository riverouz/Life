"use client";

import { useState } from "react";
import { setMood } from "@/lib/actions";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { useCheckins, useDayCheckin, useEntries } from "@/lib/hooks";
import { MOODS } from "@/lib/insights";
import { MOOD_KEYS, type Key } from "@/lib/i18n";
import { vibrate } from "@/lib/haptics";
import { falconReact } from "@/lib/mascot";
import { JOURNAL_TAGS } from "@/lib/report";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

/** A different question each day, as the hint in the empty box. */
const PROMPTS = ["journal.ph", "journal.p1", "journal.p2", "journal.p3", "journal.p4", "journal.p5", "journal.p6", "journal.p7"] as const;

/** Mood, a few tags and a line or two. The chart shows the last two weeks of moods. */
export function JournalCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const entries = useEntries("journal");
  const checkins = useCheckins();
  const checkin = useDayCheckin(today);
  const [mood, setMoodState] = useState<number | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const current = mood ?? checkin?.mood ?? null;

  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const recent = (entries ?? []).slice(0, 3);

  const save = async () => {
    if (current == null) return;
    vibrate("confirm");
    falconReact("log");
    await setMood(today, current as 1 | 2 | 3 | 4 | 5);
    await putEntry({ kind: "journal", day: today, data: { mood: current, tags, text: text.trim() } });
    setText("");
    setTags([]);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <Card>
      <CardTitle icon="📓" tone="mood">
        {t("journal.title")}
      </CardTitle>
      <div className="grid grid-cols-5 gap-1.5">
        {MOODS.map((m) => (
          <button
            key={m.value}
            onClick={() => {
              vibrate("tap");
              setMoodState(m.value);
            }}
            aria-pressed={current === m.value}
            className={`press flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl text-[0.6875rem] font-semibold ${current === m.value ? "bg-mood text-white on-fill" : "bg-mood-soft text-mood"}`}
          >
            <span className="text-2xl" aria-hidden>{m.emoji}</span>
            {t(MOOD_KEYS[m.value - 1])}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {JOURNAL_TAGS.map((tag) => {
          const on = tags.includes(tag);
          return (
            <button
              key={tag}
              onClick={() => setTags(on ? tags.filter((x) => x !== tag) : [...tags, tag])}
              aria-pressed={on}
              className={`press min-h-9 rounded-full px-3 text-[0.8125rem] font-semibold ${on ? "bg-mood text-white on-fill" : "bg-sunken text-ink-2"}`}
            >
              {t(`tag.${tag}` as Key)}
            </button>
          );
        })}
      </div>
      <textarea dir="auto"
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 400))}
        placeholder={t(PROMPTS[Number(today.replaceAll("-", "")) % PROMPTS.length])}
        rows={2}
        className="mt-3 w-full resize-none rounded-2xl border border-line bg-sunken p-3 text-[1rem] outline-none focus:border-mood"
      />
      <Button className="mt-2 w-full" disabled={current == null} onClick={() => void save()}>
        {saved ? t("journal.saved") : t("journal.save")}
      </Button>

      <p className="mt-4 mb-2 text-[0.8125rem] font-semibold text-ink-3">{t("journal.chart")}</p>
      <div className="flex h-16 items-end gap-1" aria-hidden>
        {days.map((d) => {
          const v = checkins?.moods.get(d);
          return (
            <div key={d} className="flex flex-1 items-end">
              <div className={`w-full rounded-t-md ${v ? "bg-mood" : "bg-sunken"}`} style={{ height: v ? `${v * 20}%` : "8%", transition: "height 500ms var(--ease-settle)" }} />
            </div>
          );
        })}
      </div>

      {recent.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-[0.8125rem] font-semibold text-ink-3">{t("journal.recent")}</p>
          {recent.map((e) => (
            <div key={e.id} className="rounded-2xl bg-sunken p-3 text-[0.875rem]">
              <p className="font-semibold">
                {MOODS.find((m) => m.value === e.data.mood)?.emoji} <span className="text-ink-3 tabular">{e.day ? formatDay(e.day, { weekday: "short", day: "numeric", month: "short" }) : ""}</span>
              </p>
              {Array.isArray(e.data.tags) && e.data.tags.length > 0 && (
                <p className="text-[0.75rem] text-ink-3">{(e.data.tags as string[]).map((x) => t(`tag.${x}` as Key)).join(" · ")}</p>
              )}
              {typeof e.data.text === "string" && e.data.text && <p dir="auto" className="mt-1 text-ink-2">{e.data.text}</p>}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
