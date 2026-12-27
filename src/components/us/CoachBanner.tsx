"use client";
import { useEffect, useState } from "react";
import { addWater } from "@/lib/actions";
import { playWaterChime } from "@/lib/clicks";
import { coachDismissKey, type CoachTip } from "@/lib/coach";
import { db } from "@/lib/db";
import { show } from "@/lib/duo/overlay";
import { feels } from "@/lib/feel";
import { emitInput } from "@/lib/inputReaction";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../Icon";
import { vibrate } from "../ui";
import type { Us } from "./useUs";

const COACH_EVENT = "life:coach-dismiss";

type CoachEventDetail = { day: string; id: string };

/**
 * Shared persisted & actionable Smart Coach banner used on both Home and /me.
 * Dismissing or running the tip's 1-tap action persists per day and syncs live across views.
 */
export function CoachBanner({ us, tip, compact = false }: { us: Us; tip: CoachTip | null; compact?: boolean }) {
  const { today, lang, myRole } = us;
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const prefix = `life-coach:${today}:`;
      const ids: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) ids.push(k.slice(prefix.length));
      }
      setDismissedIds(ids);
    } catch {
      setDismissedIds([]);
    }

    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<CoachEventDetail>).detail;
      if (!detail || detail.day !== today) return;
      setDismissedIds((prev) => (prev.includes(detail.id) ? prev : [...prev, detail.id]));
    };
    window.addEventListener(COACH_EVENT, onSync);
    return () => window.removeEventListener(COACH_EVENT, onSync);
  }, [today]);

  if (!tip || dismissedIds.includes(tip.id)) return null;

  const dismiss = (id: string) => {
    setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    try { localStorage.setItem(coachDismissKey(today, id), "1"); } catch {}
    try { window.dispatchEvent(new CustomEvent<CoachEventDetail>(COACH_EVENT, { detail: { day: today, id } })); } catch {}
  };

  const runAction = async () => {
    if (!tip.action) return;
    if (tip.action.kind === "calm") {
      vibrate("tap");
      dismiss(tip.id);
      show({ k: "calm" });
      return;
    }
    const prev = (await db.water.get(today))?.count ?? 0;
    vibrate("done");
    if (feels("clicks")) playWaterChime(prev + 1);
    await addWater(today, 1);
    emitInput("water", { day: today, role: myRole });
    offerUndo("", async () => {
      const now = (await db.water.get(today))?.count ?? 0;
      await addWater(today, prev - now);
    });
    toast("💧", lang === "ar" ? "+1 كوب ماي" : "+1 glass");
    dismiss(tip.id);
  };

  return (
    <div className="up-coach st-paper st-coach-card" data-paper role="status" style={compact ? { margin: 0 } : undefined}>
      <i aria-hidden>{tip.emoji}</i>
      <div className="u-grow"><b>{tip.title[lang]}</b><small>{tip.body[lang]}</small></div>
      <div className="st-coach-actions">
        {tip.action && (
          <button type="button" className="st-chip-btn" data-primary onClick={() => void runAction()}>
            {tip.action.label[lang]}
          </button>
        )}
        <button type="button" className="u-round" aria-label={lang === "ar" ? "إخفاء" : "Dismiss"} onClick={() => { vibrate("tick"); dismiss(tip.id); }}>
          <Icon name="close" className="size-4" />
        </button>
      </div>
    </div>
  );
}
