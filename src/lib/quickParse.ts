import { normalizeNum } from "./num";

export type ParsedAction =
  | { kind: "water"; glasses: number; label: { en: string; ar: string } }
  | { kind: "tea"; count: number; label: { en: string; ar: string } }
  | { kind: "coffee"; count: number; label: { en: string; ar: string } }
  | { kind: "nap"; minutes: number; label: { en: string; ar: string } }
  | { kind: "calm"; minutes: number; label: { en: string; ar: string } }
  | { kind: "meal"; slot?: "breakfast" | "lunch" | "dinner" | "snack"; dish: string; label: { en: string; ar: string } }
  | { kind: "task"; title: string; label: { en: string; ar: string } }
  | { kind: "journal"; text: string; label: { en: string; ar: string } }
  | { kind: "stand"; count: number; label: { en: string; ar: string } }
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
  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (!trimmed) return [];

  // Leading task/todo prefix isolates the whole line so e.g. "todo buy 2 water" doesn't log water.
  const taskMatch = trimmed.match(/^(?:todo|task|remind|مهمة|مهمه|تذكير)\s*[:\-]?\s+(.{2,80})$/i);
  if (taskMatch) {
    const title = taskMatch[1].trim().slice(0, 80);
    if (title.length >= 2) {
      return [{ kind: "task", title, label: { en: `Task: ${title}`, ar: `مهمة: ${title}` } }];
    }
  }

  // Leading note/journal prefix isolates the whole line so journal words never trigger stray water/tea logs.
  const journalMatch = trimmed.match(/^(?:note|journal|diary|ملاحظة|ملاحظه|مذكرة|مذكره|يوميات)\s*[:\-]?\s+(.{2,240})$/i);
  if (journalMatch) {
    const text = journalMatch[1].trim().slice(0, 240);
    if (text.length >= 2) {
      const preview = text.length > 26 ? `${text.slice(0, 26)}…` : text;
      return [{ kind: "journal", text, label: { en: `Note: ${preview}`, ar: `ملاحظة: ${preview}` } }];
    }
  }

  const s = normalizeNum(trimmed).toLowerCase();
  const out: ParsedAction[] = [];

  // Water: dual Arabic ("كاسين" / "كوبين") not followed by tea/coffee, or numeric + word
  if (/(?:كاسين|كوبين|كوبان|بطلين)(?!\s*(?:شاي|چاي|قهوة|قهوه|كهوة))/.test(s) && !/(?:كاسين|كوبين|كوبان)\s*(?:شاي|چاي|قهوة|قهوه|كهوة)/.test(s)) {
    out.push({ kind: "water", glasses: 2, label: { en: "+2 water", ar: "+2 ماي" } });
  } else {
    const wm = s.match(/(\d+(?:\.\d+)?)\s*(?:water|glass(?:es)?|cup(?:s)?\s+of\s+water|ماي|ماء|كوب\s*ماي|أكواب\s*ماي|اكواب\s*ماي|كاس\s*ماي|گلاص|كلاص)/)
      ?? s.match(/(?:water|ماي|ماء)\s*(\d+(?:\.\d+)?)/);
    if (wm) {
      const n = Math.min(20, Math.max(1, Math.round(Number(wm[1]))));
      out.push({ kind: "water", glasses: n, label: { en: `+${n} water`, ar: `+${n} ماي` } });
    }
  }

  // Tea (EN & Iraqi AR)
  if (/(?:كاسين|كوبين|استكانين)\s*(?:شاي|چاي)/.test(s)) {
    out.push({ kind: "tea", count: 2, label: { en: "+2 tea", ar: "+2 شاي" } });
  } else {
    const tm = s.match(/(\d+)\s*(?:tea|chai|شاي|چاي|استكان)/)
      ?? s.match(/(?:tea|chai|شاي|چاي|استكان)\s*(\d+)/);
    if (tm) {
      const count = Math.min(10, Math.max(1, Math.round(Number(tm[1]))));
      out.push({ kind: "tea", count, label: { en: `+${count} tea`, ar: `+${count} شاي` } });
    } else if (/\b(?:tea|chai)\b|شاي|چاي|استكان/.test(s)) {
      out.push({ kind: "tea", count: 1, label: { en: "+1 tea", ar: "+1 شاي" } });
    }
  }

  // Coffee (EN & Iraqi AR)
  if (/(?:كوبين|فنجانين)\s*(?:قهوة|قهوه|كهوة)/.test(s)) {
    out.push({ kind: "coffee", count: 2, label: { en: "+2 coffee", ar: "+2 قهوة" } });
  } else {
    const cm_ = s.match(/(\d+)\s*(?:coffee|espresso|latte|قهوة|قهوه|كهوة|كابتشينو)/)
      ?? s.match(/(?:coffee|espresso|latte|قهوة|قهوه|كهوة|كابتشينو)\s*(\d+)/);
    if (cm_) {
      const count = Math.min(10, Math.max(1, Math.round(Number(cm_[1]))));
      out.push({ kind: "coffee", count, label: { en: `+${count} coffee`, ar: `+${count} قهوة` } });
    } else if (/\b(?:coffee|espresso|latte)\b|قهوة|قهوه|كهوة|كابتشينو/.test(s)) {
      out.push({ kind: "coffee", count: 1, label: { en: "+1 coffee", ar: "+1 قهوة" } });
    }
  }

  // Nap
  const nm = s.match(/(?:nap|قيلولة|قيلوله|غفوة|غفوه)\s*(\d{1,3})/)
    ?? s.match(/(\d{1,3})\s*(?:m|min|mins|د|دقيقة)\s*(?:nap|قيلولة|قيلوله|غفوة|غفوه)/);
  if (nm) {
    const minutes = Math.min(180, Math.max(5, Math.round(Number(nm[1]))));
    out.push({ kind: "nap", minutes, label: { en: `${minutes}m nap`, ar: `قيلولة ${minutes}د` } });
  } else if (/(?:^|\s)(?:nap|قيلولة|قيلوله|غفوة|غفوه)(?:\s|$)/.test(s)) {
    out.push({ kind: "nap", minutes: 20, label: { en: "20m nap", ar: "قيلولة 20د" } });
  }

  // Calm / Breathing / Meditation
  const clm = s.match(/(?:calm|breathe|breathing|meditat(?:e|ion)|تنفس|هدوء|تأمل)\s*(\d{1,3})?/)
    ?? s.match(/(\d{1,3})\s*(?:m|min|mins|د|دقيقة)\s*(?:calm|breathe|تنفس|هدوء)/);
  const clmPre = s.match(/(\d{1,3})\s*(?:m|min|mins|د|دقيقة)\s*(?:calm|breathe|breathing|meditat(?:e|ion)|تنفس|هدوء|تأمل)/);
  if (clmPre) {
    const minutes = Math.min(120, Math.max(1, Math.round(Number(clmPre[1]))));
    out.push({ kind: "calm", minutes, label: { en: `${minutes}m calm`, ar: `هدوء ${minutes}د` } });
  } else if (clm && /(?:^|\s|,|،)(?:calm|breathe|breathing|meditat(?:e|ion)|تنفس|هدوء|تأمل)(?:\s|\d|,|،|$)/.test(s)) {
    const minutes = clm[1] ? Math.min(120, Math.max(1, Math.round(Number(clm[1])))) : 5;
    out.push({ kind: "calm", minutes, label: { en: `${minutes}m calm`, ar: `هدوء ${minutes}د` } });
  }

  // Meal (explicit slot or generic ate/meal)
  const slotMatch = trimmed.match(/(?:^|[،,]\s*)(?:(breakfast|فطور|ريوك|ريوق)|(lunch|غداء|غدا)|(dinner|عشاء|عشا)|(snack|سناك|تصبيرة))\s*[:\-]?\s+([^،,\d][^،,]{1,48})/i);
  const genericMatch = !slotMatch
    ? trimmed.match(/(?:^|[،,]\s*)(?:ate|meal|(تفطرت)|(تغديت)|(تعشيت)|أكلت|اكلت)\s+([^،,\d][^،,]{1,48})/i)
    : null;
  if (slotMatch || genericMatch) {
    const slot: "breakfast" | "lunch" | "dinner" | "snack" | undefined = slotMatch
      ? slotMatch[1] ? "breakfast" : slotMatch[2] ? "lunch" : slotMatch[3] ? "dinner" : "snack"
      : genericMatch![1] ? "breakfast" : genericMatch![2] ? "lunch" : genericMatch![3] ? "dinner" : undefined;
    const rawDish = slotMatch ? slotMatch[5] : genericMatch![4];
    const stopRe = /\s+(?:\d+(?:\.\d+)?\s+)?(?:(?:water|tea|chai|coffee|espresso|latte|sleep|slept|mood|energy|weight|waist|nap|calm|breathe|breathing|stand|stood)\b|ماي|ماء|شاي|چاي|قهوة|قهوه|كهوة|نوم|نمت|مزاج|طاقة|وزن|خصر|قيلولة|تنفس|هدوء|وقوف|وقفات|وقفت)(?:\s|$)/i;
    const dish = rawDish
      .split(stopRe)[0]
      .replace(/[.,،;:!؟?\s]+$/, "")
      .trim()
      .slice(0, 50);
    if (dish.length >= 2) {
      out.push({ kind: "meal", slot, dish, label: { en: `Meal: ${dish}`, ar: `وجبة: ${dish}` } });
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
  const slClock = s.match(/(?:slept|sleep|نوم|نمت)\s*(\d{1,2}):(\d{2})\b/)
    ?? s.match(/\b(\d{1,2}):(\d{2})\s*(?:h|hr|hrs|hours?|ساعة|ساعات)?\s*(?:sleep|نوم)\b/)
    ?? s.match(/(?:slept|sleep|نوم|نمت)\s*(\d{1,2})\s*(?:h|hr|hrs|hours?|ساعة|ساعات)\s*(\d{1,2})\s*(?:m|min|mins|د|دقيقة)?/)
    ?? s.match(/\b(\d{1,2})\s*(?:h|hr|hrs|hours?|ساعة|ساعات)\s*(\d{1,2})\s*(?:m|min|mins|د|دقيقة)?\s*(?:sleep|نوم)\b/);
  if (slClock) {
    if (Number(slClock[2]) < 60) {
      const h = Math.round((Number(slClock[1]) + Number(slClock[2]) / 60) * 4) / 4;
      if (h >= 0.5 && h <= 18) out.push({ kind: "sleep", hours: h, label: { en: `${h}h sleep`, ar: `${h} ساعة نوم` } });
    }
  } else {
    const slm = s.match(/(?:slept|sleep|نوم|نمت)\s*(\d{1,2}(?:\.\d+)?)/)
      ?? s.match(/(\d{1,2}(?:\.\d+)?)\s*(?:h|hr|hrs|hours?|ساعة|ساعات)\s*(?:sleep|نوم)?/);
    if (slm && /(sleep|slept|نوم|نمت|\bh\b|hr|hour|ساعة|ساعات)/.test(s)) {
      const h = Math.round(Number(slm[1]) * 4) / 4;
      if (h >= 0.5 && h <= 18) out.push({ kind: "sleep", hours: h, label: { en: `${h}h sleep`, ar: `${h} ساعة نوم` } });
    }
  }

  // Waist
  const cm = s.match(/(?:waist|خصر|الخصر)\s*(\d{2,3}(?:\.\d+)?)/)
    ?? s.match(/(\d{2,3}(?:\.\d+)?)\s*(?:cm|سم)\s*(?:waist|خصر)?/);
  if (cm && /(waist|خصر)/.test(s)) {
    const v = Math.round(Number(cm[1]) * 10) / 10;
    if (v >= 40 && v <= 200) out.push({ kind: "waist", cm: v, label: { en: `${v} cm waist`, ar: `خصر ${v} سم` } });
  }

  // Stand-ups
  const stm = s.match(/(\d{1,2})\s*(?:stand(?:-?ups?)?|وقوف|وقفات)/)
    ?? s.match(/(?:stand(?:-?ups?)?|وقوف)\s*(\d{1,2})/);
  if (stm) {
    const count = Math.min(24, Math.max(1, Math.round(Number(stm[1]))));
    out.push({ kind: "stand", count, label: { en: `+${count} stand`, ar: `+${count} وقوف` } });
  } else if (/(?:^|\s|,|،)(?:stood(?:\s+up)?|stand-?up|وقفت)(?:\s|,|،|$)/.test(s)) {
    out.push({ kind: "stand", count: 1, label: { en: "+1 stand", ar: "+1 وقوف" } });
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
