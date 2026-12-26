"use client";
import { addWater } from "@/lib/actions";
import { playWaterChime } from "@/lib/clicks";
import { todayIn, DEFAULT_TZ } from "@/lib/dates";
import { feels } from "@/lib/feel";
import { vibrate } from "@/lib/haptics";
import { useSettings } from "@/lib/hooks";
import { openLog } from "@/lib/log";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { db } from "@/lib/db";

/** Long-press fan above the center + button: 1-second muscle-memory logging. */
export function QuickRadial({ open, close }: { open: boolean; close: () => void }) {
  const { lang } = useI18n();
  const settings = useSettings();
  if (!open) return null;
  const ar = lang === "ar";
  const waterPlus = async () => {
    const day = todayIn(settings?.timezone || DEFAULT_TZ);
    vibrate("done");
    const was = (await db.water.get(day))?.count ?? 0;
    if (feels("clicks")) playWaterChime(was + 1);
    await addWater(day, 1);
    offerUndo("", async () => {
      const now = (await db.water.get(day))?.count ?? 0;
      await addWater(day, was - now);
    });
    toast("💧", ar ? "+1 كوب ماي" : "+1 glass");
    close();
  };
  const go = (at: Parameters<typeof openLog>[0]) => {
    vibrate("tap");
    close();
    openLog(at);
  };
  return (
    <div className="up-radial-scrim" role="dialog" aria-label={ar ? "تسجيل سريع" : "Quick log"} onClick={close}>
      <div className="up-radial" onClick={(e) => e.stopPropagation()}>
        <button onClick={() => void waterPlus()}><i aria-hidden>💧</i>{ar ? "+1 ماي" : "+1 Water"}</button>
        <button onClick={() => go("food")}><i aria-hidden>📷</i>{ar ? "وجبة" : "Meal"}</button>
        <button onClick={() => go("weight")}><i aria-hidden>⚖️</i>{ar ? "وزن" : "Weight"}</button>
        <button onClick={() => go("mood")}><i aria-hidden>😊</i>{ar ? "مزاج" : "Mood"}</button>
        <button onClick={() => go("workout")}><i aria-hidden>🏋️</i>{ar ? "تمرين" : "Gym"}</button>
      </div>
    </div>
  );
}
