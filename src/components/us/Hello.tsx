"use client";
import { useEffect, useState } from "react";
import { Bean } from "./Bean";
import { useUs } from "./useUs";

/**
 * The first moment of a fresh start. The sky is the one the phone's own launch screen has and the one Home
 * opens with, so the two of them come up over the hill and the app is simply there behind them.
 * HELLO_SCRIPT decides before the first paint whether it shows, and takes it away by itself if nothing else does.
 */
export function Hello() {
  const { s, myRole, theirRole, dir } = useUs();
  const ready = s.phase !== "loading";
  const [here, setHere] = useState(true);
  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement, on = root.hasAttribute("data-hello");
    const a = setTimeout(() => on && root.setAttribute("data-hello", "bye"), on ? Math.max(0, 640 - performance.now()) : 0);
    const b = setTimeout(() => { root.removeAttribute("data-hello"); setHere(false); }, on ? Math.max(0, 640 - performance.now()) + 260 : 0);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [ready]);
  if (!here) return null;
  const [first, second] = dir === "rtl" ? [myRole, theirRole] : [theirRole, myRole];
  return (
    <div className="u o-hello" aria-hidden>
      <span dir="ltr"><Bean role={first} face="happy" size={148} /><Bean role={second} face="laugh" size={148} /></span>
      <svg viewBox="0 0 390 200" preserveAspectRatio="none"><path d="M0 62Q195-34 390 62V200H0Z" fill="var(--u-grass)" /></svg>
    </div>
  );
}
