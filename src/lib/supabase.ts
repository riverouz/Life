import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Public project address and publishable key for the Life project in Retail App.
// A publishable key is meant to ship in the app. Row access is still owner-only.
const LIFE_URL = "https://inzpmviywztnhuvmxbor.supabase.co";
const LIFE_PUBLISHABLE_KEY = "sb_publishable_brsmzgaBxRonCZrd8XV5zQ_Thy2uFUq";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || LIFE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  LIFE_PUBLISHABLE_KEY;

let client: SupabaseClient | null | undefined;

/** null when Supabase isn't configured: the app then runs local-only. */
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  if (!url || !key || typeof window === "undefined") return (client = null);
  return (client = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  }));
}
