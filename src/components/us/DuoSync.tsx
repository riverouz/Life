"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { DIRTY_EVENT } from "@/lib/actions";
import { show } from "@/lib/duo/overlay";
import { shareNow } from "@/lib/duo/share";
import { rpc } from "@/lib/duo/client";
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
