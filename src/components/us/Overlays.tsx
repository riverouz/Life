"use client";
import { useEffect, useState } from "react";
import { useOver } from "@/lib/duo/overlay";
import type { OverPage } from "./OverPages";
import { useUs } from "./useUs";

/** The twenty pages that open over a tab come in a file of their own, so Life doesn't read them before it shows Home. */
type Pages = { OverPage: typeof OverPage };
let pages: Pages | null = null;
const load = (): Promise<Pages> => import("./OverPages").then((m) => (pages = m));

export function Overlays() {
  const over = useOver();
  const us = useUs();
  const [there, setThere] = useState<Pages | null>(pages);
  const wanted = !!over;
  useEffect(() => {
    if (there) return;
    let gone = false;
    const get = () => void load().then((m) => { if (!gone) setThere(m); }).catch(() => {}); // no signal and not kept yet: again when it's back
    // Right away when one is asked for, and otherwise once Home stands still: from then on they open at once, also without a signal.
    const id = setTimeout(get, wanted ? 0 : 1800);
    window.addEventListener("online", get);
    return () => { gone = true; clearTimeout(id); window.removeEventListener("online", get); };
  }, [there, wanted]);
  if (!over || us.s.phase === "loading" || !there) return null;
  return <there.OverPage over={over} us={us} />;
}
