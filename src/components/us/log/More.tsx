"use client";
import type { Day } from "@/lib/dates";
import { DRINKS, type Drink } from "@/lib/care";
import { useEntries, useDayCheckin, useNotes } from "@/lib/hooks";
import { putEntry, removeEntry } from "@/lib/entries";
import type { LogAt } from "@/lib/log";
import { MEASURES, type Measure } from "@/lib/measures";
import { step } from "@/lib/log";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { vibrate } from "@/lib/haptics";
import { Craving } from "../../care/Craving";
import { EnergyPicker } from "../../care/Cards";
import { FeastCard } from "../../care/Food";
import { JournalSheet } from "../../today/TodaySheets";
import { ProgressPhotos } from "../../weight/Photos";
import { WorkoutScreen } from "../../workout/WorkoutScreen";
import { Over, Pan } from "../parts";
import { useUs } from "../useUs";
import { Num } from "./Stepper";

/** What is noted down now and then. Each opens from the foot of the log and nowhere else. */
export type Rare = Extract<LogAt, "measures" | "workout" | "stand" | "energy" | "journal" | "craving" | "feast" | "photos"> | "drinks2";

export function MoreSheet({ which, close, day, standing, addStanding }: { which: Rare | null; close: () => void; day: Day; standing: number; addStanding: (by: number) => void }) {
  const { w } = useUs();
  const checkin = useDayCheckin(day);
  const note = useNotes()?.get(day) ?? "";
  if (!which) return null;
  if (which === "journal") return <JournalSheet open onClose={close} day={day} mood={checkin?.mood ?? null} note={note} />;
  if (which === "workout") return <Over title={w("log.workout")} onClose={close}><div style={{ padding: "0.5rem 1rem 3rem" }}><WorkoutScreen embedded /></div></Over>;
  return (
    <Pan title={w(which === "drinks2" ? "log.other" : `log.${which}`)} onClose={close}>
      {which === "stand" && <Num icon="stand" title={w("log.stand")} value={String(standing)} tone="u-mist" wide onMinus={standing ? () => addStanding(-1) : null} onPlus={() => addStanding(1)} />}
      {which === "energy" && <EnergyPicker today={day} />}
      {which === "measures" && <Tape day={day} />}
      {which === "drinks2" && <OtherDrinks day={day} />}
      {which === "craving" && <Craving today={day} />}
      {which === "feast" && <FeastCard today={day} />}
      {which === "photos" && <ProgressPhotos today={day} mode="log" />}
    </Pan>
  );
}

/** The tape, one spot a row, each starting from the last time it was measured. */
function Tape({ day }: { day: Day }) {
  const { w } = useUs();
  const { t } = useI18n();
  const rows = useEntries("measure");
  if (!rows) return null;
  const mine = rows.find((r) => r.day === day)?.data as Partial<Record<Measure, number>> | undefined;
  const START: Record<Measure, number> = { chest: 100, shoulders: 115, hips: 98, arm: 32, thigh: 56, neck: 38 };
  const put = (m: Measure, v: number) => void putEntry({ id: `measure-${day}`, kind: "measure", day, data: { ...mine, [m]: v } });
  return (
    <div className="u-stack" style={{ gap: 10 }}>
      {MEASURES.map((m) => {
        const now = mine?.[m];
        const v = now ?? (rows.filter((r) => (r.day ?? "") < day && typeof r.data[m] === "number")[0]?.data[m] as number | undefined) ?? START[m];
        return <Num key={m} icon="ruler" title={t(`measure.${m}` as Key)} value={v % 1 ? v.toFixed(1) : String(v)} unit={w("cm")} tone="u-mist" wide carried={now == null} onKeep={() => { vibrate("done"); put(m, v); }} onMinus={() => put(m, step(v, 0.5, -1, 10, 250))} onPlus={() => put(m, step(v, 0.5, 1, 10, 250))} />;
      })}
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
