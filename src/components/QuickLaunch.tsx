"use client";

import { useEffect } from "react";
import { addWater, getSettings, toggleHabit } from "@/lib/actions";
import { closeAll } from "@/lib/back";
import { DEFAULT_TZ, todayIn } from "@/lib/dates";
import { db, logKey } from "@/lib/db";
import { vibrate } from "@/lib/haptics";
import { TASK_KIND } from "@/lib/brainDump";
import { show } from "@/lib/duo/overlay";
import { putEntry } from "@/lib/entries";
import { closeLog, logFromLink, openLog } from "@/lib/log";
import { cleanQuick, mergeQuick, takeSwQueue, type QuickLog } from "@/lib/quick";
import { listen } from "@/lib/shell";
import type { Key } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";

export function summarizeQuickDrain(
  counts: { water: number; habits: number; replies: number },
  t: (k: Key, vars?: Record<string, string | number>) => string,
): { icon: string; text: string } | null {
  const { water, habits, replies } = counts;
  if (water <= 0 && habits <= 0 && replies <= 0) return null;
  const parts: string[] = [];
  if (water > 0) parts.push(t(water === 1 ? "quick.added1" : "quick.addedN", { n: water }));
  if (habits > 0) parts.push(t("quick.done", { n: habits }));
  if (replies > 0) parts.push(water > 0 || habits > 0 ? "💬 ✓" : "✓");
  const icon = water > 0 ? "💧" : habits > 0 ? "✓" : "💬";
  return { icon, text: parts.join(" · ") };
}

// Ways into Life from outside: long-press shortcuts and the quick-log widget (Android),
// buttons on a reminder, and links like /?open=checkin. Taps that log without opening
// the app (a glass of water, "Done" on a reminder) wait in a queue and land here.

type Plugin = {
  takeLaunch(): Promise<{ q?: string }>;
  takeQueued?: () => Promise<{ logs?: string }>;
  addListener(ev: "quick", fn: () => void): Promise<{ remove(): void }>;
};

function plugin(): Plugin | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, unknown> };
  }).Capacitor;
  if (!cap?.isNativePlatform?.() || !cap.isPluginAvailable?.("LifeWidget")) return null;
  const p = cap.Plugins?.LifeWidget as Partial<Plugin> | undefined;
  return p?.takeLaunch && p.addListener ? (p as Plugin) : null;
}

/** Applies queued quick logs. A habit is only ever marked done here, never undone. Returns counts applied. */
export async function applyQuick(logs: readonly QuickLog[]): Promise<{ water: number; habits: number; replies: number }> {
  let water = 0;
  let habits = 0;
  let replies = 0;
  for (const l of mergeQuick(logs)) {
    if (l.kind === "water") {
      await addWater(l.day, l.n);
      water += l.n;
    } else if (l.kind === "reply") {
      try {
        const { post } = await import("@/lib/duo/store");
        await post({ kind: "text", body: l.text, id: l.id });
        replies += 1;
      } catch {}
    } else if (await tickOnce(l.habitId)) habits += 1;
    else if (!(await db.habitLogs.get(logKey(l.habitId, l.day)))?.done && (await db.habits.get(l.habitId))) {
      await toggleHabit(l.habitId, l.day);
      habits += 1;
    }
  }
  return { water, habits, replies };
}

/** "Done" on the reminder of something to do once. Says whether that is what it was. */
async function tickOnce(id: string): Promise<boolean> {
  const e = await db.entries.get(id);
  if (!e || e.deleted || e.kind !== TASK_KIND || e.data.done === true) return false;
  await putEntry({ id, kind: TASK_KIND, day: e.day, data: { ...e.data, done: true } });
  return true;
}

export function QuickLaunch() {
  const { t } = useI18n();
  useEffect(() => {
    const p = plugin();
    let gone = false;

    const drain = async () => {
      const fromApp = p?.takeQueued ? await p.takeQueued().then((r) => cleanQuick(JSON.parse(r.logs || "[]"))).catch(() => []) : [];
      const fromSw = await takeSwQueue();
      // Taking them empties the queue, so what was taken is always applied, even when this effect has ended
      // meanwhile: it does that once at every start, when the language is known. Dropped here, the tap was lost.
      if (!fromApp.length && !fromSw.length) return;
      const counts = await applyQuick([...fromApp, ...fromSw]);
      const msg = summarizeQuickDrain(counts, t);
      if (msg) {
        vibrate("done");
        toast(msg.icon, msg.text);
      }
    };

    const open = (q: string | null | undefined) => {
      if (!q) return;
      if (q === "breathe") {
        closeAll();
        closeLog();
        show({ k: "calm" });
        return;
      }
      if (q === "checkin") {
        closeAll();
        closeLog();
        show({ k: "evening" });
        return;
      }
      const to = logFromLink(q);
      if (!to) return;
      closeAll();
      openLog(to.at);
    };

    const take = async () => {
      if (!p) return;
      const { q } = await p.takeLaunch().catch(() => ({ q: undefined }));
      if (!q) return; // also when this effect has ended: it was taken, so it is nowhere else any more
      if (q === "water") {
        const s = await getSettings();
        await addWater(todayIn(s.timezone || DEFAULT_TZ), 1);
        vibrate("done");
        toast("💧", t("quick.water"));
        closeAll();
        openLog("water");
      } else open(q);
    };

    // A link such as /?open=checkin (from a reminder in a browser).
    try {
      const url = new URL(window.location.href);
      const q = url.searchParams.get("open");
      if (q) {
        url.searchParams.delete("open");
        window.history.replaceState(window.history.state, "", url.pathname + (url.search || "") + url.hash);
        open(q);
      }
    } catch {}

    void drain();
    void take();
    const onShow = () => {
      if (document.visibilityState === "visible") void drain();
    };
    document.addEventListener("visibilitychange", onShow);
    const onSw = (e: MessageEvent) => {
      if ((e.data as { type?: string } | null)?.type === "life-quick") void drain();
    };
    navigator.serviceWorker?.addEventListener("message", onSw);
    let sub: { remove(): void } | undefined;
    if (p) {
      void listen(p, "quick", () => {
        void take();
        void drain();
      })
        .then((s) => {
          if (gone) s.remove();
          else sub = s;
        });
    }
    return () => {
      gone = true;
      sub?.remove();
      document.removeEventListener("visibilitychange", onShow);
      navigator.serviceWorker?.removeEventListener("message", onSw);
    };
  }, [t]);
  return null;
}
