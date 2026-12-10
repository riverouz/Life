"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Icon, type IconName } from "./Icon";

const TABS: { href: "/" | "/history" | "/workout" | "/weight" | "/settings"; label: Key; icon: IconName }[] = [
  { href: "/", label: "nav.today", icon: "sun" },
  { href: "/history", label: "nav.history", icon: "calendar" },
  { href: "/workout", label: "nav.workout", icon: "dumbbell" },
  { href: "/weight", label: "nav.weight", icon: "scale" },
  { href: "/settings", label: "nav.settings", icon: "gear" },
];

export function BottomNav() {
  const path = usePathname();
  const { dir, t } = useI18n();
  const index = Math.max(0, TABS.findIndex((tab) => tab.href === path));
  const shift = (dir === "rtl" ? -index : index) * 100;

  return (
    <nav aria-label="Main" className="dock">
      <div className="dock-bar" style={{ backdropFilter: "blur(18px) saturate(1.4)", WebkitBackdropFilter: "blur(18px) saturate(1.4)" }}>
        <span className="dock-pill" style={{ transform: `translateX(${shift}%)` }} />
        {TABS.map((tab) => {
          const active = path === tab.href;
          return (
            <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className="dock-link">
              <Icon name={tab.icon} className={`dock-icon size-6${active ? " dock-icon-on" : ""}`} />
              {t(tab.label)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
