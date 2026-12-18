"use client";

import { useEffect, useState } from "react";
import { getPrefs, markSeen } from "@/lib/entries";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { Sheet, SheetLink } from "../ui";

export const WHATS_NEW_ID = "whatsnew-2026-12-11";

/** Where each new thing lives; the seg value opens the right tab there. */
export const ITEMS: { emoji: string; key: string; href: "/" | "/plan" | "/journey" | "/settings"; seg?: [string, string] }[] = [
  { emoji: "🐱", key: "falcon", href: "/settings", seg: ["settings", "you"] },
  { emoji: "👑", key: "hats", href: "/settings", seg: ["settings", "you"] },
  { emoji: "🏆", key: "challenge", href: "/" },
  { emoji: "↗️", key: "share", href: "/" },
  { emoji: "🔢", key: "units", href: "/" },
  { emoji: "🍽️", key: "fuel", href: "/plan", seg: ["plan", "food"] },
  { emoji: "🍖", key: "feast", href: "/plan", seg: ["plan", "food"] },
  { emoji: "💈", key: "groom", href: "/plan", seg: ["plan", "wedding"] },
  { emoji: "🫶", key: "nerves", href: "/plan", seg: ["plan", "wedding"] },
  { emoji: "💃", key: "dance", href: "/plan", seg: ["plan", "wedding"] },
  { emoji: "📷", key: "posture", href: "/plan", seg: ["plan", "wedding"] },
  { emoji: "📦", key: "worry", href: "/plan", seg: ["plan", "calm"] },
  { emoji: "🌿", key: "ground", href: "/plan", seg: ["plan", "calm"] },
  { emoji: "🔁", key: "reframe", href: "/plan", seg: ["plan", "calm"] },
  { emoji: "🎧", key: "sounds", href: "/plan", seg: ["plan", "calm"] },
  { emoji: "🫧", key: "scan", href: "/plan", seg: ["plan", "calm"] },
  { emoji: "⚖️", key: "scale", href: "/journey", seg: ["journey", "body"] },
  { emoji: "📸", key: "body", href: "/journey", seg: ["journey", "body"] },
  { emoji: "📏", key: "bf", href: "/journey", seg: ["journey", "body"] },
  { emoji: "🗺️", key: "flight", href: "/journey", seg: ["journey", "week"] },
  { emoji: "🪺", key: "nest", href: "/journey", seg: ["journey", "badges"] },
  { emoji: "🌙", key: "modes", href: "/settings", seg: ["settings", "you"] },
  { emoji: "💧", key: "water", href: "/plan", seg: ["plan", "habits"] },
  { emoji: "🌅", key: "evening", href: "/" },
  { emoji: "🗓️", key: "ago", href: "/" },
  { emoji: "💬", key: "nudge", href: "/" },
  { emoji: "📱", key: "widget", href: "/" },
];

const GROUPS: { href: (typeof ITEMS)[number]["href"]; label: Key }[] = [
  { href: "/", label: "nav.today" },
  { href: "/plan", label: "nav.plan" },
  { href: "/journey", label: "nav.journey" },
  { href: "/settings", label: "nav.settings" },
];

let checked = false;

/** Once, after the big update: what's new and where to find it. */
export function WhatsNew() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (checked) return;
    checked = true;
    void getPrefs().then((p) => {
      if (!p.seen.includes(WHATS_NEW_ID)) setOpen(true);
    });
  }, []);

  const close = () => {
    setOpen(false);
    void markSeen(WHATS_NEW_ID);
  };

  return (
    <Sheet open={open} onClose={close} title={t("new.title")}>
      <div className="flex items-center gap-3">
        <Falcon mood="cheer" size={72} hop={1} />
        <p className="text-[0.9375rem] leading-snug text-ink-2">{t("new.lead")}</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.href} className="mt-4">
          <h3 className="mb-1.5 px-1 text-[0.75rem] font-bold tracking-wide text-[var(--gold)] uppercase">{t(g.label)}</h3>
          <ul className="space-y-1.5">
            {ITEMS.filter((item) => item.href === g.href).map((item) => (
              <li key={item.key}>
                <SheetLink
                  href={item.href}
                  onLeave={() => {
                    if (item.seg) {
                      try {
                        sessionStorage.setItem(`seg-${item.seg[0]}`, item.seg[1]);
                      } catch {}
                    }
                    close();
                  }}
                  className="press flex items-center gap-3 rounded-2xl bg-sunken px-3 py-2.5"
                >
                  <span className="text-2xl" aria-hidden>
                    {item.emoji}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.9375rem] font-bold">{t(`new.${item.key}` as Key)}</span>
                    <span className="block text-[0.8125rem] text-ink-2">{t(`new.${item.key}.sub` as Key)}</span>
                  </span>
                </SheetLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <button type="button" onClick={close} className="press mt-4 min-h-12 w-full rounded-2xl bg-accent px-5 font-bold text-accent-ink">
        {t("new.go")}
      </button>
    </Sheet>
  );
}
