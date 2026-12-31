"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { exportBackup, importBackup, lastBackupAt, saveBackupFile } from "@/lib/backup";
import { buildMemoryArchiveHtml, decryptBackup, encryptBackup } from "@/lib/cryptoBackup";
import { saveFile } from "@/lib/saveFile";
import { db } from "@/lib/db";
import { daysBetween, formatDay, todayIn } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { useToday } from "@/lib/hooks";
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
  const [passMode, setPassMode] = useState<{ kind: "encrypt" } | { kind: "decrypt"; raw: string } | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [showPass, setShowPass] = useState(false);
  const today = useToday() ?? todayIn();
  const lastMs = last ? Date.parse(last) : Number.NaN;
  const lastDay = Number.isFinite(lastMs) ? todayIn(undefined, new Date(lastMs)) : null;
  const age = lastDay ? daysBetween(lastDay, today) : null;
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

  const openEncrypt = () => {
    vibrate("tap");
    setMsg(null);
    setPassphrase("");
    setShowPass(false);
    setPassMode({ kind: "encrypt" });
  };

  const submitPassphrase = async () => {
    if (!passMode || passphrase.length < 4) return;
    setBusy(true);
    setMsg(null);
    try {
      if (passMode.kind === "encrypt") {
        const json = JSON.stringify(await exportBackup());
        const enc = await encryptBackup(json, passphrase);
        await saveFile(new Blob([enc], { type: "application/octet-stream" }), `life-${today}.life.enc`);
        vibrate("done");
        setMsg({ ok: true, text: ar ? "تم حفظ النسخة المشفرة" : "Encrypted backup saved" });
      } else {
        const dec = await decryptBackup(passMode.raw, passphrase);
        const r = await importBackup(JSON.parse(dec));
        const changed = r.added + r.updated;
        vibrate("done");
        setMsg({
          ok: true,
          text: changed
            ? t(changed === 1 ? "data.restored1" : "data.restored", { n: changed })
            : t("data.same"),
        });
      }
      setPassMode(null);
      setPassphrase("");
      setShowPass(false);
    } catch (e) {
      console.error(e);
      vibrate("warn");
      setMsg({ ok: false, text: passMode.kind === "encrypt" ? t("data.fail") : t("data.bad") });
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
      const raw = await f.text();
      if (f.name.endsWith(".enc") || raw.includes('"AES-GCM"')) {
        setPassphrase("");
        setShowPass(false);
        setPassMode({ kind: "decrypt", raw });
        setBusy(false);
        return;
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
    <Card className="st-paper" data-paper>
      <CardTitle>{t("data.title")}</CardTitle>
      <p className="text-ink-2">
        {lastDay ? (
          <>
            {t("data.last")}{" "}
            <span className={`font-semibold ${age != null && age > 14 && onlyCopy ? "text-warm" : "text-ink"}`}>
              {age === 0 ? t("data.today") : age === 1 ? t("data.yesterday") : formatDay(lastDay, { day: "numeric", month: "short" })}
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
        <Button variant="soft" className="flex-1" onClick={openEncrypt} disabled={busy}>
          {ar ? "نسخة مشفرة" : "Encrypted (.enc)"}
        </Button>
        <Button variant="soft" className="flex-1" onClick={doExportArchive} disabled={busy}>
          {ar ? "كتاب الذكريات" : "HTML Archive"}
        </Button>
      </div>
      {passMode && (
        <form
          className="st-paper mt-3 space-y-2 rounded-2xl bg-sunken p-3"
          data-paper
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setPassMode(null);
              setPassphrase("");
              setShowPass(false);
            }
          }}
          onSubmit={(e) => {
            e.preventDefault();
            void submitPassphrase();
          }}
        >
          <p className="text-[0.8125rem] font-semibold text-ink-2">
            {passMode.kind === "encrypt"
              ? (ar ? "اختر كلمة مرور (4 أحرف على الأقل) لتشفير النسخة:" : "Enter a passphrase (4+ chars) to encrypt this backup:")
              : (ar ? "أدخل كلمة مرور النسخة المشفرة لفك التشفير:" : "Enter passphrase to decrypt this backup:")}
          </p>
          <div className="flex gap-2">
            <input
              type={showPass ? "text" : "password"}
              minLength={4}
              autoFocus
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="••••"
              aria-label={ar ? "كلمة المرور" : "Passphrase"}
              className="u-field min-w-0 flex-1"
            />
            <button
              type="button"
              data-paper
              aria-pressed={showPass}
              aria-label={showPass ? (ar ? "إخفاء كلمة المرور" : "Hide passphrase") : (ar ? "إظهار كلمة المرور" : "Show passphrase")}
              className="st-chip-btn shrink-0"
              onClick={() => { vibrate("tick"); setShowPass((v) => !v); }}
            >
              {showPass ? (ar ? "إخفاء" : "Hide") : (ar ? "إظهار" : "Show")}
            </button>
          </div>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={busy || passphrase.length < 4}>
              {passMode.kind === "encrypt" ? (ar ? "حفظ مشفر" : "Save encrypted") : (ar ? "فك واسترجاع" : "Decrypt & restore")}
            </Button>
            <Button type="button" variant="soft" onClick={() => { setPassMode(null); setPassphrase(""); setShowPass(false); }}>
              {ar ? "إلغاء" : "Cancel"}
            </Button>
          </div>
        </form>
      )}
      {msg && (
        <p className={`mt-3 text-sm ${msg.ok ? "text-accent" : "text-rose"}`} role="status">
          {msg.text}
        </p>
      )}
    </Card>
  );
}
