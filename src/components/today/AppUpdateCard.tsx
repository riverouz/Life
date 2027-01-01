"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { APK_INFO_PATH, APK_PATH, installedAndroid, servedVersion, UPDATER_FROM, updateReady } from "@/lib/appUpdate";
import { vibrate } from "@/lib/haptics";
import { listen } from "@/lib/shell";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

const never = () => () => {};

type Updater = {
  install(o: { url: string }): Promise<{ state: "permission" | "installer" | "not_newer" }>;
  addListener(e: "progress", cb: (p: { pct: number }) => void): Promise<{ remove: () => void }>;
};
type Phase = "idle" | "loading" | "permission" | "installer" | "notYet" | "failed";

function updater(): Updater | null {
  const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor;
  return (cap?.Plugins?.LifeUpdate as Updater | undefined) ?? null;
}

/**
 * Shown in the Android app only when the site serves a newer install. One tap downloads it
 * and opens Android's installer, so all that's left is Install. Data stays on the phone.
 */
export function AppUpdateCard() {
  const { t } = useI18n();
  const installed = useSyncExternalStore(never, () => installedAndroid(navigator.userAgent), () => null);
  const [served, setServed] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [pct, setPct] = useState(0);

  useEffect(() => {
    if (installed == null) return;
    let live = true;
    fetch(APK_INFO_PATH, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && setServed(servedVersion(j)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [installed]);

  if (!updateReady(installed, served)) return null;
  const oneTap = installed! >= UPDATER_FROM;

  const go = async () => {
    const u = updater();
    if (!u) return setPhase("failed");
    vibrate("tap");
    setPhase("loading");
    setPct(0);
    const sub = await listen<{ pct: number }>(u, "progress", (p) => {
      const safe = Number.isFinite(p.pct) ? Math.min(100, Math.max(0, Math.round(p.pct))) : 0;
      setPct(safe);
    }).catch(() => null);
    try {
      const r = await u.install({ url: new URL(APK_PATH, window.location.origin).href });
      setPhase(r.state === "permission" ? "permission" : r.state === "not_newer" ? "notYet" : "installer");
    } catch {
      setPhase("failed");
    } finally {
      sub?.remove();
    }
  };

  const line =
    phase === "permission" ? t("update.allow") : phase === "installer" ? t("update.tapInstall") : phase === "notYet" ? t("update.notYet") : phase === "failed" ? t("update.failed") : oneTap ? t("update.body") : t("update.once");

  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="✨" tone="accent">{t("update.title", { n: served! })}</CardTitle>
      <p className="text-[0.9375rem] text-ink-2" aria-live="polite">{line}</p>
      {phase === "loading" && (
        <progress className="st-prog mt-2.5 w-full" value={pct} max={100} />
      )}
      {oneTap && (
        <Button className="btn-gold mt-3 w-full" disabled={phase === "loading"} onClick={() => void go()}>
          {phase === "loading" ? t("update.loading", { pct }) : t(phase === "permission" || phase === "failed" || phase === "notYet" ? "update.again" : "update.go")}
        </Button>
      )}
    </Card>
  );
}
