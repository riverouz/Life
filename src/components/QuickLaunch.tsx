"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { addWater, getSettings } from "@/lib/actions";
import { DEFAULT_TZ, todayIn } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { falconReact } from "@/lib/mascot";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";

// Long-press the app icon on Android: Add water, Log weight, Breathe. The app hands over
// which one was picked; older apps without the shortcuts simply never call back.

type Plugin = {
  takeLaunch(): Promise<{ q?: string }>;
  addListener(ev: "quick", fn: () => void): Promise<{ remove(): void }>;
};

function plugin(): Plugin | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, unknown> };
  }).Capacitor;
  if (!cap?.isNativePlatform?.() || !cap.isPluginAvailable?.("LifeWidget")) return null;
  const p = cap.Plugins?.LifeWidget as Partial<Plugin> | undefined;
  return p?.takeLaunch && p.addListener ? (p as Plugin) : null;
}

export function QuickLaunch() {
  const router = useRouter();
  const { t } = useI18n();
  useEffect(() => {
    const p = plugin();
    if (!p) return;
    let gone = false;
    const take = async () => {
      const { q } = await p.takeLaunch().catch(() => ({ q: undefined }));
      if (gone || !q) return;
      if (q === "water") {
        const s = await getSettings();
        await addWater(todayIn(s.timezone || DEFAULT_TZ), 1);
        vibrate("done");
        falconReact("water");
        toast("💧", t("quick.water"));
        router.push("/");
      } else if (q === "weight") {
        router.push("/weight");
      } else if (q === "breathe") {
        sessionStorage.setItem("seg-care", "mind");
        router.push("/care");
      }
    };
    void take();
    let sub: { remove(): void } | undefined;
    void p.addListener("quick", () => void take()).then((s) => {
      if (gone) s.remove();
      else sub = s;
    });
    return () => {
      gone = true;
      sub?.remove();
    };
  }, [router, t]);
  return null;
}
