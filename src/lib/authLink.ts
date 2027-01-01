import type { EmailOtpType } from "@supabase/supabase-js";

const TYPES: EmailOtpType[] = ["signup", "magiclink", "email", "invite", "recovery", "email_change"];

/**
 * The sign-in email may carry a link instead of a 6-digit code. Its `token` is a
 * one-time token hash the app can verify itself, so pasting the link signs in
 * right here (in the Android app too) instead of in whatever browser opens it.
 * Also unwraps redirect links some mail apps put around it (google.com/url?q=…).
 */
export function tokenFromLink(text: string, depth = 0): { hash: string; type: EmailOtpType } | null {
  const found = /https?:\/\/\S+/.exec(text.trim());
  if (!found) return null;
  const rawUrl = found[0].replace(/[)>.,;'"\]}]+$/, "");
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  const hash = url.searchParams.get("token_hash") ?? url.searchParams.get("token");
  if (hash) {
    const type = url.searchParams.get("type") as EmailOtpType | null;
    return { hash, type: type && TYPES.includes(type) ? type : "email" };
  }
  const inner = url.searchParams.get("q") ?? url.searchParams.get("url");
  return inner && depth < 2 ? tokenFromLink(inner, depth + 1) : null;
}
