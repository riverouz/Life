import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null | undefined;

/** null when Supabase isn't configured: the app then runs local-only. */
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  if (!url || !key || typeof window === "undefined") return (client = null);
  return (client = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  }));
}
