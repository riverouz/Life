"use client";

import { useEffect } from "react";
import { DIRTY_EVENT, ensureSeed } from "@/lib/actions";
import { db } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { resetCursors, syncOnce } from "@/lib/sync";
import { setSyncRunner, setSyncState } from "@/lib/syncStatus";
import { applyTheme } from "@/lib/theme";

/** App-wide side effects: seed local data, service worker, theme, sync loop. */
export function Boot() {
  useEffect(() => {
    ensureSeed();
    // Ask the browser not to evict our IndexedDB under storage pressure: until sync is on,
    // the phone holds the only copy.
    void navigator.storage?.persist?.().catch(() => {});

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }

    const media = matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => applyTheme();
    media.addEventListener("change", onScheme);

    const sb = getSupabase();
    setSyncState({ configured: !!sb });
    if (!sb) return () => media.removeEventListener("change", onScheme);

    let running = false;
    let again = false;
    const run = async () => {
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        const { data } = await sb.auth.getSession();
        const session = data.session;
        setSyncState({ email: session?.user.email ?? null });
        if (!session) return;
        if (!navigator.onLine) return setSyncState({ phase: "offline" });
        setSyncState({ phase: "syncing" });
        await syncOnce(sb);
        setSyncState({ phase: "idle", lastSyncedAt: new Date().toISOString(), error: null });
      } catch (e) {
        setSyncState({ phase: navigator.onLine ? "error" : "offline", error: e instanceof Error ? e.message : String(e) });
      } finally {
        running = false;
        if (again) {
          again = false;
          void run();
        }
      }
    };
    setSyncRunner(run);

    let debounce: ReturnType<typeof setTimeout> | undefined;
    const onDirty = () => {
      clearTimeout(debounce);
      debounce = setTimeout(run, 1500);
    };
    const onVisible = () => document.visibilityState === "visible" && run();
    window.addEventListener(DIRTY_EVENT, onDirty);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", onVisible);
    const interval = setInterval(run, 60_000);

    const { data: auth } = sb.auth.onAuthStateChange((event, session) => {
      // Supabase advises against awaiting its own calls inside this callback.
      setTimeout(async () => {
        if (event === "SIGNED_IN" && session) {
          const last = await db.meta.get("userId");
          if (last?.value !== session.user.id) {
            await resetCursors(); // new account on this device: pull everything
            await db.meta.put({ key: "userId", value: session.user.id });
          }
          void run();
        }
        if (event === "SIGNED_OUT") setSyncState({ email: null, phase: "idle" });
      }, 0);
    });

    void run();

    return () => {
      media.removeEventListener("change", onScheme);
      setSyncRunner(null);
      clearTimeout(debounce);
      clearInterval(interval);
      window.removeEventListener(DIRTY_EVENT, onDirty);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", onVisible);
      auth.subscription.unsubscribe();
    };
  }, []);

  return null;
}
