"use client";
import { useEffect, useState } from "react";
import { isLate, nightView, wokeUp, type NightView } from "@/lib/duo/night";
import { say, type Word } from "@/lib/duo/copy";
import { DuoError } from "@/lib/duo/client";
import { meOf, themOf } from "@/lib/duo/store";
import type { Role } from "@/lib/duo/types";
import { useDuo } from "@/lib/duo/useDuo";
import { usePrefs, useSettings, useToday } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";

/** Everything a shared screen needs: the two of them, today, and words that agree with both. */
export function useUs() {
  const s = useDuo();
  const prefs = usePrefs();
  const settings = useSettings();
  const { lang, dir } = useI18n();
  const today = useToday() ?? "2026-01-01";
  const me = meOf(s);
  const them = themOf(s);
  const myRole: Role = me?.role ?? prefs.role;
  const theirRole: Role = them?.role ?? (myRole === "groom" ? "bride" : "groom");
  const name = them?.name ?? "";
  return {
    s, me, them, myRole, theirRole, name, lang, dir, today,
    wedding: s.couple?.wedding_on ?? settings?.weddingDate ?? null,
    /** Speaks to the reader. */
    w: (k: Word, v?: Record<string, string | number>) => say(lang, k, { name, ...v }, myRole === "bride"),
    /** Speaks about the partner. */
    wt: (k: Word, v?: Record<string, string | number>) => say(lang, k, { name, ...v }, theirRole === "bride"),
    /** Runs something that needs the server and says plainly when it didn't work. */
    async tryIt(job: () => Promise<unknown>): Promise<boolean> {
      try {
        await job();
        return true;
      } catch (e) {
        const code = e instanceof DuoError ? e.code : "other";
        const key: Word = code === "offline" ? "err.offline" : code === "wrong" || code === "wrong_code" ? "err.wrong" : code === "busy" ? "err.busy" : code === "duel_running" ? "err.duel_running" : "err.other";
        toast("", say(lang, key, {}, myRole === "bride"), 3500);
        return false;
      }
    },
  };
}
export type Us = ReturnType<typeof useUs>;

/** Tonight, for the two of them: who is in bed, and which notes wait. Null until the page is on the phone. */
export function useNight({ s, me }: Pick<Us, "s" | "me">): (NightView & { late: boolean; now: Date }) | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  // What was just written is newer than the clock this last looked at.
  return now && { ...nightView(s.nights, me?.seat, now), late: isLate(now, wokeUp(now)), now };
}

/** The hour now, ticking, and null until the page is on the phone. */
export function useHour(): number | null {
  const [h, setH] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setH(new Date().getHours());
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  return h;
}
