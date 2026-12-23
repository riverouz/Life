"use client";
import type { ReactNode } from "react";
import { Bean } from "./Bean";
import { Pair } from "./Pair";
import { useUs } from "./useUs";

/** The shared tabs need both of them: until then they show the way to get there. */
export function Two({ children }: { children: ReactNode }) {
  const { s, w, myRole, theirRole } = useUs();
  if (s.phase === "loading") {
    return <div className="u" style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }} aria-hidden><Bean role={theirRole} size={84} /><Bean role={myRole} size={84} /></div>;
  }
  if (s.phase !== "paired") return <Pair />;
  return (
    <>
      {!s.online && <p className="u u-note u-offline" role="status">{w("offline")}</p>}
      {children}
    </>
  );
}
