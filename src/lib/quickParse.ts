import { normalizeNum } from "./num";

export type ParsedAction =
  | { kind: "water"; glasses: number; label: { en: string; ar: string } }
  | { kind: "weight"; kg: number; label: { en: string; ar: string } }
  | { kind: "sleep"; hours: number; label: { en: string; ar: string } }
  | { kind: "waist"; cm: number; label: { en: string; ar: string } }
  | { kind: "mood"; level: 1 | 2 | 3 | 4 | 5; label: { en: string; ar: string } }
  | { kind: "energy"; level: 1 | 2 | 3 | 4 | 5; label: { en: string; ar: string } };

/**
 * Parses a natural-language multi-log line in English or Iraqi Arabic into structured confirmable chips.
 * Example: "2 water 81.5kg slept 7.5h mood 4" or "كاسين ماي وزن 81.5 نوم 7.5 مزاج 4".
 */
export function parseQuickLog(raw: string): ParsedAction[] {
  const s = normalizeNum(raw).toLowerCase().replace(/\s+/g, " ").trim();
  if (!s) return [];
  const out: ParsedAction[] = [];

  // Water: dual Arabic ("كاسين" / "كوبين") or numeric + word
  if (/(كاسين|كوبين|كوبان|بطلين)/.test(s)) {
    out.push({ kind: "water", glasses: 2, label: { en: "+2 water", ar: "+2 ماي" } });
  } else {
    const wm = s.match(/(\d+(?:\.\d+)?)\s*(?:water|glass(?:es)?|cup(?:s)?|ماي|ماء|كوب|أكواب|اكواب|كاس|گلاص|كلاص)/)
      ?? s.match(/(?:water|ماي|ماء)\s*(\d+(?:\.\d+)?)/);
    if (wm) {
      const n = Math.min(20, Math.max(1, Math.round(Number(wm[1]))));
      out.push({ kind: "water", glasses: n, label: { en: `+${n} water`, ar: `+${n} ماي` } });
    }
  }

  // Weight
  const kgm = s.match(/(\d{2,3}(?:\.\d+)?)\s*(?:kg|kilo|كغم|كيلو)/)
    ?? s.match(/(?:weight|وزن|وزني)\s*(\d{2,3}(?:\.\d+)?)/);
  if (kgm) {
    const kg = Math.round(Number(kgm[1]) * 10) / 10;
    if (kg >= 25 && kg <= 350) out.push({ kind: "weight", kg, label: { en: `${kg} kg`, ar: `${kg} كغم` } });
  }

  // Sleep
  const slm = s.match(/(?:slept|sleep|نوم|نمت)\s*(\d{1,2}(?:\.\d+)?)/)
    ?? s.match(/(\d{1,2}(?:\.\d+)?)\s*(?:h|hr|hrs|hours?|ساعة|ساعات)\s*(?:sleep|نوم)?/);
  if (slm && /(sleep|slept|نوم|نمت|\bh\b|hr|hour|ساعة|ساعات)/.test(s)) {
    const h = Math.round(Number(slm[1]) * 4) / 4;
    if (h >= 0.5 && h <= 18) out.push({ kind: "sleep", hours: h, label: { en: `${h}h sleep`, ar: `${h} ساعة نوم` } });
  }

  // Waist
  const cm = s.match(/(?:waist|خصر|الخصر)\s*(\d{2,3}(?:\.\d+)?)/)
    ?? s.match(/(\d{2,3}(?:\.\d+)?)\s*(?:cm|سم)\s*(?:waist|خصر)?/);
  if (cm && /(waist|خصر)/.test(s)) {
    const v = Math.round(Number(cm[1]) * 10) / 10;
    if (v >= 40 && v <= 200) out.push({ kind: "waist", cm: v, label: { en: `${v} cm waist`, ar: `خصر ${v} سم` } });
  }

  // Mood
  const mm = s.match(/(?:mood|مزاج|المزاج)\s*([1-5])\b/);
  if (mm) {
    const level = Number(mm[1]) as 1 | 2 | 3 | 4 | 5;
    out.push({ kind: "mood", level, label: { en: `Mood ${level}/5`, ar: `مزاج ${level}/5` } });
  }

  // Energy
  const em = s.match(/(?:energy|طاقة|الطاقة)\s*([1-5])\b/);
  if (em) {
    const level = Number(em[1]) as 1 | 2 | 3 | 4 | 5;
    out.push({ kind: "energy", level, label: { en: `Energy ${level}/5`, ar: `طاقة ${level}/5` } });
  }

  return out;
}
