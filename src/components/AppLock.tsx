"use client";
import { useEffect, useRef, useState } from "react";
import { getPinConfig, normalizePinDigits, verifyPin } from "@/lib/appLock";
import { vibrate } from "@/lib/haptics";
import { useI18n } from "@/lib/useI18n";

/** Optional PIN lock overlay — inert unless the user explicitly enables a 4-digit PIN in Settings > You. */
export function AppLock() {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [bad, setBad] = useState(false);
  const checkingRef = useRef(false);

  useEffect(() => {
    const cfg = getPinConfig();
    if (cfg?.scope === "app") setLocked(true);
  }, []);

  if (!locked) return null;

  const submit = async (next: string) => {
    if (checkingRef.current) return;
    setPin(next);
    setBad(false);
    if (next.length < 4) return;
    checkingRef.current = true;
    try {
      const ok = await verifyPin(next);
      if (ok) { vibrate("done"); setLocked(false); setPin(""); }
      else { vibrate("warn"); setBad(true); setPin(""); }
    } finally {
      checkingRef.current = false;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ar ? "قفل التطبيق" : "App lock"}
      style={{ position: "fixed", inset: 0, zIndex: 9999, background: "var(--bg)", display: "grid", placeItems: "center", padding: 24 }}
    >
      <div className="u-stack st-paper" data-paper style={{ width: "100%", maxWidth: 280, textAlign: "center", gap: 16, padding: "1.5rem", borderRadius: "1.5rem" }}>
        <div style={{ fontSize: "2.5rem" }} aria-hidden>🔒</div>
        <h1 className="u-h">Life</h1>
        <input
          className="u-field u-num"
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          dir="ltr"
          autoFocus
          value={pin}
          aria-label={ar ? "رمز القفل من 4 أرقام" : "4-digit PIN"}
          placeholder="••••"
          style={{ textAlign: "center", letterSpacing: "0.4em", fontSize: "1.6rem" }}
          onChange={(e) => void submit(normalizePinDigits(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Escape" && pin) {
              e.preventDefault();
              setPin("");
              setBad(false);
            }
          }}
        />
        {bad && <p role="alert" style={{ color: "var(--u-coral)", fontWeight: 700 }}>{ar ? "الرمز غير صحيح" : "Wrong PIN"}</p>}
      </div>
    </div>
  );
}
