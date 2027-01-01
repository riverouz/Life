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
    setDraft("");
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
    <Card className="overflow-hidden st-paper" data-paper>
      <CardTitle icon="🎤" tone="gold">
        {t("sp.title")}
      </CardTitle>

      {editing ? (
        <>
          <textarea dir="auto"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                saveEdit();
              }
            }}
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
            <div className="st-paper rounded-2xl bg-sunken p-3" data-paper>
              <p className="text-[0.6875rem] text-ink-3">{t("sp.reads")}</p>
              <p className="text-xl font-bold tabular">{clock(est)}</p>
            </div>
            <div className="st-paper rounded-2xl bg-sunken p-3" data-paper>
              <p className="text-[0.6875rem] text-ink-3">{t("sp.runs")}</p>
              <p className="text-xl font-bold tabular">{sum.count}</p>
            </div>
            <div className="st-paper rounded-2xl bg-sunken p-3" data-paper>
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

const PROMPTER_SIZES = ["1.125rem", "1.3rem", "1.55rem"] as const;

/** Big, slow-scrolling text and a running clock, so a practice run feels like standing up for real. */
function Prompter({ text, target, onDone }: { text: string; target: number; onDone: (secs: number) => void }) {
  const { t, lang } = useI18n();
  const accumMsRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);
  const [secs, setSecs] = useState(0);
  const [running, setRunning] = useState(false);
  const [sizeIdx, setSizeIdx] = useState(1);

  useEffect(() => {
    if (!running) return;
    let gone = false, lock: { release(): Promise<void> } | null = null;
    void (navigator as { wakeLock?: { request(k: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock
      ?.request("screen")
      .then((l) => { if (gone) void l.release(); else lock = l; })
      .catch(() => {});
    const id = window.setInterval(() => {
      const elapsed = accumMsRef.current + (startedAtRef.current !== null ? performance.now() - startedAtRef.current : 0);
      setSecs(Math.round(elapsed / 1000));
    }, 250);
    return () => {
      gone = true;
      void lock?.release().catch(() => {});
      window.clearInterval(id);
    };
  }, [running]);

  const startOrResume = () => {
    startedAtRef.current = performance.now();
    setRunning(true);
    vibrate("tap");
  };
  const pause = () => {
    if (startedAtRef.current !== null) {
      accumMsRef.current += performance.now() - startedAtRef.current;
      startedAtRef.current = null;
      setSecs(Math.round(accumMsRef.current / 1000));
    }
    setRunning(false);
    vibrate("tick");
  };
  const finish = () => {
    const totalMs = accumMsRef.current + (startedAtRef.current !== null ? performance.now() - startedAtRef.current : 0);
    startedAtRef.current = null;
    setRunning(false);
    onDone(Math.round(totalMs / 1000));
  };
  const over = target > 0 && secs > target + 30;
  return (
    <div>
      <div className="mb-2 flex items-center justify-end gap-1.5">
        {!running && secs > 0 && (
          <button
            type="button"
            className="st-chip-btn me-auto"
            data-paper
            onClick={() => {
              accumMsRef.current = 0;
              startedAtRef.current = null;
              setSecs(0);
              vibrate("tick");
            }}
          >
            {lang === "ar" ? "↺ إعادة" : "↺ Reset"}
          </button>
        )}
        <button type="button" className="st-chip-btn" data-paper disabled={sizeIdx === 0} aria-label={lang === "ar" ? "تصغير الخط" : "Smaller text"} onClick={() => { vibrate("tick"); setSizeIdx((n) => Math.max(0, n - 1)); }}>A-</button>
        <button type="button" className="st-chip-btn" data-paper disabled={sizeIdx === PROMPTER_SIZES.length - 1} aria-label={lang === "ar" ? "تكبير الخط" : "Larger text"} onClick={() => { vibrate("tick"); setSizeIdx((n) => Math.min(PROMPTER_SIZES.length - 1, n + 1)); }}>A+</button>
      </div>
      <div
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === " ") {
            e.preventDefault();
            if (running) pause();
            else startOrResume();
          }
        }}
        className="sp-prompter max-h-[48vh] overflow-y-auto rounded-2xl bg-sunken p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--u-ink)]"
      >
        <p dir="auto" className="leading-[1.7] font-medium whitespace-pre-wrap" style={{ fontSize: PROMPTER_SIZES[sizeIdx] }}>{text}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <p className={`text-3xl font-bold tabular ${over ? "text-gold" : ""}`}>{clock(secs)}</p>
          <p className="text-[0.75rem] text-ink-3 tabular">{t("sp.aim", { time: clock(target) })}</p>
        </div>
        {running ? (
          <Button variant="soft" className="shrink-0" onClick={pause}>
            {lang === "ar" ? "⏸ إيقاف" : "⏸ Pause"}
          </Button>
        ) : (
          <Button className="btn-gold shrink-0" onClick={startOrResume}>
            ▶ {secs > 0 ? (lang === "ar" ? "متابعة" : "Resume") : t("sp.start")}
          </Button>
        )}
        {(running || secs > 0) && (
          <Button className="btn-gold shrink-0" onClick={finish}>
            ■ {t("sp.stop")}
          </Button>
        )}
      </div>
    </div>
  );
}
