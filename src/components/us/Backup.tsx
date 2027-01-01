"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { addDays } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { pendingCount } from "@/lib/sync";
import { useSyncState } from "@/lib/syncStatus";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { SignIn } from "../settings/AccountSection";
import { Icon } from "../Icon";
import { Pan } from "./parts";
import type { useUs } from "./useUs";

const LATER = "life-backup-ask";
const readLater = () => {
  try {
    return localStorage.getItem(LATER) ?? "";
  } catch {
    return "";
  }
};

/** Says when this phone's entries have no copy, with the way to make one right there. Quiet once they do. */
export function Backup({ us }: { us: ReturnType<typeof useUs> }) {
  const { w, today } = us;
  const sync = useSyncState();
  const pending = useLiveQuery(pendingCount, []) ?? 0;
  const [open, setOpen] = useState(false);
  const [later, setLater] = useState(readLater);
  const was = useRef(sync.email);
  useEffect(() => {
    if (sync.email && !was.current && open) {
      toast("", w("bk.done"));
      setOpen(false);
    }
    was.current = sync.email;
  }, [sync.email, open, w]);

  if (!sync.configured || !sync.checked) return null;
  if (sync.email) {
    if (sync.phase !== "error" && !sync.refused && !sync.missing.length) return null;
    return <Link href="/settings" data-paper className="u-row" onClick={() => { try { sessionStorage.setItem("seg-settings", "data"); } catch { /* opens on its first tab */ } }}><Icon name="cloud" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("bk.stuck")}</span><Icon name="chevronRight" className="size-5" /></Link>;
  }
  return (
    <>
      {later <= today && (
        <section className="u-section u-sun" style={{ borderRadius: 30, padding: "1rem 1.125rem" }}>
          <p style={{ fontWeight: 800, fontSize: "calc(1.25rem * var(--zh))", lineHeight: 1.25, marginBottom: 6 }}>{w("bk.title")}</p>
          <p style={{ fontSize: "calc(1rem * var(--zb))", marginBottom: 14 }}>{w("bk.sub")}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" data-paper className="u-btn u-btn-sm" onClick={() => setOpen(true)}>{w("bk.go")}</button>
            <button type="button" data-paper className="u-btn u-btn-sm u-paperchip" onClick={() => {
              const prev = later;
              const day = addDays(today, 7);
              vibrate("off");
              try { localStorage.setItem(LATER, day); } catch { /* it asks again next time */ }
              setLater(day);
              offerUndo(w("bk.later"), async () => {
                try {
                  if (prev) localStorage.setItem(LATER, prev);
                  else localStorage.removeItem(LATER);
                } catch {}
                setLater(prev);
              });
            }}>{w("bk.later")}</button>
          </div>
        </section>
      )}
      {open && <Pan title={w("bk.go")} onClose={() => setOpen(false)}><SignIn pending={pending} /></Pan>}
    </>
  );
}
