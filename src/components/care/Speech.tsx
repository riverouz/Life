"use client";

import { useDraft } from "@/lib/drafts";
import { useEffect, useRef, useState } from "react";
import type { Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { falconReact } from "@/lib/mascot";
import { clock, paceOf, practiceSummary, readingSeconds, speechFit, type Practice, wordCount } from "@/lib/speech";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Button, Card, CardTitle, Sheet } from "../ui";

const ID = "speech";

/** The groom's wedding speech: write it, see how long it reads, and rehearse it with a timer. */
export function SpeechCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const rows = useEntries("speech");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useDraft("speech");
  const [practising, setPractising] = useState(false);
  if (!rows) return null;
  const row = rows.find((r) => r.id === ID);
  const text = String(row?.data.text ?? "");
  const runs = (Array.isArray(row?.data.runs) ? row.data.runs : []) as Practice[];
  const est = readingSeconds(text);
  const fit = speechFit(est);
  const sum = practiceSummary(runs, est);
  const pace = sum.count ? paceOf(sum.last, est) : null;

  const save = (next: { text?: string; runs?: Practice[] }) =>
    putEntry({ id: ID, kind: "speech", day: today, data: { text, runs, ...next } });

  const startEdit = () => {
    if (!draft) setDraft(text);
    setEditing(true);
  };
  const saveEdit = () => {
    void save({ text: draft.trim().slice(0, 6000) });
    setEditing(false);
    vibrate("tap");
  };
  const finishRun = (secs: number) => {
    setPractising(false);
    if (secs < 5) return;
    vibrate("done");
    falconReact("log");
    void save({ runs: [...runs, { day: today, secs }].slice(-30) });
  };

  return (
    <Card className="overflow-hidden">
      <CardTitle icon="🎤" tone="gold">
        {t("sp.title")}
      </CardTitle>

      {editing ? (
        <>
          <textarea dir="auto"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={8}
            autoFocus
            placeholder={t("sp.ph")}
            className="w-full resize-none rounded-2xl border border-line bg-sunken p-3 text-[1rem] leading-relaxed outline-none focus:border-gold"
          />
          <p className="mt-1 text-[0.75rem] text-ink-3 tabular">
            {t("sp.live", { w: wordCount(draft), time: clock(readingSeconds(draft)) })}
          </p>
          <div className="mt-2 flex gap-2">
            <Button variant="soft" className="flex-1" onClick={() => setEditing(false)}>
              {t("letter.cancel")}
            </Button>
            <Button className="btn-gold flex-1" onClick={saveEdit}>
              {t("sp.save")}
            </Button>
          </div>
        </>
      ) : !text ? (
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-[0.875rem] leading-snug text-ink-2">{t("sp.empty")}</p>
          <Button className="btn-gold shrink-0" onClick={startEdit}>
            <Icon name="pen" className="size-6 shrink-0" /> {t("sp.write")}
          </Button>
        </div>
      ) : (
        <>
          <div className="sp-stats grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-sunken p-3">
              <p className="text-[0.6875rem] text-ink-3">{t("sp.reads")}</p>
              <p className="text-xl font-bold tabular">{clock(est)}</p>
            </div>
            <div className="rounded-2xl bg-sunken p-3">
              <p className="text-[0.6875rem] text-ink-3">{t("sp.runs")}</p>
              <p className="text-xl font-bold tabular">{sum.count}</p>
            </div>
            <div className="rounded-2xl bg-sunken p-3">
              <p className="text-[0.6875rem] text-ink-3">{t("sp.last")}</p>
              <p className="text-xl font-bold tabular">{sum.count ? clock(sum.last) : "–"}</p>
            </div>
          </div>
          <p className={`mt-3 text-[0.8125rem] leading-snug ${fit === "good" ? "text-ink-2" : "text-gold"}`}>
            {sum.ready ? t("sp.ready") : t(`sp.fit.${fit}` as const)}
          </p>
          {pace && pace !== "good" && <p className="mt-1 text-[0.8125rem] leading-snug text-ink-2">{t(`sp.pace.${pace}` as const)}</p>}
          <div className="mt-3 flex gap-2">
            <Button variant="soft" className="flex-1" onClick={startEdit}>
              ✏️ {t("sp.edit")}
            </Button>
            <Button className="btn-gold flex-1" onClick={() => setPractising(true)}>
              ▶ {t("sp.practise")}
            </Button>
          </div>
        </>
      )}

      <Sheet open={practising} onClose={() => setPractising(false)} title={t("sp.title")}>
        {practising && <Prompter text={text} target={est} onDone={finishRun} />}
      </Sheet>
    </Card>
  );
}

/** Big, slow-scrolling text and a running clock, so a practice run feels like standing up for real. */
function Prompter({ text, target, onDone }: { text: string; target: number; onDone: (secs: number) => void }) {
  const { t } = useI18n();
  const started = useRef<number | null>(null);
  const [secs, setSecs] = useState(0);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (started.current !== null) setSecs(Math.round((performance.now() - started.current) / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [running]);
  const start = () => {
    started.current = performance.now();
    setSecs(0);
    setRunning(true);
    vibrate("tap");
  };
  const over = target > 0 && secs > target + 30;
  return (
    <div>
      <div className="sp-prompter max-h-[48vh] overflow-y-auto rounded-2xl bg-sunken p-4">
        <p className="text-[1.25rem] leading-[1.7] font-medium whitespace-pre-wrap">{text}</p>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className={`text-3xl font-bold tabular ${over ? "text-gold" : ""}`}>{clock(secs)}</p>
          <p className="text-[0.75rem] text-ink-3 tabular">{t("sp.aim", { time: clock(target) })}</p>
        </div>
        {running ? (
          <Button className="btn-gold shrink-0" onClick={() => onDone(secs)}>
            ■ {t("sp.stop")}
          </Button>
        ) : (
          <Button className="btn-gold shrink-0" onClick={start}>
            ▶ {t("sp.start")}
          </Button>
        )}
      </div>
    </div>
  );
}
