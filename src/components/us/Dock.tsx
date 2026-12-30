"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { openLog, useLog } from "@/lib/log";
import { vibrate } from "@/lib/haptics";
import { spotOf } from "@/lib/tabs";
import { Icon, type IconName } from "../Icon";
import { Bean } from "./Bean";
import { pickArcPetal, QuickRadial } from "./QuickRadial";
import { useUs } from "./useUs";
import { myMoves, unread } from "./news";

/** Home, chat, the log (hold & slide arc for radial quick-log), play, my health. */
export function Dock() {
  const path = usePathname();
  const us = useUs();
  const { w, s } = us;
  const paired = s.phase === "paired";
  const waiting = unread(us);
  const logging = !!useLog();
  const [radial, setRadial] = useState(false);
  const [arcIdx, setArcIdx] = useState<number | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const runner = useRef<((i: number) => void) | null>(null);
  useEffect(() => () => clearTimeout(holdTimer.current), []);
  // The mark leaves for the new tab under the finger, not once its page is in.
  const [aim, setAim] = useState<{ to: string; from: string } | null>(null);
  if (aim && aim.from !== path) setAim(null);
  const at = spotOf(aim?.to ?? path);
  const tab = (href: string, icon: IconName, label: string, dot = false, n = 0) => (
    <Link href={href} aria-label={n && path !== href ? `${label}, ${n}` : label} aria-current={path === href ? "page" : undefined} data-at={at === spotOf(href) || undefined}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; vibrate("tick"); if (path !== href) return setAim({ to: href, from: path }); e.preventDefault(); window.scrollTo({ top: href === "/chat" ? document.documentElement.scrollHeight : 0, behavior: "smooth" }); }}>
      <Icon name={icon} className="size-6" />
      <span className="st-dock-lbl">{label}</span>
      {href === "/" && path !== href && paired && s.here.on && <span className="mt-here"><Bean role={us.theirRole} face="happy" size={26} bust /></span>}
      {dot && path !== href && <span key={n} className={`u-dot ${n ? "u-dot-n u-num" : ""}`}>{n > 9 ? "9+" : n || null}</span>}
    </Link>
  );
  const endHold = () => {
    clearTimeout(holdTimer.current);
    if (held.current && arcIdx != null && runner.current) {
      runner.current(arcIdx);
      held.current = false;
      setArcIdx(null);
      origin.current = null;
      return;
    }
    setArcIdx(null);
    origin.current = null;
  };
  return (
    <>
    <nav className="u u-dock st-dock" aria-label={w("tab.home")}>
      <div>
        <span className="u-mark" aria-hidden style={{ ["--at" as string]: at > 2 ? at - 1 : at, ["--past" as string]: at > 2 ? 1 : 0 }}><i key={at} /></span>
        {tab("/", "home", w("tab.home"))}
        {tab("/chat", "chat", w("tab.chat"), paired && waiting > 0, waiting)}
        <button
          className="u-shot"
          data-open={logging || radial || undefined}
          aria-expanded={logging || radial}
          aria-label={w("log")}
          onPointerDown={(e) => {
            held.current = false;
            origin.current = { x: e.clientX, y: e.clientY };
            setArcIdx(null);
            clearTimeout(holdTimer.current);
            e.currentTarget.setPointerCapture(e.pointerId);
            holdTimer.current = setTimeout(() => { held.current = true; vibrate("confirm"); setRadial(true); }, 300);
          }}
          onPointerMove={(e) => {
            if (!held.current || !origin.current) return;
            const next = pickArcPetal(e.clientX - origin.current.x, e.clientY - origin.current.y);
            if (next !== arcIdx) {
              setArcIdx(next);
              if (next != null) vibrate("tick");
            }
          }}
          onPointerUp={endHold}
          onPointerCancel={endHold}
          onKeyDown={(e) => {
            if (e.shiftKey && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              vibrate("confirm");
              setRadial(true);
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
          onClick={() => { if (held.current) { held.current = false; return; } vibrate("tap"); openLog(); }}
        ><Icon name="plus" className="size-9" /></button>
        {tab("/play", "dice", w("tab.play"), paired && myMoves(us).length > 0)}
        {tab("/me", "pulse", w("tab.health"))}
      </div>
    </nav>
    <QuickRadial open={radial} close={() => { setRadial(false); setArcIdx(null); }} activeIndex={arcIdx} registerRunner={(fn) => { runner.current = fn; }} />
    </>
  );
}
