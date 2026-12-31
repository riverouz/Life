"use client";
import { useState } from "react";
import { db } from "@/lib/db";
import { flush, outboxInfo } from "@/lib/duo/store";
import { pendingCount } from "@/lib/sync";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

/** Returns the highest numeric life-vN cache key, or "none" if absent. */
export function latestCacheVersion(keys: readonly string[]): string {
  let bestKey = "none";
  let bestNum = -1;
  for (const k of keys) {
    const m = /^life-v(\d+)/.exec(k);
    if (!m) continue;
    const n = Number(m[1]);
    if (Number.isFinite(n) && n > bestNum) {
      bestNum = n;
      bestKey = k;
    }
  }
  return bestKey;
}

/** Privacy-safe diagnostics panel (zero PII, zero tokens, zero message text). */
export function Diagnostics() {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [info, setInfo] = useState<{
    sw: string;
    cacheVersion: string;
    online: boolean;
    localPending: number;
    duoPending: number;
    duoFailed: number;
    storage: string;
    counts: { habits: number; entries: number; weights: number; sets: number };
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
    let cacheVersion = "none";
    try {
      if (typeof caches !== "undefined") {
        cacheVersion = latestCacheVersion(await caches.keys());
      }
    } catch {}
    let storage = "-";
    try {
      const est = await navigator.storage?.estimate();
      if (est?.usage != null) {
        const mb = (est.usage / (1024 * 1024)).toFixed(1);
        const pct = est.quota && est.quota > 0 ? ` (${Math.round((est.usage / est.quota) * 100)}%)` : "";
        storage = `${mb} MB${pct}`;
      }
    } catch {}
    const [habits, entries, weights, sets] = await Promise.all([
      db.habits.count().catch(() => 0),
      db.entries.count().catch(() => 0),
      db.weights.count().catch(() => 0),
      db.sets.count().catch(() => 0),
    ]);
    setInfo({
      sw,
      cacheVersion,
      online,
      localPending,
      duoPending: duo.total,
      duoFailed: duo.failed,
      storage,
      counts: { habits, entries, weights, sets },
    });
  };

  const checkUpdate = async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (!reg) {
        toast("ℹ️", ar ? "لا يوجد تحديث متاح" : "No service worker active");
        return;
      }
      await reg.update();
      toast("🔄", ar ? "تم فحص التحديثات" : "Update check complete");
    } catch {
      toast("⚠️", ar ? "تعذر فحص التحديث" : "Update check failed");
    }
  };

  const copySummary = async () => {
    const lines = info
      ? [
          `sw=${info.sw}`,
          `cache=${info.cacheVersion}`,
          `online=${info.online}`,
          `local_pending=${info.localPending}`,
          `duo_pending=${info.duoPending}`,
          `duo_failed=${info.duoFailed}`,
          `storage=${info.storage}`,
          `rows=h:${info.counts.habits},e:${info.counts.entries},w:${info.counts.weights},s:${info.counts.sets}`,
        ]
      : ["not_scanned"];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast("📋", ar ? "تم نسخ الملخص" : "Summary copied");
    } catch {
      toast("⚠️", ar ? "تعذر النسخ" : "Copy failed");
    }
  };

  return (
    <Card className="st-paper">
      <CardTitle>{ar ? "حالة التطبيق والتشخيص" : "Diagnostics"}</CardTitle>
      <div className="flex flex-wrap gap-2">
        <Button variant="soft" onClick={() => void load()}>{ar ? "فحص الحالة" : "Inspect"}</Button>
        <Button variant="soft" onClick={() => void checkUpdate()}>{ar ? "فحص التحديث" : "Check update"}</Button>
        <Button variant="soft" onClick={() => { void flush(); toast("🔄", ar ? "جاري المزامنة" : "Flushing outbox"); }}>{ar ? "إرسال المعلق" : "Flush outbox"}</Button>
        {info && <Button variant="soft" onClick={() => void copySummary()}>{ar ? "نسخ الملخص" : "Copy summary"}</Button>}
      </div>
      {info && (
        <dl className="mt-3 space-y-1 text-sm text-ink-2 tabular">
          <div className="flex justify-between"><dt>Service Worker</dt><dd className="font-semibold text-ink">{info.sw}</dd></div>
          <div className="flex justify-between"><dt>{ar ? "الكاش" : "Cache"}</dt><dd className="font-semibold text-ink" dir="ltr">{info.cacheVersion}</dd></div>
          <div className="flex justify-between"><dt>{ar ? "الاتصال" : "Online"}</dt><dd className="font-semibold text-ink">{info.online ? "yes" : "no"}</dd></div>
          <div className="flex justify-between"><dt>{ar ? "معلق محلياً" : "Local queue"}</dt><dd className="font-semibold text-ink">{info.localPending}</dd></div>
          <div className="flex justify-between"><dt>{ar ? "معلق الثنائي" : "Duo outbox"}</dt><dd className="font-semibold text-ink">{info.duoPending} ({info.duoFailed} failed)</dd></div>
          <div className="flex justify-between"><dt>{ar ? "التخزين" : "Storage"}</dt><dd className="font-semibold text-ink" dir="ltr">{info.storage}</dd></div>
          <div className="flex justify-between"><dt>{ar ? "السجلات المحلية" : "Local rows"}</dt><dd className="font-semibold text-ink" dir="ltr">{info.counts.habits}H · {info.counts.entries}E · {info.counts.weights}W · {info.counts.sets}S</dd></div>
        </dl>
      )}
    </Card>
  );
}
