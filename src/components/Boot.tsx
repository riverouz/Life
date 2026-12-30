"use client";

import { startUpdates } from "@/lib/updates";
import { useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { claimDevice, clearLocalBook, DIRTY_EVENT, ensureSeed, getSettings } from "@/lib/actions";
import { addDays, DEFAULT_TZ, staleKeys, todayIn } from "@/lib/dates";
import { initHealth, isNativeApp, syncHealth } from "@/lib/healthBridge";
import { loadSupabase, supabaseConfigured } from "@/lib/supabase";
import { seedDemo, wantsDemo } from "@/lib/demo";
import { syncOnce } from "@/lib/sync";
import { leftOnPurpose, setSyncRunner, setSyncState } from "@/lib/syncStatus";
import { applyTheme } from "@/lib/theme";
import { setChimeQuiet } from "@/lib/chime";
import { setHapticsQuiet } from "@/lib/haptics";
import { usePrefs, warmDay } from "@/lib/hooks";
import { TASK_KIND } from "@/lib/brainDump";

/** App-wide side effects: seed local data, service worker, theme, sync loop. */
export function Boot() {
  // Quiet mode silences every buzz in the app.
  const quiet = usePrefs().quiet;
  useEffect(() => {
    setHapticsQuiet(quiet);
    setChimeQuiet(quiet);
  }, [quiet]);

  // Android app only: read the watch (via Health Connect) on open and whenever Life comes back.
  useEffect(() => {
    if (!isNativeApp()) return;
    let tz = DEFAULT_TZ;
    void getSettings().then((s) => {
      tz = s.timezone || DEFAULT_TZ;
      return initHealth(tz);
    });
    const onVisible = () => document.visibilityState === "visible" && void syncHealth(tz);
    document.addEventListener("visibilitychange", onVisible);
    // Left open on Today while Samsung Health catches up: keep looking every few minutes.
    const every = window.setInterval(onVisible, 5 * 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(every);
    };
  }, []);

  useEffect(() => {
    warmDay(TASK_KIND);
    // Testing aid: ?bigtext=1 previews the app at 130% text in this tab, like a phone set to large text.
    try {
      if (new URLSearchParams(location.search).get("bigtext") === "1") sessionStorage.setItem("life-bigtext", "1");
      if (sessionStorage.getItem("life-bigtext") === "1") document.documentElement.style.fontSize = "130%";
    } catch {
      /* storage blocked: no preview */
    }
    if (wantsDemo(location.search)) {
      void seedDemo().then(() => history.replaceState(history.state, "", location.pathname));
    } else ensureSeed();
    // Ask the browser not to evict our IndexedDB under storage pressure: until sync is on,
    // the phone holds the only copy.
    void navigator.storage?.persist?.().catch(() => {});

    const stopUpdates = process.env.NODE_ENV === "production" ? startUpdates() : undefined;

    const media = matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => applyTheme();
    applyTheme(); // the browser bar follows the app's theme, even before any change
    media.addEventListener("change", onScheme);

    setSyncState({ configured: supabaseConfigured });
    // Sync waits for the first screen to settle, then loads its library.
    let stop: (() => void) | null = null;
    let cancelled = false;
    const start = window.setTimeout(() => {
      try { for (const k of staleKeys(Object.keys(localStorage), addDays(todayIn(), -40))) localStorage.removeItem(k); } catch {} // full or closed storage: nothing to tidy
      void loadSupabase().then((sb) => {
        if (!sb || cancelled) return;
        stop = startSync(sb);
      });
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(start);
      stop?.();
      stopUpdates?.();
      media.removeEventListener("change", onScheme);
    };
  }, []);

  return null;
}

/** How often the account is asked for news while Life stays open. What's entered here goes up by itself, seconds later. */
const SYNC_EVERY_MS = 5 * 60_000;

/** The sync loop: on open, on changes, when back online or visible, and every few minutes. Returns its teardown. */
function startSync(sb: SupabaseClient): () => void {
  let stopped = false;
  const authTimers = new Set<ReturnType<typeof setTimeout>>();
  // One queue so a sign-out wipe always finishes before the next upload.
  let chain: Promise<void> = Promise.resolve();
  const enqueue = (job: () => Promise<void>) => {
    const run = chain.then(job, job);
    chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  const run = () => {
    if (stopped) return Promise.resolve();
    return enqueue(async () => {
      if (stopped) return;
      const { data } = await sb.auth.getSession();
      const session = data.session;
      setSyncState({ email: session?.user.email ?? null, checked: true });
      if (!session || stopped) return;
      await claimDevice(session.user.id);
      if (stopped) return;
      if (!navigator.onLine) return setSyncState({ phase: "offline" });
      setSyncState({ phase: "syncing" });
      const { missing, refused } = await syncOnce(sb);
      if (stopped) return;
      setSyncState({ phase: "idle", lastSyncedAt: new Date().toISOString(), error: null, missing, refused });
    }).catch((e: unknown) => {
      if (stopped) return;
      setSyncState({ phase: navigator.onLine ? "error" : "offline", error: e instanceof Error ? e.message : String(e) });
    });
  };
  setSyncRunner(run);

  let debounce: ReturnType<typeof setTimeout> | undefined;
  const onDirty = () => {
    if (stopped) return;
    clearTimeout(debounce);
    debounce = setTimeout(run, 1500);
  };
  const onVisible = () => document.visibilityState === "visible" && run();
  window.addEventListener(DIRTY_EVENT, onDirty);
  window.addEventListener("online", run);
  document.addEventListener("visibilitychange", onVisible);
  const interval = setInterval(onVisible, SYNC_EVERY_MS);

  const { data: auth } = sb.auth.onAuthStateChange((event, session) => {
    // Supabase advises against awaiting its own calls inside this callback.
    const tid = setTimeout(() => {
      authTimers.delete(tid);
      if (stopped) return;
      if (event === "SIGNED_OUT") {
        const empty = leftOnPurpose();
        void enqueue(async () => {
          if (stopped) return;
          if (empty) await clearLocalBook();
          if (stopped) return;
          setSyncState({ email: null, phase: "idle" });
        });
        return;
      }
      if (event === "SIGNED_IN" && session) void run();
    }, 0);
    authTimers.add(tid);
  });

  void run();

  return () => {
    stopped = true;
    setSyncRunner(null);
    clearTimeout(debounce);
    clearInterval(interval);
    authTimers.forEach(clearTimeout);
    authTimers.clear();
    window.removeEventListener(DIRTY_EVENT, onDirty);
    window.removeEventListener("online", run);
    document.removeEventListener("visibilitychange", onVisible);
    auth.subscription.unsubscribe();
  };
}
