// A pass that lets one phone's notification answer in its owner's name for a week. It is signed with
// the service key, so only the server can make or check one. duo-push has a copy of this file.
const enc = new TextEncoder();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WEEK = 7 * 86400;

async function sign(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(`life-reply:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return btoa(String.fromCharCode(...mac)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function makeToken(user: string, secret: string, now = Date.now()): Promise<string> {
  const data = `${user}.${Math.floor(now / 1000) + WEEK}`;
  return `${data}.${await sign(data, secret)}`;
}

/** Whose pass this is, or null if it is forged, broken or too old. */
export async function readToken(token: unknown, secret: string, now = Date.now()): Promise<string | null> {
  if (typeof token !== "string" || token.length > 200) return null;
  const [user, until, mac, more] = token.split(".");
  if (more !== undefined || !mac || !UUID.test(user) || !/^\d{1,12}$/.test(until ?? "") || Number(until) * 1000 < now) return null;
  const want = await sign(`${user}.${until}`, secret);
  let off = want.length ^ mac.length;
  for (let i = 0; i < want.length; i++) off |= want.charCodeAt(i) ^ mac.charCodeAt(i);
  return off === 0 ? user : null;
}
