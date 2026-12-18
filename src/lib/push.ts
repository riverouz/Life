import { loadSupabase } from "./supabase";

/** Public half of the closed-app ping key. The private half stays in the Life project's vault. */
export const VAPID_PUBLIC_KEY = "BJGfWjat0ZZqKQxmvAp0VfIpnuvrAlPHYPxOAru2cap5cIJ4owkyELC7FP_MoiyRChZO3dCIaM_eg6IfCF9O5ZI";

function urlBase64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Save this phone's push token on the signed-in account. No-op until sign-in and a service worker. */
export async function savePushSubscription(): Promise<void> {
  const sb = await loadSupabase();
  if (!sb || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
  const { data } = await sb.auth.getSession();
  if (!data.session) return;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToBytes(VAPID_PUBLIC_KEY),
    });
  }
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return;
  await sb.from("push_subscriptions").upsert(
    { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth },
    { onConflict: "user_id,endpoint" },
  );
}
