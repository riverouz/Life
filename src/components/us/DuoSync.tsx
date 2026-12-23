"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DIRTY_EVENT, updateSettings } from "@/lib/actions";
import { closeAll, layerCount, shellBack } from "@/lib/back";
import { openGame, show } from "@/lib/duo/overlay";
import { bringJobs } from "@/lib/duo/jobs";
import { tellBlooms, tellDishes } from "@/lib/duo/bloom";
import { shareNow } from "@/lib/duo/share";
import { rpc } from "@/lib/duo/client";
import { closeLog, openLog } from "@/lib/log";
import { onPlatesOpen, sendPlates } from "@/lib/plates";
import { photoData, refresh } from "@/lib/duo/store";
import { nativePush } from "@/lib/duo/usePush";
import { useSettings } from "@/lib/hooks";
import { isKind } from "./Play";
import { useUs } from "./useUs";

/** Runs behind every page: sends what's shared, keeps the wording right, and follows a tapped notification. */
export function DuoSync() {
  const us = useUs();
  const { s, me, lang, theirRole } = us;
  const paired = s.phase === "paired";
  const router = useRouter();
  const shared = Object.keys(me?.share ?? {}).join();
  const duel = s.duels.find((d) => !d.closed_at && d.accepted_at)?.id;

  useEffect(() => {
    if (!paired) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(id);
      id = setTimeout(() => {
        void shareNow().catch(() => {});
        void tellBlooms();
        void tellDishes().catch(() => {});
      }, 2500);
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

  // Meal photos taken with no signal go under the lid as soon as there is one. When that fills the pair, both lids go up.
  const today = us.today;
  useEffect(() => {
    if (!paired) return;
    onPlatesOpen((o) => {
      closeLog();
      show({ k: "plate", ...o });
    });
    const send = () => document.visibilityState === "visible" && void sendPlates(today);
    const id = setTimeout(send, 3000);
    window.addEventListener("online", send);
    document.addEventListener("visibilitychange", send);
    return () => {
      onPlatesOpen(null);
      clearTimeout(id);
      window.removeEventListener("online", send);
      document.removeEventListener("visibilitychange", send);
    };
  }, [paired, today]);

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

  // The list each phone kept for itself becomes one, the first time the two are together here.
  useEffect(() => {
    if (paired) void bringJobs().catch(() => {});
  }, [paired, together]);

  // Pushes arrive in the language this phone reads.
  useEffect(() => {
    if (me && me.lang !== lang) void rpc("me_set", { p: { lang } }).catch(() => {});
  }, [me, lang]);

  // /?go=chat, reveal, us, camera or game: from a notification in a browser, or handed over by the Android app.
  const [go, setGo] = useState<string | null>(null);
  useEffect(() => {
    const take = (search: string) => new URLSearchParams(search).get("go") && setGo(search);
    const url = new URL(window.location.href);
    if (url.searchParams.get("go")) {
      window.history.replaceState(window.history.state, "", url.pathname);
      setTimeout(() => take(url.search), 0);
    }
    let off: (() => void) | undefined;
    let gone = false;
    void nativePush().then(async (p) => {
      if (!p || gone) return;
      const read = () => void p.takeOpen().then((r) => r.go && take(r.go.slice(r.go.indexOf("?")))).catch(() => {});
      const sub = await p.addListener("open", read);
      if (gone) return sub.remove();
      off = () => sub.remove();
      read();
    });
    return () => {
      gone = true;
      off?.();
    };
  }, []);
  useEffect(() => {
    if (!paired || !go) return;
    const q = new URLSearchParams(go);
    const g = q.get("g");
    const id = q.get("r");
    const r = s.reveals.find((x) => x.id === id);
    // A sealed plate can be tapped before this phone has read about it: wait for it.
    if (q.get("go") === "reveal" && id && !r) return;
    const next = setTimeout(() => {
      setGo(null);
      // Whatever was open makes room first, so back from here leads home and not through old screens.
      closeAll();
      closeLog();
      show(null);
      openGame(null);
      const land = () => {
        const to = q.get("go");
        if (to === "chat") router.push("/chat");
        else if (to === "game") {
          if (isKind(g)) openGame(g);
          router.push("/play");
        } else if (to === "camera") openLog("food");
        else if (r) show(r.kind === "meal" ? { k: "plate", day: r.day, slot: r.slot as "lunch" } : { k: "question", day: r.day });
        else if (to === "duel" || to === "goal" || to === "jobs") show({ k: to });
        else router.push("/");
      };
      // A browser takes the closed screens off its history first.
      if (shellBack()) land();
      else setTimeout(land, layerCount() ? 350 : 0);
    }, 0);
    return () => clearTimeout(next);
  }, [paired, router, s.reveals, go]);

  // The Android widget: the partner's latest post, the days left, day or night.
  const last = s.posts.filter((p) => p.author !== s.me && !p.gone_at && ["text", "photo", "sticker"].includes(p.kind)).sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1);
  const wedding = together ?? local ?? undefined;
  const solo = s.phase === "none" || s.phase === "alone";
  useEffect(() => {
    if (!paired && !solo) return;
    const night = document.documentElement.dataset.theme === "dark";
    const face = last?.meta.face;
    void nativePush()
      .then(async (p) => {
        if (!p) return;
        const photo = last?.kind === "photo" && last.photo ? ((await photoData(last.photo)) ?? undefined) : undefined;
        await p.widget({ paired, role: theirRole, lang, night, wedding, ...(paired && last ? { kind: last.kind, text: last.body ?? "", face: typeof face === "string" ? face : undefined, at: last.created_at, photo } : {}) });
      })
      .catch(() => {});
    // One post is drawn once; its words don't change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paired, solo, last?.id, wedding, lang, theirRole]);
  return null;
}
