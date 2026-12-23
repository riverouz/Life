"use client";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { show } from "@/lib/duo/overlay";
import { Icon, type IconName } from "../Icon";
import { useUs } from "./useUs";
import { myMoves, unread } from "./news";

/** Home, chat, camera, play, me. The dot means something from them is waiting there. */
export function Dock() {
  const path = usePathname();
  const us = useUs();
  const { w, s } = us;
  const paired = s.phase === "paired";
  // The light under the icons starts moving with the finger, before the page is there.
  const [aim, setAim] = useState<{ from: string; to: string } | null>(null);
  const now = aim && aim.from === path ? aim.to : path;
  const spot = ["/", "/chat", "", "/play", "/me"].indexOf(now);
  const tab = (href: string, icon: IconName, label: string, dot = false) => (
    <Link href={href} aria-label={label} aria-current={now === href ? "page" : undefined} onClick={() => setAim({ from: path, to: href })}>
      <Icon name={icon} className="size-7" />
      {dot && path !== href && <span className="u-dot" />}
    </Link>
  );
  return (
    <nav className="u u-dock" aria-label={w("tab.home")}>
      <div>
        {spot >= 0 && <i className="u-spot" style={{ insetInlineStart: `calc(0.5rem + (100% - 1rem) * ${(spot + 0.5) / 5})` }} />}
        {tab("/", "home", w("tab.home"))}
        {tab("/chat", "chat", w("tab.chat"), paired && unread(us) > 0)}
        <button className="u-shot" aria-label={w("tab.photo")} onClick={() => show({ k: "camera" })}><Icon name="camera" className="size-7" /></button>
        {tab("/play", "dice", w("tab.play"), paired && myMoves(us).length > 0)}
        {tab("/me", "user", w("tab.me"))}
      </div>
    </nav>
  );
}
