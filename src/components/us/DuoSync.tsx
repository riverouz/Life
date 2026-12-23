"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { DIRTY_EVENT, updateSettings } from "@/lib/actions";
import { show } from "@/lib/duo/overlay";
import { shareNow } from "@/lib/duo/share";
import { rpc } from "@/lib/duo/client";
import { refresh } from "@/lib/duo/store";
import { useSettings } from "@/lib/hooks";
import { useUs } from "./useUs";

/** Runs behind every page: sends what's shared, keeps the wording right, and follows a tapped notification. */
export function DuoSync() {
  const us = useUs();
  const { s, me, lang } = us;
  const paired = s.phase === "paired";
  const router = useRouter();
  const shared = Object.keys(me?.share ?? {}).join();
  const duel = s.duels.find((d) => !d.closed_at && d.accepted_at)?.id;

  useEffect(() => {
    if (!paired) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(id);
      id = setTimeout(() => void shareNow().catch(() => {}), 2500);
    };
    soon();
    window.addEventListener(DIRTY_EVENT, soon);
    document.addEventListener("visibilitychange", soon);
    const every = setInterval(soon, 5 * 60_000);
    return () => {
      clearTimeout(id);
      clearInterval(every);
      window.removeEventListener(DIRTY_EVENT, soon);
      document.removeEventListener("visibilitychange", soon);
    };
  }, [paired, shared, duel]);

  // One wedding date for both. Whoever changed it last wins, and a new pair starts from the first phone's.
  const local = useSettings()?.weddingDate;
  const together = s.couple?.wedding_on;
  useEffect(() => {
    if (!paired || !local) return;
    const KEY = "life-duo-wedding";
    const last = localStorage.getItem(KEY);
    if (together && local !== together && (last === null || last === local)) {
      localStorage.setItem(KEY, together);
      void updateSettings({ weddingDate: together });
    } else if (local !== together && (last !== null || !together)) {
      localStorage.setItem(KEY, local);
      void rpc("me_set", { p: { wedding_on: local } }).then(() => refresh(["couple"], 0)).catch(() => localStorage.setItem(KEY, last ?? ""));
    } else if (last !== local) localStorage.setItem(KEY, local);
  }, [paired, local, together]);

  // Pushes arrive in the language this phone reads.
  useEffect(() => {
    if (me && me.lang !== lang) void rpc("me_set", { p: { lang } }).catch(() => {});
  }, [me, lang]);

  // /?go=chat, reveal, us or game, from a push or the widget.
  useEffect(() => {
    if (!paired) return;
    const url = new URL(window.location.href);
    const go = url.searchParams.get("go");
    if (!go) return;
    const g = url.searchParams.get("g");
    const r = s.reveals.find((x) => x.id === url.searchParams.get("r"));
    window.history.replaceState(window.history.state, "", url.pathname);
    if (go === "chat") router.push("/chat");
    else if (go === "game") router.push(g ? `/play?g=${encodeURIComponent(g)}` : "/play");
    else if (go === "camera") setTimeout(() => show({ k: "camera" }), 0);
    else if (r?.kind === "meal") show({ k: "plate", day: r.day, slot: r.slot as "lunch" });
    else if (r) show({ k: "question", day: r.day });
  }, [paired, router, s.reveals]);
  return null;
}
