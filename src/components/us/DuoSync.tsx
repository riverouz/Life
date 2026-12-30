"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DIRTY_EVENT, updateSettings } from "@/lib/actions";
import { closeAll, layerCount, shellBack } from "@/lib/back";
import { inFront, nightOf, notesToOpen, wokeUp } from "@/lib/duo/night";
import { nudgeHours } from "@/lib/duo/waiting";
import { openGame, peekOver, show } from "@/lib/duo/overlay";
import { bringJobs } from "@/lib/duo/jobs";
import { mineFor, stepsOf } from "@/lib/duo/day";
import { newThing } from "@/lib/duo/things";
import { tellBlooms, tellDishes } from "@/lib/duo/bloom";
import { keepShared } from "@/lib/duo/habits";
import { shareNow } from "@/lib/duo/share";
import { rpc } from "@/lib/duo/client";
import { closeLog, openLog } from "@/lib/log";
import { getPrefs, updatePrefs } from "@/lib/entries";
import { onPlatesOpen, sendPlates } from "@/lib/plates";
import { peekDuo, photoData, refresh } from "@/lib/duo/store";
import { nativePush } from "@/lib/duo/usePush";
import { usePrefs, useSettings } from "@/lib/hooks";
import { setWorn } from "@/lib/duo/wear";
import { isKind, waitsOf } from "./games/view";
import { useUs } from "./useUs";

const safeLocalGet = (k: string): string | null => {
  try { return localStorage.getItem(k); } catch { return null; }
};
const safeLocalSet = (k: string, v: string): void => {
  try { localStorage.setItem(k, v); } catch {}
};

/** Runs behind every page: sends what's shared, keeps the wording right, and follows a tapped notification. */
export function DuoSync() {
  const us = useUs();
  const prefRole = usePrefs().role;
  const { s, me, lang, theirRole } = us;
  const paired = s.phase === "paired";
  const today = us.today;
  const router = useRouter();
  const shared = Object.keys(me?.share ?? {}).join();
  const duel = s.duels.find((d) => !d.closed_at && d.accepted_at)?.id;

  // What the two are wearing, for every place they are drawn in.
  const wears = JSON.stringify(Object.fromEntries(s.members.map((m) => [m.role, m.wear ?? {}])));
  useEffect(() => {
    if (s.phase !== "loading") setWorn(JSON.parse(wears) as Parameters<typeof setWorn>[0]);
  }, [wears, s.phase]);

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

  // Habits the two keep together: my ticks go over at once, and a phone that is new to one gets it.
  const { shared: pairs, halves } = s;
  useEffect(() => {
    if (!paired || !s.online || !pairs.length) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const soon = () => { clearTimeout(id); id = setTimeout(() => void keepShared(today).catch(() => {}), 350); };
    soon();
    window.addEventListener(DIRTY_EVENT, soon);
    return () => { clearTimeout(id); window.removeEventListener(DIRTY_EVENT, soon); };
  }, [paired, s.online, pairs, halves, today]);

  // Meal photos taken with no signal go under the lid as soon as there is one. When that fills the pair, both lids go up.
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
    const last = safeLocalGet(KEY);
    if (together && local !== together && (last === null || last === local)) {
      safeLocalSet(KEY, together);
      void updateSettings({ weddingDate: together });
    } else if (local !== together && (last !== null || !together)) {
      safeLocalSet(KEY, local);
      void rpc("me_set", { p: { wedding_on: local } }).then(() => refresh(["couple"], 0)).catch(() => safeLocalSet(KEY, last ?? ""));
    } else if (last !== local) safeLocalSet(KEY, local);
  }, [paired, local, together]);

  // The list each phone kept for itself becomes one, the first time the two are together here.
  useEffect(() => {
    if (paired) void bringJobs().catch(() => {});
  }, [paired, together]);

  // The plan of the wedding day: what each phone had for itself goes in once, and from then on the phone's own
  // reminders and cards read my part of the shared one.
  const settings = useSettings(), prefs = usePrefs();
  const steps = s.things.filter((t) => t.list === "day"), plan = me ? JSON.stringify(mineFor(stepsOf(steps), me.seat)) : "", own = JSON.stringify(prefs.timeline);
  useEffect(() => {
    if (!paired || !settings || !me || !s.couple) return;
    const id = setTimeout(() => {
      const KEY = "life-duo-day", old = JSON.parse(own) as { id: string; time: string; label: string }[];
      if (safeLocalGet(KEY) !== s.couple!.id) {
        // Only with a signal: by then this phone knows what the other one has put in already.
        if (!s.online) return;
        safeLocalSet(KEY, s.couple!.id);
        const have = new Set(peekDuo().things.filter((t) => t.list === "day").flatMap((t) => [t.id, t.title.trim().toLowerCase()]));
        for (const x of old) {
          const key = /^[A-Za-z0-9-]{1,58}$/.test(x.id) ? (x.id.startsWith("t-") ? x.id : `t-${x.id}`) : undefined;
          if ((key && have.has(key)) || have.has(x.label.trim().toLowerCase())) continue;
          void newThing("day", x.label, { clock: x.time, who: String(me.seat) as "0" | "1" }, key);
        }
        return;
      }
      if (plan === own) return;
      // Nothing shared (yet): only what came from there goes, never what this phone wrote for itself.
      const next = JSON.parse(plan) as typeof old, left = next.length ? next : old.filter((x) => !x.id.startsWith("t-"));
      if (JSON.stringify(left) !== own) void updatePrefs({ timeline: left });
    }, 1200);
    return () => clearTimeout(id);
  }, [paired, s.online, s.couple, settings, me, plan, own]);

  // The pair knows who is the bride and who is the groom. A phone that was restored, or paired again with a code
  // for the same person, may still say otherwise, and would then speak and look wrong everywhere outside these screens.
  const myRole = me?.role;
  useEffect(() => {
    if (!myRole) return;
    void getPrefs().then((p) => (p.role === myRole ? undefined : updatePrefs({ role: myRole })));
  }, [myRole, prefRole]);

  // Pushes arrive in the language this phone reads.
  useEffect(() => {
    if (me && me.lang !== lang) void rpc("me_set", { p: { lang } }).catch(() => {});
  }, [me, lang]);

  // Up in the morning, and what they left last night opens in front of me. Read while Life is in front of someone only.
  const { nights } = s;
  const front = useRef<{ up?: string; busy?: boolean }>({});
  useEffect(() => {
    if (!paired || !s.online || me === undefined) return;
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      inFront();
      const now = new Date();
      if (!wokeUp(now) || front.current.busy) return;
      const mine = nights.find((n) => n.seat === me.seat && n.night === nightOf(now));
      const notes = notesToOpen(nights, me.seat, now);
      if (!notes.length && (!mine || mine.up_at || front.current.up === mine.night)) return;
      front.current.busy = true;
      try {
        if (mine && !mine.up_at) { front.current.up = mine.night; await rpc("night_up", { p_night: mine.night }); }
        let post: string | null = null;
        for (const n of notes) post = await rpc<string | null>("night_open", { p_night: n.night });
        refresh(["nights", "posts"], 0);
        if (post && peekOver() === null && layerCount() === 0) show({ k: "morning", post });
      } catch { /* the next look tries again */ } finally { front.current.busy = false; }
    };
    void look();
    const id = setInterval(() => void look(), 60_000);
    const seen = () => void look();
    document.addEventListener("visibilitychange", seen);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", seen); };
  }, [paired, s.online, nights, me]);

  // Whose turn it is in each game, so the server can say a gentle word when nobody has looked for hours.
  const told = useRef(new Set<string>());
  useEffect(() => {
    if (!paired || !s.online) return;
    const id = setTimeout(() => {
      for (const g of s.games) {
        const seats = g.waits_n === g.moves ? null : waitsOf(s, g), key = `${g.id}-${g.moves}`;
        if (!seats || told.current.has(key)) continue;
        told.current.add(key);
        void rpc("waits", { p_game: g.id, p_n: g.moves, p_seats: seats }).catch(() => {});
      }
    }, 2000);
    return () => clearTimeout(id);
  }, [paired, s]);

  // When this phone may be nudged. Only sent when it changed.
  const nudged = !!settings?.remindersEnabled && prefs.notify.waiting && !prefs.quiet;
  const [from, to] = nudgeHours(prefs.wake, prefs.bedtime);
  useEffect(() => {
    if (!paired || !s.online || !settings) return;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, KEY = "life-duo-nudge", now = [s.couple?.id, nudged, zone, from, to].join();
    if (safeLocalGet(KEY) === now) return;
    const id = setTimeout(() => void rpc("nudge_set", { p_on: nudged, p_zone: zone, p_from: from, p_to: to }).then(() => safeLocalSet(KEY, now)).catch(() => {}), 1500);
    return () => clearTimeout(id);
  }, [paired, s.online, settings, s.couple?.id, nudged, from, to]);

  // /?go=chat, reveal, us, camera or game: from a notification in a browser, or handed over by the Android app.
  const [go, setGo] = useState<string | null>(null);
  useEffect(() => {
    const take = (search: string) => new URLSearchParams(search).get("go") && setGo(search);
    const url = new URL(window.location.href);
    let initTimer: ReturnType<typeof setTimeout> | undefined;
    if (url.searchParams.get("go")) {
      window.history.replaceState(window.history.state, "", url.pathname);
      initTimer = setTimeout(() => take(url.search), 0);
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
      clearTimeout(initTimer);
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
    let landTimer: ReturnType<typeof setTimeout> | undefined;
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
        else if (to === "night") show({ k: "night" });
        else if (to === "vote") show({ k: "vote", id: id ?? undefined });
        else if (to === "wear") show({ k: "wear" });
        else if (to === "habit") show({ k: "habits" });
        else if (to === "day") show({ k: "theday" });
        else if (to === "cake" && id) show({ k: "cake", job: id });
        else if (r) show(r.kind === "meal" ? { k: "plate", day: r.day, slot: r.slot as "lunch" } : { k: "question", day: r.day });
        else if (to === "duel" || to === "goal" || to === "jobs") show({ k: to });
        else router.push("/");
      };
      // A browser takes the closed screens off its history first.
      if (shellBack()) land();
      else landTimer = setTimeout(land, layerCount() ? 350 : 0);
    }, 0);
    return () => {
      clearTimeout(next);
      clearTimeout(landTimer);
    };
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
