"use client";
import { useState } from "react";
import { flush, outboxInfo } from "@/lib/duo/store";
import { pendingCount } from "@/lib/sync";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

/** Privacy-safe diagnostics panel (zero PII, zero tokens, zero message text). */
export function Diagnostics() {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [info, setInfo] = useState<{
    sw: string;
    online: boolean;
    localPending: number;
    duoPending: number;
    duoFailed: number;
    storage: string;
  } | null>(null);

  const load = async () => {
    const online = typeof navigator !== "undefined" ? navigator.onLine : true;
    const localPending = await pendingCount().catch(() => 0);
    const duo = await outboxInfo();
    let sw = "none";
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      sw = reg?.active ? "active" : "none";
    } catch {}
    let storage = "-";
    try {
      const est = await navigator.storage?.estimate();
      if (est?.usage != null) storage = `${(est.usage / (1024 * 1024)).toFixed(1)} MB`;
    } catch {}
    setInfo({ sw, online, localPending, duoPending: duo.total, duoFailed: duo.failed, storage });
  };

  const copySummary = async () => {
    const lines = info
      ? [`sw=${info.sw}`, `online=${info.online}`, `local_pending=${info.localPending}`, `duo_pending=${info.duoPending}`, `duo_failed=${info.duoFailed}`, `storage=${info.storage}`]
      : ["not_scanned"];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast("📋", ar ? "تم نسخ الملخص" : "Summary copied");
    } catch {
      toast("⚠️", ar ? "تعذر النسخ" : "Copy failed");
    }
  };

  return (
    <Card>
      <CardTitle>{ar ? "حالة التطبيق والتشخيص" : "Diagnostics"}</CardTitle>
      <div className="flex flex-wrap gap-2">
        <Button variant="soft" onClick={() => void load()}>{ar ? "فحص الحالة" : "Inspect"}</Button>
        <Button variant="soft" onClick={() => { void flush(); toast("🔄", ar ? "جاري المزامنة" : "Flushing outbox"); }}>{ar ? "إرسال المعلق" : "Flush outbox"}</Button>
        {info && <Button variant="soft" onClick={() => void copySummary()}>{ar ? "نسخ الملخص" : "Copy summary"}</Button>}
      </div>
      {info && (
        <dl className="mt-3 space-y-1 text-sm text-ink-2 tabular">
          <div className="flex justify-between"><dt>Service Worker</dt><dd className="font-semibold text-ink">{info.sw}</dd></div>
          <div className="flex justify-between"><dt>{ar ? "الاتصال" : "Online"}</dt><dd className="font-semibold text-ink">{info.online ? "yes" : "no"}</dd></div>
          <div className="flex justify-between"><dt>{ar ? "معلق محلياً" : "Local queue"}</dt><dd className="font-semibold text-ink">{info.localPending}</dd></div>
          <div className="flex justify-between"><dt>{ar ? "معلق الثنائي" : "Duo outbox"}</dt><dd className="font-semibold text-ink">{info.duoPending} ({info.duoFailed} failed)</dd></div>
          <div className="flex justify-between"><dt>{ar ? "التخزين" : "Storage"}</dt><dd className="font-semibold text-ink">{info.storage}</dd></div>
        </dl>
      )}
    </Card>
  );
}
