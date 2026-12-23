import type { SupabaseClient } from "@supabase/supabase-js";

// Public project address and publishable key for the Life project in Retail App.
// A publishable key is meant to ship in the app. Row access is still owner-only.
const LIFE_URL = "https://inzpmviywztnhuvmxbor.supabase.co";
const LIFE_PUBLISHABLE_KEY = "sb_publishable_brsmzgaBxRonCZrd8XV5zQ_Thy2uFUq";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || LIFE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  LIFE_PUBLISHABLE_KEY;

export const SUPABASE_URL = url;
export const SUPABASE_KEY = key;

/** Whether sync can be set up at all; known without loading the client. */
export const supabaseConfigured = Boolean(url && key);

let client: Promise<SupabaseClient | null> | undefined;

/**
 * The Supabase client, loaded on first use. It's a big library and the app runs
 * from the phone first, so it stays out of the first screen. null when not configured.
 */
export function loadSupabase(): Promise<SupabaseClient | null> {
  if (client) return client;
  if (!supabaseConfigured || typeof window === "undefined") return (client = Promise.resolve(null));
  return (client = import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    }),
  ));
}
