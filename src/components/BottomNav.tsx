"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

const TABS: { href: "/" | "/history" | "/workout" | "/weight" | "/settings"; label: string; icon: IconName }[] = [
  { href: "/", label: "Today", icon: "sun" },
  { href: "/history", label: "History", icon: "calendar" },
  { href: "/workout", label: "Workout", icon: "dumbbell" },
  { href: "/weight", label: "Weight", icon: "scale" },
  { href: "/settings", label: "Settings", icon: "gear" },
];

export function BottomNav() {
  const path = usePathname();
  const index = Math.max(0, TABS.findIndex((t) => t.href === path));

  return (
    <nav aria-label="Main" className="dock">
      <div className="dock-bar" style={{ backdropFilter: "blur(18px) saturate(1.4)", WebkitBackdropFilter: "blur(18px) saturate(1.4)" }}>
        <span className="dock-pill" style={{ transform: `translateX(${index * 100}%)` }} />
        {TABS.map((t) => {
          const active = path === t.href;
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className="dock-link">
              <Icon name={t.icon} className={`dock-icon size-6${active ? " dock-icon-on" : ""}`} />
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
