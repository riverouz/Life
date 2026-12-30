"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { nowMinIn } from "@/lib/care";
import { DEFAULT_TZ } from "@/lib/dates";
import { holdHug, hugging, letGo, onClap, putHandUp, useMeet } from "@/lib/duo/meet";
import { markOpen, sawOpen } from "@/lib/duo/lifted";
import { openGame, show } from "@/lib/duo/overlay";
import { mealNow } from "@/lib/duo/rules";
import { waitingFor } from "@/lib/duo/waiting";
import type { MealSlot } from "@/lib/duo/types";
import { rpc } from "@/lib/duo/client";
import { useSettings } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useRouter } from "next/navigation";
import { Icon } from "../Icon";
import { vibrate } from "../ui";
import { GameArt } from "./games/art";
import { CakeArt, CrumbArt, LidArt } from "./cake/art";
import { myMoves } from "./news";
import { Meet } from "./pea/meet";
import type { Duet } from "./pea/shows";
import type { Us } from "./useUs";

/** Keeps the pair on Home in step with the two phones: who is here, whose hand is up, and a hug that lasts. */
export function useMeetShow(us: Us): (d: Duet) => void {
  const { s, myRole } = us;
  const meet = useMeet();
  const here = s.here.on;
  const last = useRef<Meet | null>(null);
  const born = useRef(0);
  useEffect(() => onClap((n) => { vibrate("done"); last.current?.clap(n); }), []);
  return useCallback((d: Duet) => {
    if (!(d instanceof Meet)) return;
    const t = Date.now();
    if (last.current !== d) { last.current = d; born.current = t; }
    d.me = myRole;
    // Already here when the screen came up: straight into each other's arms.
    d.setHere(here, t - born.current < 1500);
    d.setHands(meet.mine > t, meet.theirs > t);
    d.setHug(hugging(meet, t));
  }, [here, meet, myRole]);
}

export const HAND = <svg viewBox="0 0 48 48" aria-hidden><path d="M15 27V13a3.500 3.500 0 0 1 7 0v-3a3.500 3.500 0 0 1 7 0v3a3.500 3.500 0 0 1 7 0v15c0 9-5 15-12.500 15-6 0-9-2.500-12-7.500L6 27.500a3.400 3.400 0 0 1 5.700-3.600Z" fill="currentColor" /><path d="M22 13v11M29 13v11" stroke="var(--mt-line)" strokeWidth={2.600} strokeLinecap="round" /></svg>;
export const HEART = <svg viewBox="0 0 48 48" aria-hidden><path d="M24 41C10 31 5 24 5 16.500A10.200 10.200 0 0 1 24 12a10.200 10.200 0 0 1 19 4.500C43 24 38 31 24 41Z" fill="#ff5d4d" /></svg>;

/** While both have Life open: a hug on their side, to hold, and a hand on mine, to put up. */
export function HereButtons({ us, hugOnly }: { us: Us; /** In the chat there is room for one. */ hugOnly?: boolean }) {
  const { s, w, wt, myRole, theirRole } = us;
  const meet = useMeet();
  const [t, setT] = useState(0);
  const keyHugTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Reads the clock when something changed, not while drawing.
  useEffect(() => { const id = setTimeout(() => setT(Date.now()), 0); return () => clearTimeout(id); }, [meet]);
  const hug = t > 0 && hugging(meet, t);
  useEffect(() => {
    if (!hug) return;
    // The same beat in both hands.
    vibrate("confirm");
    const id = setInterval(() => vibrate("confirm"), 800);
    return () => clearInterval(id);
  }, [hug]);
  useEffect(() => () => {
    if (keyHugTimer.current) {
      clearTimeout(keyHugTimer.current);
      keyHugTimer.current = undefined;
    }
    letGo();
  }, []);
  if (!s.here.on) return null;
  const theirs = meet.theirs > t, mine = meet.mine > t, streak = meet.n > 1 && t - meet.last < 2500;
  return (
    <>
      <div className="mt-two" data-one={hugOnly || undefined}>
        <button
          data-paper className="u-live" data-on={hug || undefined} aria-label={w("meet.hug")}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); holdHug(); }} onPointerUp={letGo} onPointerCancel={letGo} onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
              e.preventDefault();
              clearTimeout(keyHugTimer.current);
              holdHug();
              keyHugTimer.current = setTimeout(() => {
                keyHugTimer.current = undefined;
                letGo();
              }, 900);
            }
          }}
        >{HEART}</button>
        {!hugOnly && <button data-paper className="u-live" data-role={theirs ? theirRole : myRole} data-up={mine || undefined} data-call={theirs || undefined} aria-label={theirs ? wt("meet.up") : w("meet.hand")} onClick={() => { vibrate("tap"); putHandUp(); }}>{HAND}</button>}
      </div>
      {streak && !hugOnly && <b key={meet.n} className="mt-n u-big u-num u-live" dir="ltr">×{meet.n}</b>}
    </>
  );
}

/** What has waited for me for a while, held up by the two of them. A picture, no words. */
export function WaitsBubble({ us }: { us: Us }) {
  const { s, w, wt, today, theirRole, dir } = us;
  const tz = useSettings()?.timezone ?? DEFAULT_TZ;
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  if (now === null || s.phase !== "paired") return null;
  const list = waitingFor(s, myMoves(us), now, { seen: sawOpen, on: mealNow(today, Math.floor(nowMinIn(tz) / 60)) });
  const x = list[0];
  if (!x) return null;
  const go = () => {
    if (x.k === "game") { openGame(x.g.kind); return router.push("/play"); }
    if (x.k === "cake") return show({ k: "cake", job: x.cake.job_id });
    if (x.k === "eaten") markOpen(`eaten-${x.r.id}`);
    show({ k: "plate", day: x.r.day, slot: x.r.slot as MealSlot });
  };
  const label = x.k === "game" ? `${w(`game.${x.g.kind}`)}: ${w(x.g.over_at ? "lines.read" : "play.yours")}` : x.k === "cake" ? w("cake.theirs") : x.k === "eaten" ? w("plate.eaten") : wt("plate.theirs");
  return (
    <button data-paper className="u-say u-pop mt-waits" onClick={go} aria-label={label} style={{ insetInlineStart: "7%", bottom: "63.5%", ["--tail" as string]: dir === "rtl" ? "calc(100% - 48px)" : "30px" }}>
      {x.k === "game" ? <GameArt kind={x.g.kind} size={44} /> : x.k === "cake" ? <CakeArt size={48} /> : x.k === "eaten" ? <CrumbArt size={60} /> : <LidArt role={theirRole} size={60} />}
      {list.length > 1 && <b className="u-more u-num">{list.length}</b>}
    </button>
  );
}

/** Their turn, and it has been a while: one tap and their phone says so. */
export function PokeButton({ us, id }: { us: Us; id: string }) {
  const { w, wt, tryIt } = us;
  const [done, setDone] = useState(false);
  useEffect(() => { setDone(false); }, [id]);
  return (
    <button data-paper className="u-round mt-poke" aria-label={w("poke")} disabled={done} onClick={() => void tryIt(async () => {
      const ok = await rpc<boolean>("poke", { p_game: id });
      vibrate(ok ? "confirm" : "tick");
      if (ok) setDone(true);
      toast("", ok ? wt("poke.done") : w("poke.wait"));
    })}><Icon name="bell" className="size-6" /></button>
  );
}
