"use client";
import { useEffect, useRef, useState } from "react";
import { installedAndroid } from "../appUpdate";
import { layerCount } from "../back";
import { isNativeApp } from "../healthBridge";
import { VAPID_PUBLIC_KEY } from "../push";
import { rpc } from "./client";
import { peekDuo, subscribeDuo } from "./store";

type Keys = { endpoint: string; p256dh: string; auth: string };
/** What the home screen widget shows: the partner's latest post and the days left. */
export type WidgetView = { paired: boolean; role: string; lang: string; night: boolean; wedding?: string; kind?: string; text?: string; face?: string; at?: string; photo?: string };
type PushPlugin = {
  register(o: { vapid: string }): Promise<Partial<Keys> & { state: "on" | "waiting" | "off"; granted: boolean }>;
  ask(): Promise<{ granted: boolean }>;
  /** Android's own page for Life's notifications. From build 16 on. */
  settings?(): Promise<void>;
  widget(v: WidgetView): Promise<void>;
  takeOpen(): Promise<{ go?: string }>;
  addListener(ev: "open", fn: () => void): Promise<{ remove(): void }>;
};
let bridge: PushPlugin | undefined;
/**
 * The Android app brings its own push receiver from build 15 on; a browser uses the web's.
 * Capacitor's plugin object answers to any name, `then` included, so a promise that hands it out
 * waits on it forever. What leaves here is a plain object with just these calls.
 */
export async function nativePush(): Promise<PushPlugin | null> {
  if (!isNativeApp()) return null;
  const { Capacitor, registerPlugin } = await import("@capacitor/core");
  if (!Capacitor.isPluginAvailable("DuoPush")) return null;
  if (!bridge) {
    const p = registerPlugin<PushPlugin>("DuoPush");
    bridge = {
      register: (o) => p.register(o),
      ask: () => p.ask(),
      ...((installedAndroid(navigator.userAgent) ?? 0) >= 16 ? { settings: () => p.settings!() } : {}),
      widget: (v) => p.widget(v),
      takeOpen: () => p.takeOpen(),
      addListener: (ev, fn) => p.addListener(ev, fn),
    };
  }
  return bridge;
}

const bytes = (b64: string) => Uint8Array.from(atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function address(): Promise<Keys | null> {
  const native = await nativePush();
  if (native) {
    for (let i = 0; i < 6; i++) {
      const r = await native.register({ vapid: VAPID_PUBLIC_KEY });
      if (r.state === "on" && r.endpoint && r.p256dh && r.auth) return { endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth };
      if (r.state === "off") return null;
      await new Promise((z) => setTimeout(z, 1500)); // Google answers a moment after the first ask
    }
    return null;
  }
  if (isNativeApp() || !("serviceWorker" in navigator) || !("PushManager" in window) || Notification.permission !== "granted") return null;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(VAPID_PUBLIC_KEY) }));
  const j = sub.toJSON();
  return j.endpoint && j.keys?.p256dh && j.keys.auth ? { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth } : null;
}

const safeGet = (k: string): string | null => {
  try { return localStorage.getItem(k); } catch { return null; }
};
const safeSet = (k: string, v: string): void => {
  try { localStorage.setItem(k, v); } catch {}
};

const KEPT = "life-duo-push";
/** Tells the server where this phone's pushes go. Quiet when nothing changed. */
export async function savePush(): Promise<boolean> {
  if (peekDuo().phase !== "paired") return false;
  const a = await address().catch(() => null);
  if (!a) return false;
  const key = `${peekDuo().me}|${a.endpoint}`;
  if (safeGet(KEPT) !== key) {
    await rpc("push_set", { p_endpoint: a.endpoint, p_p256dh: a.p256dh, p_auth: a.auth });
    safeSet(KEPT, key);
  }
  return true;
}

/** Whether pushes can be turned on here, whether they are, and the one tap that does it. */
export type AskPush = (byHand?: boolean) => Promise<"on" | "no" | "settings">;
export function usePush(): { can: boolean; on: boolean; ask: AskPush } {
  const [st, setSt] = useState({ can: false, on: false });
  useEffect(() => {
    let live = true;
    const look = async () => {
      if (peekDuo().phase !== "paired") return;
      const native = await nativePush();
      const can = !!native || (!isNativeApp() && "Notification" in window && "PushManager" in window && Notification.permission !== "denied");
      // The address is kept even before notifications are allowed: the widget refreshes on it too.
      const saved = can && (await savePush().catch(() => false));
      const on = saved && (!native || (await native.register({ vapid: VAPID_PUBLIC_KEY })).granted);
      if (live) setSt({ can, on });
    };
    void look();
    let was = peekDuo().phase;
    const off = subscribeDuo(() => {
      if (peekDuo().phase === was) return;
      was = peekDuo().phase;
      void look();
    });
    // Back from Android's settings, where it may have been switched.
    const back = () => document.visibilityState === "visible" && void look();
    document.addEventListener("visibilitychange", back);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", back);
      off();
    };
  }, []);
  return {
    ...st,
    ask: async (byHand = true) => {
      const native = await nativePush();
      const granted = native ? (await native.ask()).granted : (await Notification.requestPermission()) === "granted";
      if (!granted) {
        // Android asks twice at most and then stays silent, so the button leads to its settings.
        if (!byHand || !native?.settings || !safeGet(ASKED)) return "no";
        await native.settings().catch(() => {});
        return "settings";
      }
      const on = await savePush().catch(() => false);
      setSt({ can: true, on });
      return on ? "on" : "no";
    },
  };
}

const ASKED = "life-push-asked";
/** The first time the two are together on this phone, Android's own question comes by itself. */
export function useAskOnce({ can, on, ask }: ReturnType<typeof usePush>): void {
  const now = useRef(ask);
  useEffect(() => {
    now.current = ask;
  });
  useEffect(() => {
    if (!can || on || !isNativeApp() || safeGet(ASKED)) return;
    const id = setTimeout(() => {
      if (document.visibilityState !== "visible" || layerCount() > 0) return;
      safeSet(ASKED, "1");
      void now.current(false);
    }, 1800);
    return () => clearTimeout(id);
  }, [can, on]);
}
