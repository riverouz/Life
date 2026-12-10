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
  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/90 backdrop-blur-lg"
    >
      <ul className="mx-auto flex max-w-md">
        {TABS.map((t) => {
          const active = path === t.href;
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`press flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                  active ? "text-accent" : "text-ink-3"
                }`}
              >
                <span className={`tab-icon${active ? " tab-icon-on" : ""}`}>
                  <Icon name={t.icon} className="size-6" />
                </span>
                {t.label}
                <span className={`tab-mark${active ? " tab-mark-on" : ""}`} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
