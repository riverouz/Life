"use client";
import type { Day } from "@/lib/dates";
import { DRINKS, type Drink } from "@/lib/care";
import { VITAL_KIND } from "@/lib/routines";
import { useEntries, useDayCheckin, useNotes } from "@/lib/hooks";
import { putEntry, removeEntry } from "@/lib/entries";
import type { LogAt } from "@/lib/log";
import { carryMeasureValue, carryVitalValue, MEASURES, type Measure } from "@/lib/measures";
import { step } from "@/lib/log";
import type { Key } from "@/lib/i18n";
import { offerUndo } from "@/lib/undo";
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
  const measureRow = rows.find((r) => r.day === day);
  const vitalRow = vitals.find((r) => r.day === day);
  const mine = measureRow?.data as Partial<Record<Measure, number>> | undefined;
  const vMine = vitalRow?.data as { bf?: number; rhr?: number; spo2?: number; sys?: number; dia?: number } | undefined;
  const START: Record<Measure, number> = { chest: 100, shoulders: 115, hips: 98, arm: 32, thigh: 56, neck: 38 };
  const put = (m: Measure, v: number) => {
    const prev = measureRow?.data ? { ...measureRow.data } : null;
    void putEntry({ id: `measure-${day}`, kind: "measure", day, data: { ...mine, [m]: v } });
    offerUndo("", async () => {
      if (prev) await putEntry({ id: `measure-${day}`, kind: "measure", day, data: prev });
      else await removeEntry(`measure-${day}`);
    });
  };
  const putV = (p: Record<string, number>) => {
    const prev = vitalRow?.data ? { ...vitalRow.data } : null;
    void putEntry({ id: `vital-${day}`, kind: VITAL_KIND, day, data: { ...vMine, ...p } });
    offerUndo("", async () => {
      if (prev) await putEntry({ id: `vital-${day}`, kind: VITAL_KIND, day, data: prev });
      else await removeEntry(`vital-${day}`);
    });
  };
  const bfVal = vMine?.bf ?? carryVitalValue(vitals, day, "bf");
  const rhrVal = vMine?.rhr ?? carryVitalValue(vitals, day, "rhr");
  const spo2Val = vMine?.spo2 ?? carryVitalValue(vitals, day, "spo2");
  const sysVal = vMine?.sys ?? carryVitalValue(vitals, day, "sys");
  const diaVal = vMine?.dia ?? carryVitalValue(vitals, day, "dia");
  const ar = lang === "ar";
  return (
    <div className="u-stack" style={{ gap: 10 }}>
      {MEASURES.map((m) => {
        const now = mine?.[m];
        const v = now ?? carryMeasureValue(rows, day, m, START[m]);
        return <Num key={m} icon="ruler" title={t(`measure.${m}` as Key)} value={v % 1 ? v.toFixed(1) : String(v)} unit={w("cm")} tone="u-mist" wide carried={now == null} onKeep={() => { vibrate("done"); put(m, v); }} onMinus={() => put(m, step(v, 0.5, -1, 10, 250))} onPlus={() => put(m, step(v, 0.5, 1, 10, 250))} />;
      })}
      <h3 className="u-h2" style={{ marginTop: 10 }}>{ar ? "المؤشرات الحيوية" : "Vitals"}</h3>
      <Num icon="scale" title={ar ? "نسبة الدهون" : "Body fat"} value={bfVal % 1 ? bfVal.toFixed(1) : String(bfVal)} unit="%" tone="u-mist" wide carried={vMine?.bf == null} onKeep={() => { vibrate("done"); putV({ bf: bfVal }); }} onMinus={() => putV({ bf: step(bfVal, 0.5, -1, 3, 65) })} onPlus={() => putV({ bf: step(bfVal, 0.5, 1, 3, 65) })} />
      <Num icon="heart" title={ar ? "نبض الراحة" : "Resting HR"} value={String(rhrVal)} unit="bpm" tone="u-mist" wide carried={vMine?.rhr == null} onKeep={() => { vibrate("done"); putV({ rhr: rhrVal }); }} onMinus={() => putV({ rhr: step(rhrVal, 1, -1, 35, 140) })} onPlus={() => putV({ rhr: step(rhrVal, 1, 1, 35, 140) })} />
      <Num icon="wind" title="SpO2" value={String(spo2Val)} unit="%" tone="u-mist" wide carried={vMine?.spo2 == null} onKeep={() => { vibrate("done"); putV({ spo2: spo2Val }); }} onMinus={() => putV({ spo2: step(spo2Val, 1, -1, 80, 100) })} onPlus={() => putV({ spo2: step(spo2Val, 1, 1, 80, 100) })} />
      <div className="l-pair">
        <Num icon="heart" title={ar ? "ضغط أعلى" : "BP sys"} value={String(sysVal)} tone="u-mist" carried={vMine?.sys == null} onKeep={() => { vibrate("done"); putV({ sys: sysVal }); }} onMinus={() => putV({ sys: step(sysVal, 1, -1, 70, 220) })} onPlus={() => putV({ sys: step(sysVal, 1, 1, 70, 220) })} />
        <Num icon="heart" title={ar ? "ضغط أدنى" : "BP dia"} value={String(diaVal)} tone="u-mist" carried={vMine?.dia == null} onKeep={() => { vibrate("done"); putV({ dia: diaVal }); }} onMinus={() => putV({ dia: step(diaVal, 1, -1, 40, 140) })} onPlus={() => putV({ dia: step(diaVal, 1, 1, 40, 140) })} />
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
        return (
          <Num
            key={d}
            icon={d === "energy" ? "flame" : "box"}
            title={t(`drink.${d}` as Key)}
            value={String(mine.length)}
            tone="u-mist"
            wide
            onMinus={mine.length ? () => {
              const target = mine[0];
              vibrate("off");
              void (async () => {
                await removeEntry(target.id);
                offerUndo("", async () => { await putEntry({ id: target.id, kind: "drink", day, data: target.data }); });
              })();
            } : null}
            onPlus={() => {
              vibrate("tap");
              void (async () => {
                const created = await putEntry({ kind: "drink", day, data: { type: d } });
                offerUndo("", () => removeEntry(created.id));
              })();
            }}
          />
        );
      })}
    </div>
  );
}
