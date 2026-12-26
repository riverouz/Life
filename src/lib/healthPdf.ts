import { addDays, type Day } from "./dates";
import { db } from "./db";
import { toPdf } from "./pdf";
import { saveFile } from "./saveFile";
import { VITAL_KIND } from "./routines";

export type HealthSummary = {
  range: string;
  days: number;
  weightStart: number | null;
  weightEnd: number | null;
  avgSleep: number | null;
  avgWater: number | null;
  workouts: number;
  habitsLogged: number;
  latestVital: { bf?: number; rhr?: number; spo2?: number; sys?: number; dia?: number } | null;
};

const avg = (nums: number[]) => (nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : null);

export async function collectHealthSummary(today: Day, days = 30): Promise<HealthSummary> {
  const from = addDays(today, -(days - 1));
  const [weights, sleeps, waters, sets, logs, vitals] = await Promise.all([
    db.weights.where("day").between(from, today, true, true).toArray(),
    db.sleep.where("day").between(from, today, true, true).toArray(),
    db.water.where("day").between(from, today, true, true).toArray(),
    db.sets.where("day").between(from, today, true, true).toArray(),
    db.habitLogs.where("day").between(from, today, true, true).toArray(),
    db.entries.where("kind").equals(VITAL_KIND).toArray(),
  ]);
  const wSorted = weights.sort((a, b) => a.day.localeCompare(b.day));
  const vLatest = vitals
    .filter((e) => !e.deleted && e.day && e.day <= today && e.day >= from)
    .sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""))[0];
  return {
    range: `${from} - ${today}`,
    days,
    weightStart: wSorted[0]?.weightKg ?? null,
    weightEnd: wSorted.at(-1)?.weightKg ?? null,
    avgSleep: avg(sleeps.filter((s) => s.hours != null && s.hours > 0).map((s) => s.hours!)),
    avgWater: avg(waters.filter((w) => w.count > 0).map((w) => w.count)),
    workouts: new Set(sets.map((s) => s.day)).size,
    habitsLogged: logs.filter((l) => l.done).length,
    latestVital: vLatest ? (vLatest.data as HealthSummary["latestVital"]) : null,
  };
}

/** Renders a clean single-page printable PDF health report using canvas + existing toPdf(). */
export async function exportHealthReport(today: Day, lang: "en" | "ar", days = 30): Promise<"saved" | "shared" | "failed"> {
  const sum = await collectHealthSummary(today, days);
  const W = 840, H = 1190;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return "failed";

  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#1b2445";
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.fillText(lang === "ar" ? "تقرير الصحة - Life" : "Life Health Report", 60, 96);
  ctx.fillStyle = "#5c647d";
  ctx.font = "22px system-ui, sans-serif";
  ctx.fillText(`${sum.range} (${sum.days}d)`, 60, 138);

  const rows: [string, string][] = [
    [lang === "ar" ? "الوزن" : "Weight", sum.weightEnd != null ? `${sum.weightStart ?? sum.weightEnd} -> ${sum.weightEnd} kg` : "-"],
    [lang === "ar" ? "معدل النوم" : "Avg sleep", sum.avgSleep != null ? `${sum.avgSleep} h` : "-"],
    [lang === "ar" ? "معدل الماي" : "Avg water", sum.avgWater != null ? `${sum.avgWater} / day` : "-"],
    [lang === "ar" ? "أيام التمرين" : "Workout days", String(sum.workouts)],
    [lang === "ar" ? "العادات المنجزة" : "Habit ticks", String(sum.habitsLogged)],
  ];
  if (sum.latestVital) {
    const v = sum.latestVital;
    if (v.bf != null) rows.push([lang === "ar" ? "نسبة الدهون" : "Body fat", `${v.bf}%`]);
    if (v.rhr != null) rows.push([lang === "ar" ? "نبض الراحة" : "Resting HR", `${v.rhr} bpm`]);
    if (v.spo2 != null) rows.push(["SpO2", `${v.spo2}%`]);
    if (v.sys != null && v.dia != null) rows.push([lang === "ar" ? "ضغط الدم" : "Blood pressure", `${v.sys}/${v.dia}`]);
  }

  let y = 220;
  for (const [k, v] of rows) {
    ctx.fillStyle = "#f2ecde";
    ctx.fillRect(60, y - 42, W - 120, 74);
    ctx.fillStyle = "#48506b";
    ctx.font = "24px system-ui, sans-serif";
    ctx.fillText(k, 88, y + 3);
    ctx.fillStyle = "#1b2445";
    ctx.font = "bold 28px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(v, W - 88, y + 4);
    ctx.textAlign = "left";
    y += 96;
  }

  const jpeg = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.9));
  if (!jpeg) return "failed";
  const pdf = toPdf([{ jpeg, w: W, h: H }]);
  return saveFile(pdf, `life-health-${today}.pdf`);
}
