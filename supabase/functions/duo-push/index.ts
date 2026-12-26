import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { makeToken } from "./token.ts";
import { place, words } from "./words.ts";

// Sends one ping from the database to the partner's phones. Only the database calls it,
// with the same secret the habit reminders use. The web-push keys stay in Vault.
Deno.serve(async (req: Request) => {
  const answer = (status: number, sent = 0) =>
    new Response(JSON.stringify({ sent }), { status, headers: { "content-type": "application/json" } });
  if (req.method !== "POST") return answer(405);
  const secret = req.headers.get("x-cron-secret") ?? "";
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key || !secret) return answer(401);
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: found, error } = await sb.rpc("push_secrets", { p_secret: secret });
  const keys = Array.isArray(found) ? found[0] : found;
  if (error || !keys?.vapid_public || !keys?.vapid_private) return answer(401);

  const { id } = await req.json().catch(() => ({ id: null }));
  if (typeof id !== "string") return answer(400);
  const { data: ping } = await sb.rpc("duo_ping_take", { p_id: id });
  if (!ping?.targets?.length) return answer(200);

  let photo: string | undefined;
  if (ping.photo) {
    // One hour is enough for the widget to fetch it once and keep its own copy.
    const signed = await sb.storage.from("duo-photos").createSignedUrl(ping.photo, 3600);
    photo = signed.data?.signedUrl;
  }
  const { title, body } = words(ping);
  const tag = ["text", "photo", "sticker", "voice", "todo", "workout"].includes(ping.kind) ? "duo-chat" : ping.kind === "nudge" ? "duo-nudge" : `duo-${ping.kind}-${ping.ref ?? ""}`;
  // What lets the Reply button under a chat notification send without opening Life.
  const reply = tag === "duo-chat" && ping.to ? await makeToken(ping.to, key) : undefined;
  const message = JSON.stringify({
    title, body, photo, kind: ping.kind, ref: ping.ref, at: ping.at,
    role: ping.role, face: ping.info?.face, text: ping.body ?? undefined, lang: ping.lang,
    tag, reply, replyUrl: reply ? `${url}/functions/v1/duo-reply` : undefined,
    url: place(ping.kind, ping.ref, ping.info?.game, ping.info),
  });
  webpush.setVapidDetails(url, keys.vapid_public, keys.vapid_private);
  let sent = 0;
  await Promise.all(ping.targets.map(async (t: { endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, message, { TTL: 86400, urgency: "high" });
      sent += 1;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await sb.rpc("duo_push_dead", { p_endpoint: t.endpoint });
      else console.error("push failed", status ?? "no answer");
    }
  }));
  return answer(200, sent);
});
