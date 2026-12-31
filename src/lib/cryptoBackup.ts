const enc = new TextEncoder();
const dec = new TextDecoder();

const toB64 = (buf: Uint8Array): string => {
  let bin = "";
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
  return btoa(bin);
};
const fromB64 = (b64: string): Uint8Array => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

async function deriveKey(passphrase: string, salt: Uint8Array, usage: KeyUsage[]): Promise<CryptoKey> {
  const base = await globalThis.crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return globalThis.crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: 120_000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    usage,
  );
}

export type EncryptedPayload = { v: 1; alg: "AES-GCM"; salt: string; iv: string; data: string };

export async function encryptBackup(plainJson: string, passphrase: string): Promise<string> {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, ["encrypt"]);
  const cipher = new Uint8Array(await globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, enc.encode(plainJson)));
  const payload: EncryptedPayload = { v: 1, alg: "AES-GCM", salt: toB64(salt), iv: toB64(iv), data: toB64(cipher) };
  return JSON.stringify(payload);
}

export async function decryptBackup(raw: string, passphrase: string): Promise<string> {
  if (typeof raw !== "string") throw new Error("Invalid backup format");
  let p: EncryptedPayload;
  let saltBytes: Uint8Array;
  let ivBytes: Uint8Array;
  let cipherBytes: Uint8Array;
  try {
    p = JSON.parse(raw) as EncryptedPayload;
    if (p?.v !== 1 || p?.alg !== "AES-GCM" || typeof p.salt !== "string" || typeof p.iv !== "string" || typeof p.data !== "string") {
      throw new Error("Invalid backup format");
    }
    saltBytes = fromB64(p.salt);
    ivBytes = fromB64(p.iv);
    cipherBytes = fromB64(p.data);
  } catch {
    throw new Error("Invalid backup format");
  }
  if (saltBytes.length !== 16 || ivBytes.length !== 12 || !cipherBytes.length) {
    throw new Error("Invalid backup format");
  }
  const key = await deriveKey(passphrase, saltBytes, ["decrypt"]);
  const plain = await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv: ivBytes as BufferSource }, key, cipherBytes as BufferSource);
  return dec.decode(plain);
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Builds a clean offline self-contained HTML keepsake memory archive. */
export function buildMemoryArchiveHtml(input: { title: string; date: string; summary: string; notes: { day: string; text: string }[] }): string {
  const items = input.notes.map((n) => `<article dir="auto"><small dir="ltr">${esc(n.day)}</small><p dir="auto">${esc(n.text)}</p></article>`).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(input.title)}</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;background:#fffaf0;color:#1b2445;max-width:680px;margin:0 auto;padding:28px 18px;line-height:1.55}
h1{margin:0 0 6px;font-size:28px}
.sub{color:#667085;margin-bottom:24px}
article{background:#fff;border:1px solid #e7decb;border-radius:16px;padding:14px 16px;margin-bottom:12px}
small{color:#667085;font-weight:700}
p{margin:6px 0 0;white-space:pre-wrap}
</style>
</head>
<body>
<h1 dir="auto">${esc(input.title)}</h1>
<p class="sub" dir="auto">${esc(input.date)} · ${esc(input.summary)}</p>
${items || "<p>No kept notes yet.</p>"}
</body>
</html>`;
}
