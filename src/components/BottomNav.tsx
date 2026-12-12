"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Icon, type IconName } from "./Icon";

/** Three homes: Today to log, Journey to look back, Plan to set things up. Settings sits behind the gear. */
const TABS: { href: "/" | "/journey" | "/plan"; label: Key; icon: IconName }[] = [
  { href: "/", label: "nav.today", icon: "sun" },
  { href: "/journey", label: "nav.journey", icon: "chart" },
  { href: "/plan", label: "nav.plan", icon: "heart" },
];

export function BottomNav() {
  const path = usePathname();
  const { dir, t } = useI18n();
  const found = TABS.findIndex((tab) => tab.href === path);
  const index = Math.max(0, found);
  const shift = (dir === "rtl" ? -index : index) * 100;

  return (
    <nav aria-label={t("a11y.nav")} className="dock">
      <div className="dock-bar">
        <div className="dock-row">
          {/* A beam of light falls on the tab you're on and glides to the next one. */}
          <span className="dock-beam" style={{ transform: `translateX(${shift}%)`, opacity: found < 0 ? 0 : 1 }} aria-hidden />
          {TABS.map((tab) => {
            const active = path === tab.href;
            return (
              <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className="dock-link">
                <Icon name={tab.icon} className={`dock-icon size-6${active ? " dock-icon-on" : ""}`} />
                <span className="dock-label">{t(tab.label)}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
