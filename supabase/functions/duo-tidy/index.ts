import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Removes the photo files the database says nobody can open any more. Only the database
// calls it, with the same secret as the pushes, and it takes no names from the caller.
Deno.serve(async (req: Request) => {
  const answer = (status: number, gone = 0) =>
    new Response(JSON.stringify({ gone }), { status, headers: { "content-type": "application/json" } });
  const secret = req.headers.get("x-cron-secret") ?? "";
  if (req.method !== "POST" || !secret) return answer(401);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: found, error } = await sb.rpc("push_secrets", { p_secret: secret });
  if (error || !(Array.isArray(found) ? found[0] : found)?.vapid_public) return answer(401);
  const lost = await sb.rpc("duo_photos_lost");
  if (lost.error) return answer(500);
  const names = (lost.data ?? []) as string[];
  if (!names.length) return answer(200);
  const done = await sb.storage.from("duo-photos").remove(names);
  return done.error ? answer(500) : answer(200, done.data?.length ?? 0);
});
