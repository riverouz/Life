"use client";
import type { Day } from "@/lib/dates";
import { DRINKS, type Drink } from "@/lib/care";
import { VITAL_KIND } from "@/lib/routines";
import { useEntries, useDayCheckin, useNotes } from "@/lib/hooks";
import { putEntry, removeEntry } from "@/lib/entries";
import type { LogAt } from "@/lib/log";
import { MEASURES, type Measure } from "@/lib/measures";
import { step } from "@/lib/log";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { vibrate } from "@/lib/haptics";
import { Craving } from "../../care/Craving";
import { FeastCard } from "../../care/Food";
import { JournalSheet } from "../../care/JournalSheet";
import { ProgressPhotos } from "../../weight/Photos";
import { WorkoutScreen } from "../../workout/WorkoutScreen";
import { Sheet } from "../../ui";
import { Pan } from "../parts";
import { useUs } from "../useUs";
import { Num } from "./Stepper";

/** What is noted down now and then. Each opens from the foot of the log and nowhere else. */
export type Rare = Extract<LogAt, "measures" | "workout" | "journal" | "craving" | "feast" | "photos"> | "drinks2";

export function MoreSheet({ which, close, day }: { which: Rare | null; close: () => void; day: Day }) {
  const { w } = useUs();
  const checkin = useDayCheckin(day);
  const note = useNotes()?.get(day) ?? "";
  if (!which) return null;
  if (which === "journal") return <JournalSheet open onClose={close} day={day} mood={checkin?.mood ?? null} note={note} />;
  const title = w(which === "drinks2" ? "log.other" : `log.${which}`);
  if (which === "measures" || which === "drinks2") return <Pan title={title} onClose={close}>{which === "measures" ? <Tape day={day} /> : <OtherDrinks day={day} />}</Pan>;
  return (
    <Sheet open onClose={close} title={title}>
      {which === "workout" && <WorkoutScreen embedded logging />}
      {which === "craving" && <Craving today={day} />}
      {which === "feast" && <FeastCard today={day} />}
      {which === "photos" && <ProgressPhotos today={day} mode="log" />}
    </Sheet>
  );
}

/** The tape & manual vitals, one spot a row, each starting from the last time it was measured. */
function Tape({ day }: { day: Day }) {
  const { w, lang } = useUs();
  const { t } = useI18n();
  const rows = useEntries("measure");
  const vitals = useEntries(VITAL_KIND);
  if (!rows || !vitals) return null;
  const mine = rows.find((r) => r.day === day)?.data as Partial<Record<Measure, number>> | undefined;
  const vMine = vitals.find((r) => r.day === day)?.data as { bf?: number; rhr?: number; spo2?: number; sys?: number; dia?: number } | undefined;
  const START: Record<Measure, number> = { chest: 100, shoulders: 115, hips: 98, arm: 32, thigh: 56, neck: 38 };
  const put = (m: Measure, v: number) => void putEntry({ id: `measure-${day}`, kind: "measure", day, data: { ...mine, [m]: v } });
  const putV = (p: Record<string, number>) => void putEntry({ id: `vital-${day}`, kind: VITAL_KIND, day, data: { ...vMine, ...p } });
  const ar = lang === "ar";
  return (
    <div className="u-stack" style={{ gap: 10 }}>
      {MEASURES.map((m) => {
        const now = mine?.[m];
        const v = now ?? (rows.filter((r) => (r.day ?? "") < day && typeof r.data[m] === "number")[0]?.data[m] as number | undefined) ?? START[m];
        return <Num key={m} icon="ruler" title={t(`measure.${m}` as Key)} value={v % 1 ? v.toFixed(1) : String(v)} unit={w("cm")} tone="u-mist" wide carried={now == null} onKeep={() => { vibrate("done"); put(m, v); }} onMinus={() => put(m, step(v, 0.5, -1, 10, 250))} onPlus={() => put(m, step(v, 0.5, 1, 10, 250))} />;
      })}
      <h3 className="u-h2" style={{ marginTop: 10 }}>{ar ? "المؤشرات الحيوية" : "Vitals"}</h3>
      <Num icon="scale" title={ar ? "نسبة الدهون" : "Body fat"} value={String(vMine?.bf ?? 20)} unit="%" tone="u-mist" wide carried={vMine?.bf == null} onKeep={() => putV({ bf: vMine?.bf ?? 20 })} onMinus={() => putV({ bf: step(vMine?.bf ?? 20, 0.5, -1, 3, 65) })} onPlus={() => putV({ bf: step(vMine?.bf ?? 20, 0.5, 1, 3, 65) })} />
      <Num icon="heart" title={ar ? "نبض الراحة" : "Resting HR"} value={String(vMine?.rhr ?? 65)} unit="bpm" tone="u-mist" wide carried={vMine?.rhr == null} onKeep={() => putV({ rhr: vMine?.rhr ?? 65 })} onMinus={() => putV({ rhr: step(vMine?.rhr ?? 65, 1, -1, 35, 140) })} onPlus={() => putV({ rhr: step(vMine?.rhr ?? 65, 1, 1, 35, 140) })} />
      <Num icon="wind" title="SpO2" value={String(vMine?.spo2 ?? 98)} unit="%" tone="u-mist" wide carried={vMine?.spo2 == null} onKeep={() => putV({ spo2: vMine?.spo2 ?? 98 })} onMinus={() => putV({ spo2: step(vMine?.spo2 ?? 98, 1, -1, 80, 100) })} onPlus={() => putV({ spo2: step(vMine?.spo2 ?? 98, 1, 1, 80, 100) })} />
      <div className="l-pair">
        <Num icon="heart" title={ar ? "ضغط أعلى" : "BP sys"} value={String(vMine?.sys ?? 120)} tone="u-mist" carried={vMine?.sys == null} onKeep={() => putV({ sys: vMine?.sys ?? 120 })} onMinus={() => putV({ sys: step(vMine?.sys ?? 120, 1, -1, 70, 220) })} onPlus={() => putV({ sys: step(vMine?.sys ?? 120, 1, 1, 70, 220) })} />
        <Num icon="heart" title={ar ? "ضغط أدنى" : "BP dia"} value={String(vMine?.dia ?? 80)} tone="u-mist" carried={vMine?.dia == null} onKeep={() => putV({ dia: vMine?.dia ?? 80 })} onMinus={() => putV({ dia: step(vMine?.dia ?? 80, 1, -1, 40, 140) })} onPlus={() => putV({ dia: step(vMine?.dia ?? 80, 1, 1, 40, 140) })} />
      </div>
    </div>
  );
}

function OtherDrinks({ day }: { day: Day }) {
  const { t } = useI18n();
  const all = useEntries("drink") ?? [];
  return (
    <div className="u-stack" style={{ gap: 10 }}>
      {DRINKS.filter((d) => d !== "tea" && d !== "coffee").map((d: Drink) => {
        const mine = all.filter((e) => e.day === day && e.data.type === d);
        return <Num key={d} icon={d === "energy" ? "flame" : "box"} title={t(`drink.${d}` as Key)} value={String(mine.length)} tone="u-mist" wide onMinus={mine.length ? () => void removeEntry(mine[0].id) : null} onPlus={() => void putEntry({ kind: "drink", day, data: { type: d } })} />;
      })}
    </div>
  );
}
