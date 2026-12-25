"use client";
import { useState, type ReactNode } from "react";
import { useNext } from "@/lib/next";
import { Bean } from "./Bean";
import { First, Met } from "./First";
import { Pair } from "./Pair";
import { useUs } from "./useUs";

/** The shared tabs need both of them: until then they show the way to get there. */
export function Two({ children }: { children: ReactNode }) {
  const { s, w, myRole, theirRole } = useUs();
  const next = useNext();
  // The second phone coming in is a moment of its own, on both. Opening Life as a pair is not.
  const [was, setWas] = useState(s.phase), [met, setMet] = useState(false);
  if (was !== s.phase) { setWas(s.phase); if (s.phase === "paired" && was !== "loading") setMet(true); }
  if (s.phase === "loading") {
    return <div className="u" style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }} aria-hidden><Bean role={theirRole} size={84} /><Bean role={myRole} size={84} /></div>;
  }
  if (s.phase !== "paired") return next ? <First /> : <Pair />;
  return (
    <>
      {!s.online && <p className="u u-note u-offline" role="status">{w("offline")}</p>}
      {children}
      {met && next && <Met onDone={() => setMet(false)} />}
    </>
  );
}
