import { describe, expect, it } from "vitest";
import { tokenFromLink } from "./authLink";

const verify =
  "https://inzpmviywztnhuvmxbor.supabase.co/auth/v1/verify?token=pkce_abc123&type=signup&redirect_to=https://life-habits.vercel.app";

describe("sign-in link", () => {
  it("reads the token and its kind", () => {
    expect(tokenFromLink(verify)).toEqual({ hash: "pkce_abc123", type: "signup" });
    expect(tokenFromLink(verify.replace("type=signup", "type=magiclink"))).toEqual({ hash: "pkce_abc123", type: "magiclink" });
  });

  it("copes with spaces, odd kinds and mail-app redirects", () => {
    expect(tokenFromLink(`  ${verify}\n`)?.hash).toBe("pkce_abc123");
    expect(tokenFromLink(verify.replace("type=signup", "type=weird"))?.type).toBe("email");
    const wrapped = `https://www.google.com/url?q=${encodeURIComponent(verify)}&sa=D`;
    expect(tokenFromLink(wrapped)).toEqual({ hash: "pkce_abc123", type: "signup" });
  });

  it("ignores things that aren't a sign-in link", () => {
    expect(tokenFromLink("123456")).toBeNull();
    expect(tokenFromLink("https://life-habits.vercel.app/settings")).toBeNull();
    expect(tokenFromLink("")).toBeNull();
  });
});
