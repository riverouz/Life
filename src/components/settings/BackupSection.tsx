"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { exportBackup, importBackup, lastBackupAt, saveBackupFile } from "@/lib/backup";
import { buildMemoryArchiveHtml, decryptBackup, encryptBackup } from "@/lib/cryptoBackup";
import { saveFile } from "@/lib/saveFile";
import { db } from "@/lib/db";
import { daysBetween, formatDay, todayIn } from "@/lib/dates";
import { useSyncState } from "@/lib/syncStatus";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

export function BackupSection() {
  const { t, lang } = useI18n();
  const ar = lang === "ar";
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
      await saveBackupFile(today, t("data.share"));
      setMsg({ ok: true, text: t("data.ready") });
    } catch (e) {
      console.error(e);
      setMsg({ ok: false, text: t("data.fail") });
    } finally {
      setBusy(false);
    }
  };

  const doExportEncrypted = async () => {
    const pass = prompt(ar ? "أدخل كلمة مرور لتشفير النسخة الاحتياطية:" : "Enter a passphrase to encrypt this backup:");
    if (!pass || pass.length < 4) return;
    setBusy(true);
    setMsg(null);
    try {
      const json = JSON.stringify(await exportBackup());
      const enc = await encryptBackup(json, pass);
      await saveFile(new Blob([enc], { type: "application/octet-stream" }), `life-${today}.life.enc`);
      setMsg({ ok: true, text: ar ? "تم حفظ النسخة المشفرة" : "Encrypted backup saved" });
    } catch {
      setMsg({ ok: false, text: t("data.fail") });
    } finally {
      setBusy(false);
    }
  };

  const doExportArchive = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const entries = await db.entries.where("kind").equals("journal").toArray();
      const html = buildMemoryArchiveHtml({
        title: "Life Memory Archive",
        date: today,
        summary: `${entries.filter((e) => !e.deleted).length} notes`,
        notes: entries.filter((e) => !e.deleted && e.day).sort((a, b) => (a.day ?? "").localeCompare(b.day ?? "")).map((e) => ({ day: e.day ?? "", text: String(e.data.text ?? "") })).filter((n) => n.text.trim()),
      });
      await saveFile(new Blob([html], { type: "text/html" }), `life-archive-${today}.html`);
      setMsg({ ok: true, text: ar ? "تم تصدير كتاب الذكريات" : "Memory archive saved" });
    } catch {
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
      let raw = await f.text();
      if (f.name.endsWith(".enc") || raw.includes('"AES-GCM"')) {
        const pass = prompt(ar ? "أدخل كلمة مرور النسخة المشفرة:" : "Enter passphrase to decrypt backup:");
        if (!pass) { setBusy(false); return; }
        raw = await decryptBackup(raw, pass);
      }
      const r = await importBackup(JSON.parse(raw));
      const changed = r.added + r.updated;
      setMsg({
        ok: true,
        text: changed
          ? t(changed === 1 ? "data.restored1" : "data.restored", { n: changed })
          : t("data.same"),
      });
    } catch (e) {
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
          accept="application/json,.json,.enc"
          className="hidden"
          onChange={(e) => doImport(e.target.files?.[0])}
        />
      </div>
      <div className="mt-2 flex gap-2">
        <Button variant="soft" className="flex-1" onClick={doExportEncrypted} disabled={busy}>
          {ar ? "نسخة مشفرة" : "Encrypted (.enc)"}
        </Button>
        <Button variant="soft" className="flex-1" onClick={doExportArchive} disabled={busy}>
          {ar ? "كتاب الذكريات" : "HTML Archive"}
        </Button>
      </div>
      {msg && (
        <p className={`mt-3 text-sm ${msg.ok ? "text-accent" : "text-rose"}`} role="status">
          {msg.text}
        </p>
      )}
    </Card>
  );
}
