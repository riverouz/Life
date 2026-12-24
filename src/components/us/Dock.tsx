"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { openLog } from "@/lib/log";
import { vibrate } from "@/lib/haptics";
import { Icon, type IconName } from "../Icon";
import { Bean } from "./Bean";
import { useUs } from "./useUs";
import { myMoves, unread } from "./news";

/** Home, chat, the log, play, me. The dot means something from them is waiting there. */
export function Dock() {
  const path = usePathname();
  const us = useUs();
  const { w, s } = us;
  const paired = s.phase === "paired";
  const waiting = unread(us);
  const tab = (href: string, icon: IconName, label: string, dot = false, n = 0) => (
    <Link href={href} aria-label={n && path !== href ? `${label}, ${n}` : label} aria-current={path === href ? "page" : undefined}>
      <Icon name={icon} className="size-7" />
      {href === "/" && path !== href && paired && s.here.on && <span className="mt-here"><Bean role={us.theirRole} face="happy" size={26} bust /></span>}
      {dot && path !== href && <span className={`u-dot ${n ? "u-dot-n u-num" : ""}`}>{n > 9 ? "9+" : n || null}</span>}
    </Link>
  );
  return (
    <nav className="u u-dock" aria-label={w("tab.home")}>
      <div>
        {tab("/", "home", w("tab.home"))}
        {tab("/chat", "chat", w("tab.chat"), paired && waiting > 0, waiting)}
        <button className="u-shot" aria-label={w("log")} onClick={() => { vibrate("tap"); openLog(); }}><Icon name="plus" className="size-9" /></button>
        {tab("/play", "dice", w("tab.play"), paired && myMoves(us).length > 0)}
        {tab("/me", "user", w("tab.me"))}
      </div>
    </nav>
  );
}
