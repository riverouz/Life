import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Makes an account for one phone, so neither of the two needs an email or a password.
// The first phone comes with no code; the second must hold a live pairing code.
// The database counts new phones and wrong codes and says "busy" when there are too many.

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json", "cache-control": "no-store" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let code: string | null = null;
  try {
    const body = await req.json();
    if (typeof body?.code === "string") code = body.code.slice(0, 20);
  } catch { /* no body: the first phone */ }

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const gate = await sb.rpc("duo_may_enter", { p_code: code });
  if (gate.error) return json({ error: "down" }, 500);
  if (gate.data !== "ok") return json({ error: gate.data }, gate.data === "wrong" ? 403 : 429);

  const email = `${crypto.randomUUID()}@phone.life-habits.app`;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const password = btoa(String.fromCharCode(...bytes));
  const made = await sb.auth.admin.createUser({ email, password, email_confirm: true });
  if (made.error) return json({ error: "down" }, 500);
  return json({ email, password });
});
