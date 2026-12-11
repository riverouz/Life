"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { backupFileName, exportBackup, importBackup, lastBackupAt } from "@/lib/backup";
import { daysBetween, formatDay, todayIn } from "@/lib/dates";
import { useSyncState } from "@/lib/syncStatus";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

export function BackupSection() {
  const { t } = useI18n();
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
        await navigator.share({ files: [f], title: t("data.share") }).catch((e: unknown) => {
          if (e instanceof DOMException && e.name === "AbortError") return;
          throw e;
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement("a"), { href: url, download: name });
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setMsg({ ok: true, text: t("data.ready") });
    } catch (e) {
      console.error(e);
      setMsg({ ok: false, text: t("data.fail") });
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
          ? t(changed === 1 ? "data.restored1" : "data.restored", { n: changed })
          : t("data.same"),
      });
    } catch (e) {
      // Always in the app's language; the error itself is English and only for the console.
      console.error(e);
      setMsg({ ok: false, text: t("data.bad") });
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  };

  return (
    <Card>
      <CardTitle>{t("data.title")}</CardTitle>
      <p className="text-ink-2">
        {last ? (
          <>
            {t("data.last")}{" "}
            <span className={`font-semibold ${age != null && age > 14 && onlyCopy ? "text-warm" : "text-ink"}`}>
              {age === 0 ? t("data.today") : age === 1 ? t("data.yesterday") : formatDay(todayIn(undefined, new Date(last)), { day: "numeric", month: "short" })}
            </span>
          </>
        ) : (
          t("data.none")
        )}
        {onlyCopy && t("data.only")}
      </p>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" onClick={doExport} disabled={busy}>
          {t("data.export")}
        </Button>
        <Button variant="soft" className="flex-1" onClick={() => file.current?.click()} disabled={busy}>
          {t("data.restore")}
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
