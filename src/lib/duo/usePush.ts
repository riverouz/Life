"use client";
import { useEffect, useState } from "react";
import { isNativeApp } from "../healthBridge";
import { VAPID_PUBLIC_KEY } from "../push";
import { rpc } from "./client";
import { peekDuo, subscribeDuo } from "./store";

type Keys = { endpoint: string; p256dh: string; auth: string };
type PushPlugin = { register(o: { vapid: string }): Promise<Partial<Keys> & { state: "on" | "waiting" | "off" }>; ask(): Promise<{ granted: boolean }> };
/** The Android app brings its own push receiver from build 15 on; a browser uses the web's. */
export async function nativePush(): Promise<PushPlugin | null> {
  if (!isNativeApp()) return null;
  const { Capacitor, registerPlugin } = await import("@capacitor/core");
  return Capacitor.isPluginAvailable("DuoPush") ? registerPlugin<PushPlugin>("DuoPush") : null;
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

const KEPT = "life-duo-push";
/** Tells the server where this phone's pushes go. Quiet when nothing changed. */
export async function savePush(): Promise<boolean> {
  if (peekDuo().phase !== "paired") return false;
  const a = await address().catch(() => null);
  if (!a) return false;
  const key = `${peekDuo().me}|${a.endpoint}`;
  if (localStorage.getItem(KEPT) !== key) {
    await rpc("push_set", { p_endpoint: a.endpoint, p_p256dh: a.p256dh, p_auth: a.auth });
    localStorage.setItem(KEPT, key);
  }
  return true;
}

/** Whether pushes can be turned on here, whether they are, and the one tap that does it. */
export function usePush(): { can: boolean; on: boolean; ask: () => Promise<void> } {
  const [st, setSt] = useState({ can: false, on: false });
  useEffect(() => {
    let live = true;
    const look = async () => {
      if (peekDuo().phase !== "paired") return;
      const native = await nativePush();
      const can = !!native || (!isNativeApp() && "Notification" in window && "PushManager" in window && Notification.permission !== "denied");
      const on = can && (await savePush().catch(() => false));
      if (live) setSt({ can, on });
    };
    void look();
    let was = peekDuo().phase;
    const off = subscribeDuo(() => {
      if (peekDuo().phase === was) return;
      was = peekDuo().phase;
      void look();
    });
    return () => {
      live = false;
      off();
    };
  }, []);
  return {
    ...st,
    ask: async () => {
      const native = await nativePush();
      const granted = native ? (await native.ask()).granted : (await Notification.requestPermission()) === "granted";
      if (granted) setSt({ can: true, on: await savePush().catch(() => false) });
    },
  };
}
