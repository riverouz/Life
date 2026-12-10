"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { backupFileName, BackupError, exportBackup, importBackup, lastBackupAt } from "@/lib/backup";
import { daysBetween, formatDay, todayIn } from "@/lib/dates";
import { useSyncState } from "@/lib/syncStatus";
import { Button, Card, CardTitle } from "../ui";

export function BackupSection() {
  const last = useLiveQuery(lastBackupAt, []);
  const sync = useSyncState();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const today = todayIn();
  const age = last ? daysBetween(todayIn(undefined, new Date(last)), today) : null;
  const onlyCopy = !sync.email;

  const doExport = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const data = await exportBackup();
      const name = backupFileName(today);
      const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
      const f = new File([blob], name, { type: "application/json" });
      // Phones: the share sheet (save to Files, iCloud, send to yourself). Desktop: a download.
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: "Life backup" }).catch((e: unknown) => {
          if (e instanceof DOMException && e.name === "AbortError") return;
          throw e;
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement("a"), { href: url, download: name });
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setMsg({ ok: true, text: "Backup ready. Keep it somewhere that isn't just this phone." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't create the backup." });
    } finally {
      setBusy(false);
    }
  };

  const doImport = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await importBackup(JSON.parse(await f.text()));
      const changed = r.added + r.updated;
      setMsg({
        ok: true,
        text: changed
          ? `Restored ${changed} entr${changed === 1 ? "y" : "ies"}. Anything newer on this phone was kept.`
          : "Nothing new in that backup. This phone already has it all.",
      });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof BackupError ? e.message : "Couldn't read that file. Is it a Life backup?" });
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  };

  return (
    <Card>
      <CardTitle>Your data</CardTitle>
      <p className="text-ink-2">
        {last ? (
          <>
            Last backup:{" "}
            <span className={`font-semibold ${age != null && age > 14 && onlyCopy ? "text-warm" : "text-ink"}`}>
              {age === 0 ? "today" : age === 1 ? "yesterday" : formatDay(todayIn(undefined, new Date(last)), { day: "numeric", month: "short" })}
            </span>
          </>
        ) : (
          "No backup yet."
        )}
        {onlyCopy && " This phone holds the only copy, so export one now and then."}
      </p>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" onClick={doExport} disabled={busy}>
          Export backup
        </Button>
        <Button variant="soft" className="flex-1" onClick={() => file.current?.click()} disabled={busy}>
          Restore…
        </Button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => doImport(e.target.files?.[0])}
        />
      </div>
      {msg && (
        <p className={`mt-3 text-sm ${msg.ok ? "text-accent" : "text-rose"}`} role="status">
          {msg.text}
        </p>
      )}
    </Card>
  );
}
