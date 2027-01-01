"use client";

import { useDraft } from "@/lib/drafts";
import { useState } from "react";
import type { Day } from "@/lib/dates";
import type { Mood } from "@/lib/db";
import { putEntry, removeEntry } from "@/lib/entries";
import { useEntries } from "@/lib/hooks";
import { MOOD_KEYS } from "@/lib/i18n";
import { MOODS } from "@/lib/insights";
import { countJournalWords, JOURNAL_KIND, JOURNAL_MAX, journalId, promptFor } from "@/lib/journal";
import { falconReact } from "@/lib/mascot";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { GratitudeField } from "../care/Cards";
import { Button, Sheet, vibrate } from "../ui";

/** The journal: one page a day, as long as you like, with today's mood beside it. */
export function JournalSheet({ open, onClose, day, mood, note }: { open: boolean; onClose: () => void; day: Day; mood: Mood | null; note: string }) {
  const { t } = useI18n();
  const entries = useEntries(JOURNAL_KIND);
  const mine = entries?.find((e) => e.id === journalId(day));
  // An older one-line day note carries over as the start of today's page.
  const saved = mine ? String(mine.data.text ?? "") : note;
  return (
    <Sheet open={open} onClose={onClose} title={t("jr.title")}>
      {entries && <JournalForm key={`${day}:${saved}`} day={day} saved={saved} mood={mood} had={!!mine} onDone={onClose} />}
      <div className="mt-5 border-t border-line pt-4">
        <GratitudeField today={day} />
      </div>
    </Sheet>
  );
}

function JournalForm({ day, saved, mood, had, onDone }: { day: Day; saved: string; mood: Mood | null; had: boolean; onDone: () => void }) {
  const { t, lang } = useI18n();
  // What was typed and not saved yet comes back when the page is opened again.
  const [kept, keep] = useDraft(`journal-${day}`);
  const [text, setInput] = useState(kept || saved);
  const setText = (v: string) => {
    setInput(v);
    keep(v === saved ? "" : v);
  };
  const [shift, setShift] = useState(0);
  const m = mood ? MOODS[mood - 1] : null;
  const promptText = t(promptFor(day, shift));
  const words = countJournalWords(text);
  const save = async () => {
    keep("");
    const v = text.trim();
    if (v === saved.trim() && (had || !v)) return;
    const id = journalId(day);
    if (!v) {
      if (!had) return;
      const before = saved;
      await removeEntry(id);
      offerUndo(t("jr.cleared"), async () => {
        await putEntry({ id, kind: JOURNAL_KIND, day, data: { mood, tags: [], text: before } });
      });
      return;
    }
    vibrate("confirm");
    falconReact("log");
    await putEntry({ id, kind: JOURNAL_KIND, day, data: { mood, tags: [], text: v.slice(0, JOURNAL_MAX) } });
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
        onDone();
      }}
      className="space-y-3"
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-[0.9375rem] leading-snug font-semibold text-ink-2">{promptText}</p>
        <button
          type="button"
          className="st-chip-btn shrink-0"
          data-paper
          disabled={text.includes(promptText)}
          onClick={() => {
            vibrate("tick");
            setText(text.trim() ? `${text.trim()}\n\n${promptText}\n` : `${promptText}\n`);
          }}
        >
          {lang === "ar" ? "✍️ أدرج السؤال" : "✍️ Insert prompt"}
        </button>
        <button
          type="button"
          data-paper
          onClick={() => { vibrate("tick"); setShift((n) => n + 1); }}
          aria-label={t("jr.another")}
          className="press grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-ink-3"
        >
          <span aria-hidden>↻</span>
        </button>
      </div>
      <textarea
        dir="auto"
        value={text}
        maxLength={JOURNAL_MAX}
        rows={7}
        autoFocus
        aria-label={t("jr.title")}
        placeholder={t("jr.ph")}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            void save();
            onDone();
          }
        }}
        className="w-full resize-none rounded-2xl border border-line bg-sunken px-4 py-3 text-base leading-relaxed outline-none focus:border-mind"
      />
      <div className="flex items-center justify-between gap-2 text-[0.8125rem] text-ink-3">
        <span>{m ? t("jr.mood", { mood: `${m.emoji} ${t(MOOD_KEYS[m.value - 1])}` }) : t("jr.noMood")}</span>
        <span className="tabular-nums">
          {words} {lang === "ar" ? "كلمة" : words === 1 ? "word" : "words"}
          {text.length > JOURNAL_MAX - 500 ? ` · ${JOURNAL_MAX - text.length}` : ""}
        </span>
      </div>
      <Button type="submit" className="w-full">
        {t("sheet.save")}
      </Button>
    </form>
  );
}
