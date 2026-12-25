"use client";

import { useEffect } from "react";
import { updatePrefs } from "@/lib/entries";
import { usePrefs, usePrefsRead } from "@/lib/hooks";
import { setFem } from "@/lib/i18n";

/**
 * Keeps the phone's role (groom or bride) in step with the Arabic wording, and takes the
 * invite link his fiancée opens (/?role=bride) on her own phone.
 */
export function RoleSync() {
  const prefs = usePrefs(), read = usePrefsRead();
  useEffect(() => {
    // Not from the defaults: her phone would open in his colours and his words for a moment, every time.
    if (!read) return;
    setFem(prefs.role === "bride");
    // The bride gets her own colours. Kept in localStorage too, so the first paint already wears them.
    document.documentElement.dataset.role = prefs.role;
    try {
      localStorage.setItem("life-role", prefs.role);
    } catch {}
  }, [read, prefs.role]);
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const role = url.searchParams.get("role");
      if (role !== "bride" && role !== "groom") return;
      url.searchParams.delete("role");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      setFem(role === "bride");
      void updatePrefs({ role });
    } catch {}
  }, []);
  return null;
}
