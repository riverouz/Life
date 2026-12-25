"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getStoredLang, t } from "@/lib/i18n";
import { BUILD, describe, hardReload } from "@/lib/recover";

const noop = () => () => {};

/**
 * The last safety net: shown only if the app's frame itself breaks. It brings its own
 * page and styles, since the app's styles don't reach it. Data on the phone is untouched.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const lang = useSyncExternalStore(noop, getStoredLang, () => "en" as const);
  useEffect(() => {
    console.error(error);
  }, [error]);

  const button = {
    minHeight: 48,
    width: "100%",
    border: 0,
    borderRadius: 16,
    font: "inherit",
    fontWeight: 700,
    cursor: "pointer",
  } as const;

  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          boxSizing: "border-box",
          textAlign: "center",
          color: "#1b2445",
          background: "#dde8ff",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif",
        }}
      >
        <title>Life</title>
        <main style={{ maxWidth: 320 }}>
          <svg viewBox="-110 -140 220 140" width={176} aria-hidden style={{ display: "block", margin: "0 auto" }}>
            {([[-48, "#ffc531", "#f0a500"], [48, "#3f7bf6", "#2456c9"]] as const).map(([x, body, shade]) => (
              <g key={x} transform={`translate(${x} 0)`}><path d="M-46-54C-48-104-30-130 0-130S48-104 46-54C45-22 30-10 0-10S-45-22-46-54Z" fill={body} /><path d="M-46-54C-45-22-30-10 0-10S45-22 46-54C38-30 24-24 0-24S-38-30-46-54Z" fill={shade} /><circle cx={-15} cy={-90} r={5} fill="#1b2445" /><circle cx={17} cy={-90} r={5} fill="#1b2445" /><path d="M-8-63q8-9 16 0" fill="none" stroke="#1b2445" strokeWidth={4.500} strokeLinecap="round" /></g>
            ))}
          </svg>
          <h1 style={{ margin: "16px 0 8px", fontSize: 24 }}>{t(lang, "err.title")}</h1>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, opacity: 0.75 }}>{t(lang, "err.body")}</p>
          {/* The cause in small print, so a screenshot tells us what broke. */}
          <p dir="ltr" style={{ margin: "12px 0 0", fontSize: 11, lineHeight: 1.5, opacity: 0.5, overflowWrap: "anywhere" }}>
            {describe(error)} · {BUILD}
          </p>
          <div style={{ display: "grid", gap: 8, marginTop: 24 }}>
            <button onClick={() => retry()} style={{ ...button, background: "#1b2445", color: "#fff" }}>
              {t(lang, "err.retry")}
            </button>
            {/* A clean reload: no cached copy of the app, data untouched. */}
            <button onClick={() => void hardReload()} style={{ ...button, background: "#fff", color: "inherit" }}>
              {t(lang, "err.home")}
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
