"use client";
import { useEffect, useState } from "react";
import { getPinConfig, verifyPin } from "@/lib/appLock";
import { vibrate } from "@/lib/haptics";

/** Optional PIN lock overlay — inert unless the user explicitly enables a 4-digit PIN in Settings > You. */
export function AppLock() {
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [bad, setBad] = useState(false);

  useEffect(() => {
    const cfg = getPinConfig();
    if (cfg?.scope === "app") setLocked(true);
  }, []);

  if (!locked) return null;

  const submit = async (next: string) => {
    setPin(next);
    setBad(false);
    if (next.length < 4) return;
    const ok = await verifyPin(next);
    if (ok) { vibrate("done"); setLocked(false); setPin(""); }
    else { vibrate("warn"); setBad(true); setPin(""); }
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 9999, background: "var(--bg)", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="u-stack" style={{ width: "100%", maxWidth: 280, textAlign: "center", gap: 16 }}>
        <div style={{ fontSize: "2.5rem" }} aria-hidden>🔒</div>
        <h1 className="u-h">Life</h1>
        <input
          className="u-field u-num"
          type="password"
          inputMode="numeric"
          maxLength={4}
          autoFocus
          value={pin}
          aria-label="4-digit PIN"
          placeholder="••••"
          style={{ textAlign: "center", letterSpacing: "0.4em", fontSize: "1.6rem" }}
          onChange={(e) => void submit(e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
        {bad && <p style={{ color: "var(--u-coral)", fontWeight: 700 }}>Wrong PIN</p>}
      </div>
    </div>
  );
}
