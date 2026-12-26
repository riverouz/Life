"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { openLog, useLog } from "@/lib/log";
import { vibrate } from "@/lib/haptics";
import { spotOf } from "@/lib/tabs";
import { Icon, type IconName } from "../Icon";
import { Bean } from "./Bean";
import { QuickRadial } from "./QuickRadial";
import { useUs } from "./useUs";
import { myMoves, unread } from "./news";

/** Home, chat, the log (hold for radial quick-log), play, my health. */
export function Dock() {
  const path = usePathname();
  const us = useUs();
  const { w, s } = us;
  const paired = s.phase === "paired";
  const waiting = unread(us);
  const logging = !!useLog();
  const [radial, setRadial] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  // The mark leaves for the new tab under the finger, not once its page is in.
  const [aim, setAim] = useState<{ to: string; from: string } | null>(null);
  if (aim && aim.from !== path) setAim(null);
  const at = spotOf(aim?.to ?? path);
  const tab = (href: string, icon: IconName, label: string, dot = false, n = 0) => (
    <Link href={href} aria-label={n && path !== href ? `${label}, ${n}` : label} aria-current={path === href ? "page" : undefined} data-at={at === spotOf(href) || undefined}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; vibrate("tick"); if (path !== href) return setAim({ to: href, from: path }); e.preventDefault(); window.scrollTo({ top: href === "/chat" ? document.documentElement.scrollHeight : 0, behavior: "smooth" }); }}>
      <Icon name={icon} className="size-7" />
      {href === "/" && path !== href && paired && s.here.on && <span className="mt-here"><Bean role={us.theirRole} face="happy" size={26} bust /></span>}
      {dot && path !== href && <span key={n} className={`u-dot ${n ? "u-dot-n u-num" : ""}`}>{n > 9 ? "9+" : n || null}</span>}
    </Link>
  );
  return (
    <>
    <nav className="u u-dock" aria-label={w("tab.home")}>
      <div>
        <span className="u-mark" aria-hidden style={{ ["--at" as string]: at > 2 ? at - 1 : at, ["--past" as string]: at > 2 ? 1 : 0 }}><i key={at} /></span>
        {tab("/", "home", w("tab.home"))}
        {tab("/chat", "chat", w("tab.chat"), paired && waiting > 0, waiting)}
        <button
          className="u-shot"
          data-open={logging || radial || undefined}
          aria-label={w("log")}
          onPointerDown={() => {
            held.current = false;
            clearTimeout(holdTimer.current);
            holdTimer.current = setTimeout(() => { held.current = true; vibrate("confirm"); setRadial(true); }, 320);
          }}
          onPointerUp={() => clearTimeout(holdTimer.current)}
          onPointerLeave={() => clearTimeout(holdTimer.current)}
          onPointerCancel={() => clearTimeout(holdTimer.current)}
          onContextMenu={(e) => e.preventDefault()}
          onClick={() => { if (held.current) { held.current = false; return; } vibrate("tap"); openLog(); }}
        ><Icon name="plus" className="size-9" /></button>
        {tab("/play", "dice", w("tab.play"), paired && myMoves(us).length > 0)}
        {tab("/me", "pulse", w("tab.health"))}
      </div>
    </nav>
    <QuickRadial open={radial} close={() => setRadial(false)} />
    </>
  );
}
