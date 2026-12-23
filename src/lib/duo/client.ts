import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "../supabase";

/**
 * The two-person side has its own sign-in, apart from the email backup in Settings.
 * That way pairing never starts copying one phone's health entries to the server.
 */
let client: Promise<SupabaseClient> | undefined;
export function duoClient(): Promise<SupabaseClient> {
  return (client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "life-duo-auth" },
      realtime: { params: { eventsPerSecond: 20 } },
    }),
  ).catch((e) => {
    client = undefined; // no signal while loading it: the next one asks again
    throw e;
  }));
}

/** This phone has signed in before, even if it can't reach the server to renew that right now. */
export function signedInBefore(): boolean {
  try {
    return !!localStorage.getItem("life-duo-auth");
  } catch {
    return false;
  }
}

export class DuoError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** Codes the screens have words for; anything else reads as "couldn't reach the server". */
const KNOWN = ["wrong", "busy", "wrong_code", "already_paired", "not_paired", "bad_day", "duel_running", "too_many", "alone", "gone"];
export function codeOf(error: unknown): string {
  const m = (error as { message?: string })?.message ?? "";
  const known = KNOWN.find((k) => m === k);
  if (known) return known;
  // The database answered and said no: trying again won't change that. Anything else is worth another try.
  return /^(P0001|2[23]\w{3})$/.test((error as { code?: string })?.code ?? "") ? "refused" : "offline";
}

/** Signs this phone in, making its account the first time. */
export async function phoneAccount(code: string | null): Promise<string> {
  const sb = await duoClient();
  const { data } = await sb.auth.getSession();
  if (data.session) return data.session.user.id;
  const res = await fetch(`${SUPABASE_URL}/functions/v1/duo-phone`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: SUPABASE_KEY },
    body: JSON.stringify(code ? { code } : {}),
  }).catch(() => null);
  if (!res) throw new DuoError("offline");
  const made = (await res.json().catch(() => null)) as { email?: string; password?: string; error?: string } | null;
  if (!res.ok || !made?.email || !made.password) throw new DuoError(made?.error === "wrong" || made?.error === "busy" ? made.error : "offline");
  const signed = await sb.auth.signInWithPassword({ email: made.email, password: made.password });
  if (signed.error || !signed.data.user) throw new DuoError("offline");
  return signed.data.user.id;
}

export async function rpc<T = void>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const sb = await duoClient();
  const { data, error } = await sb.rpc(`duo_${fn}`, args);
  if (error) throw new DuoError(codeOf(error));
  return data as T;
}
