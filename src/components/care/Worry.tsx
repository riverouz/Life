"use client";

import { useState } from "react";
import { type Day } from "@/lib/dates";
import { putEntry, removeEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { falconReact } from "@/lib/mascot";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

type Worry = { text: string };

/**
 * Worry box: write the worry down, close the lid, and look at it again tomorrow.
 * Putting a worry off to a set time is a known way to stop it running all evening.
 */
export function WorryBox({ today }: { today: Day }) {
  const { t } = useI18n();
  const entries = useEntries("worry");
  const [text, setText] = useState("");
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
      <CardTitle icon="📦" tone="mood" sub={t("worry.sub")}>
        {t("worry.title")}
      </CardTitle>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void add()}
          maxLength={280}
          placeholder={t("worry.ph")}
          aria-label={t("worry.ph")}
          className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-sunken px-4 text-[15px]"
        />
        <Button onClick={() => void add()} disabled={!text.trim()}>
          {t("worry.lock")}
        </Button>
      </div>

      {locked.length > 0 && (
        <div className="worry-lid mt-3 flex items-center gap-3 rounded-2xl px-3 py-3">
          <span className="text-2xl" aria-hidden>🔒</span>
          <p className="text-[14px] text-ink-2">{t("worry.locked", { n: locked.length })}</p>
        </div>
      )}

      {ready.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-[13px] font-semibold text-ink-3">{t("worry.open")}</p>
          {ready.slice(0, 5).map((e) => {
            const w = e.data as Worry;
            return (
              <div key={e.id} className={`worry-note rounded-2xl bg-sunken p-3${leaving === e.id ? " worry-gone" : ""}`}>
                <p className="text-[15px] leading-snug">{w.text}</p>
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
