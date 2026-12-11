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
          color: "#f4efe3",
          background: "radial-gradient(circle at 50% 20%, #241d4a, #07060f 70%)",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif",
        }}
      >
        <title>Life</title>
        <main style={{ maxWidth: 320 }}>
          <div aria-hidden style={{ fontSize: 72, lineHeight: 1 }}>
            🦅
          </div>
          <h1 style={{ margin: "16px 0 8px", fontSize: 24 }}>{t(lang, "err.title")}</h1>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, opacity: 0.75 }}>{t(lang, "err.body")}</p>
          {/* The cause in small print, so a screenshot tells us what broke. */}
          <p dir="ltr" style={{ margin: "12px 0 0", fontSize: 11, lineHeight: 1.5, opacity: 0.5, overflowWrap: "anywhere" }}>
            {describe(error)} · {BUILD}
          </p>
          <div style={{ display: "grid", gap: 8, marginTop: 24 }}>
            <button onClick={() => retry()} style={{ ...button, background: "linear-gradient(135deg, #ffe39b, #f3c25a)", color: "#1b1305" }}>
              {t(lang, "err.retry")}
            </button>
            {/* A clean reload: no cached copy of the app, data untouched. */}
            <button onClick={() => void hardReload()} style={{ ...button, background: "rgb(255 255 255 / 0.1)", color: "inherit" }}>
              {t(lang, "err.home")}
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
