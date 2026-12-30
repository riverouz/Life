"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { BeanShape } from "@/components/us/Bean";
import { getStoredLang, t } from "@/lib/i18n";

const noop = () => () => {};

export default function NotFound() {
  const lang = useSyncExternalStore(noop, getStoredLang, () => "en" as const);
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center" dir={lang === "ar" ? "rtl" : "ltr"}>
      <svg viewBox="-64 -160 128 164" width={120} height={140} aria-hidden>
        <BeanShape role="bride" face="look" />
      </svg>
      <h1 className="figure mt-3 text-2xl font-extrabold tracking-tight">{t(lang, "lost.title")}</h1>
      <p className="mt-2 max-w-xs text-[0.9375rem] leading-relaxed text-ink-2">{t(lang, "lost.body")}</p>
      <Link href="/" data-paper className="press mt-6 flex min-h-12 w-full max-w-xs items-center justify-center rounded-2xl bg-accent px-5 font-bold on-fill">
        {t(lang, "err.home")}
      </Link>
    </div>
  );
}
