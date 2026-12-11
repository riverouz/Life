"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Falcon } from "@/components/mascot/Falcon";
import { getStoredLang, t } from "@/lib/i18n";

const noop = () => () => {};

/** Shown when a screen breaks. Your data is safe on the phone; this only redraws the screen. */
export default function ScreenError({ error, retry }: { error: unknown; retry: () => void }) {
  const lang = useSyncExternalStore(noop, getStoredLang, () => "en" as const);
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center" dir={lang === "ar" ? "rtl" : "ltr"}>
      <Falcon mood="worried" size={128} />
      <h1 className="figure mt-3 text-2xl font-extrabold tracking-tight">{t(lang, "err.title")}</h1>
      <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-ink-2">{t(lang, "err.body")}</p>
      {/* The cause in small print, so a screenshot tells us what broke. */}
      <p className="mt-3 max-w-xs text-[11px] break-words text-ink-3" dir="ltr">{describe(error)}</p>
      <div className="mt-6 flex w-full max-w-xs flex-col gap-2">
        <button onClick={() => retry()} className="press min-h-12 rounded-2xl bg-accent px-5 font-bold on-fill">
          {t(lang, "err.retry")}
        </button>
        {/* A full reload, so Today starts fresh rather than from the broken state. */}
        {/* eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload is the point */}
        <button onClick={() => window.location.assign("/")} className="press min-h-12 rounded-2xl bg-sunken px-5 font-semibold">
          {t(lang, "err.home")}
        </button>
      </div>
    </div>
  );
}

function describe(error: unknown): string {
  if (error instanceof Error) {
    const where = (error.stack ?? "").split("\n").slice(1, 3).map((l) => l.trim().replace(/https?:\/\/[^/]+/g, "")).join(" ");
    return `${error.name}: ${error.message}${"digest" in error && error.digest ? ` (${String(error.digest)})` : ""} ${where}`.slice(0, 300);
  }
  return String(error).slice(0, 300);
}
