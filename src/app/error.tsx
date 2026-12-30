"use client";

import { useEffect, useSyncExternalStore } from "react";
import { BeanShape } from "@/components/us/Bean";
import { getStoredLang, t } from "@/lib/i18n";
import { BUILD, describe, hardReload } from "@/lib/recover";
import { Safe } from "@/components/Safe";

const noop = () => () => {};

/** Shown when a screen breaks. Your data is safe on the phone; this only redraws the screen. */
export default function ScreenError({ error, retry }: { error: unknown; retry: () => void }) {
  const lang = useSyncExternalStore(noop, getStoredLang, () => "en" as const);
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center" dir={lang === "ar" ? "rtl" : "ltr"}>
      <Safe name="ErrorPea">
        <svg viewBox="-64 -160 128 164" width={120} height={140} aria-hidden>
          <BeanShape role="groom" face="sad" />
        </svg>
      </Safe>
      <h1 className="figure mt-3 text-2xl font-extrabold tracking-tight">{t(lang, "err.title")}</h1>
      <p className="mt-2 max-w-xs text-[0.9375rem] leading-relaxed text-ink-2">{t(lang, "err.body")}</p>
      {/* The cause in small print, so a screenshot tells us what broke. */}
      <p className="mt-3 max-w-xs text-[0.6875rem] break-words text-ink-3" dir="ltr">{describe(error)} · {BUILD}</p>
      <div className="mt-6 flex w-full max-w-xs flex-col gap-2">
        <button data-paper onClick={() => retry()} className="press min-h-12 rounded-2xl bg-accent px-5 font-bold on-fill">
          {t(lang, "err.retry")}
        </button>
        {/* A clean reload (no cached copy), so Today starts fresh rather than from the broken state. */}
        <button data-paper onClick={() => void hardReload()} className="press min-h-12 rounded-2xl bg-sunken px-5 font-semibold">
          {t(lang, "err.home")}
        </button>
      </div>
    </div>
  );
}
