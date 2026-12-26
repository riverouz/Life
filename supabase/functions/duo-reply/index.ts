import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { readToken } from "./token.ts";

// Sends a chat message typed into a notification, without Life being opened. The phone has no
// sign-in of its own there, so it shows the pass that came inside the notification.
const answer = (status: number) =>
  new Response(JSON.stringify({ ok: status === 200 }), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return answer(405);
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return answer(500);
  const { token, id, text } = await req.json().catch(() => ({}));
  const user = await readToken(token, key);
  if (!user) return answer(403);
  const body = typeof text === "string" ? text.trim() : "";
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id) || !body || body.length > 2000) return answer(400);
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await sb.rpc("duo_reply_as", { p_user: user, p_id: id, p_text: body });
  if (error) console.error("reply failed", error.code);
  return answer(error ? 500 : 200);
});
