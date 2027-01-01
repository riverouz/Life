"use client";
import { useMemo, useState, type CSSProperties } from "react";
import { setSleep } from "@/lib/actions";
import { evening, NIGHT_KIND, nightAtId, nightAtOf, nightHolds, nightHours, type NightAt } from "@/lib/calm";
import { addDays, type Day } from "@/lib/dates";
import { db } from "@/lib/db";
import { putEntry, removeEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries, useImported, usePrefs, useWatchDays } from "@/lib/hooks";
import { clock } from "@/lib/log";
import { offerUndo } from "@/lib/undo";
import { NAP_KIND } from "@/lib/routines";
import { Pan } from "../parts";
import type { Us } from "../useUs";
import { Num } from "./Stepper";

const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const min = (hhmmStr: string, fallback = 420) => {
  const m = CLOCK_RE.exec(hhmmStr.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};
const hhmm = (m: number) => {
  const safe = Number.isFinite(m) ? Math.round(m) : 0;
  const x = ((safe % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
const near = (m: number) => (Number.isFinite(m) ? Math.round(m / 5) * 5 : 0);

/** A night by its two ends: when sleep came and when it went. The hours follow by themselves. */
export function NightPan({ us, day, hours, close }: { us: Us; day: Day; hours: number | null; close: () => void }) {
  const { w, lang } = us, prefs = usePrefs(), rows = useEntries(NIGHT_KIND), naps = useEntries(NAP_KIND), seen = useImported(day), past = useWatchDays(addDays(day, -14));
  const [mine, setMine] = useState<{ day: Day; at: NightAt } | null>(null);
  const [saving, setSaving] = useState(false);
  const napMins = Number(naps?.find((e) => e.id === `nap-${day}` && !e.deleted)?.data.mins) || 0;
  // Told before, else as the watch saw it, else the last night there was, else the usual hours.
  const start = useMemo((): NightAt | null => {
    if (!rows || !seen || !past) return null;
    const told = nightAtOf(rows.find((e) => e.id === nightAtId(day)));
    if (told && nightHolds(told, hours)) return told;
    if (seen.wake && seen.bed !== undefined && CLOCK_RE.test(seen.wake.trim())) return { bed: near(seen.bed), wake: hhmm(near(min(seen.wake))) };
    const last = [...past].filter(([d, x]) => d < day && x.wake && x.bed !== undefined && CLOCK_RE.test(x.wake.trim())).sort((a, b) => b[0].localeCompare(a[0]))[0]?.[1];
    const wake = last?.wake ? hhmm(near(min(last.wake))) : hhmm(min(prefs.wake, 420));
    return { bed: hours && Number.isFinite(hours) && hours > 0 ? near(1440 + min(wake) - hours * 60) : last?.bed !== undefined ? near(last.bed) : evening(min(prefs.bedtime, 1410)), wake };
  }, [rows, seen, past, day, hours, prefs.wake, prefs.bedtime]);
  if (!start) return null;
  const now = mine?.day === day ? mine.at : start, wake = 1440 + min(now.wake), long = nightHours(now);
  const move = (p: Partial<{ bed: number; wake: number }>) => { const bed = p.bed ?? now.bed, up = p.wake ?? wake; if (up - bed >= 30 && up - bed <= 16 * 60 && bed >= 1020 && up <= 2280) setMine({ day, at: { bed, wake: hhmm(up) } }); };
  const keep = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const was = (await db.sleep.get(day))?.hours ?? null, old = await db.entries.get(nightAtId(day));
      await putEntry({ id: nightAtId(day), kind: NIGHT_KIND, day, data: { bed: now.bed, wake: now.wake } });
      await setSleep(day, Math.round(long * 100) / 100);
      vibrate("done");
      offerUndo("", async () => { await setSleep(day, was); if (old && !old.deleted) await putEntry({ id: old.id, kind: NIGHT_KIND, day, data: old.data }); else await removeEntry(nightAtId(day)); });
      close();
    } finally {
      setSaving(false);
    }
  };
  const setNap = async (mins: number) => {
    const prev = napMins;
    vibrate(mins ? "done" : "off");
    if (mins > 0) await putEntry({ id: `nap-${day}`, kind: NAP_KIND, day, data: { mins } });
    else await removeEntry(`nap-${day}`);
    offerUndo("", async () => { if (prev > 0) await putEntry({ id: `nap-${day}`, kind: NAP_KIND, day, data: { mins: prev } }); else await removeEntry(`nap-${day}`); });
  };
  // From eight in the evening to noon, as wide as the panel.
  const at = (m: number) => (Number.isFinite(m) ? Math.min(1, Math.max(0, (m - 1200) / 960)) : 0);
  const sleepGoal = prefs.goals.sleep || 7;
  const goalBed = Math.max(1020, Math.min(wake - 30, near(wake - sleepGoal * 60)));
  return (
    <Pan title={w("night.when")} onClose={close}>
      <div className="hh-aim dd-night">
        <div className="dd-bar" aria-hidden><s style={{ "--a": at(now.bed), "--b": at(wake) } as CSSProperties}><b className="u-num" dir="ltr">{clock(long)}</b></s></div>
        <Num wide icon="moon" title={w("bed.from")} value={hhmm(now.bed)} tone="u-mist" slide={{ at: now.bed, by: 5, min: 1020, max: wake - 30, long: 12, show: hhmm, put: (v) => move({ bed: v }) }} onMinus={() => move({ bed: now.bed - 5 })} onPlus={() => move({ bed: now.bed + 5 })} />
        <Num wide icon="sunrise" title={w("bed.to")} value={now.wake} tone="u-mist" slide={{ at: wake, by: 5, min: now.bed + 30, max: 2280, long: 12, show: hhmm, put: (v) => move({ wake: v }) }} onMinus={() => move({ wake: wake - 5 })} onPlus={() => move({ wake: wake + 5 })} />
        <div className="up-qchips">
          <button type="button" data-paper aria-pressed={Math.abs(long - sleepGoal) < 0.09} onClick={() => { vibrate("tick"); move({ bed: goalBed }); }}>
            {lang === "ar" ? `هدف ${sleepGoal} س` : `Goal ${sleepGoal}h`}
          </button>
        </div>
        <div className="u-stack" style={{ gap: 6 }}>
          <small className="u-quiet" style={{ fontWeight: 700 }}>{lang === "ar" ? `قيلولة اليوم${napMins ? `: ${napMins} د` : ""}` : `Daytime nap${napMins ? `: ${napMins}m` : ""}`}</small>
          <div className="up-qchips">
            {[20, 45, 90].map((m) => <button key={m} type="button" data-paper aria-pressed={napMins === m} onClick={() => void setNap(m)}>+{m}m</button>)}
            {napMins > 0 && <button type="button" data-paper onClick={() => void setNap(0)}>{lang === "ar" ? "مسح" : "Clear"}</button>}
          </div>
        </div>
        <button type="button" data-paper className="u-btn" disabled={saving} onClick={() => void keep()}>{w("save")}</button>
      </div>
    </Pan>
  );
}
