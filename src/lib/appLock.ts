import { normalizeNum } from "./num";

const PIN_KEY = "life.pin.v1";

type StoredPin = { salt: string; hash: string; scope: "app" | "vault" };

/** Extracts up to 4 ASCII digits from Western, Arabic-Indic, or Persian PIN input. */
export function normalizePinDigits(raw: string): string {
  return normalizeNum(raw).replace(/\D/g, "").slice(0, 4);
}

const toHex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

async function hashPin(pin: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${pin}`);
  const buf = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return toHex(new Uint8Array(buf));
}

export async function enablePin(pin: string, scope: "app" | "vault" = "app"): Promise<boolean> {
  const clean = normalizePinDigits(pin);
  if (!/^\d{4}$/.test(clean)) throw new Error("PIN must be 4 digits");
  const salt = toHex(globalThis.crypto.getRandomValues(new Uint8Array(12)));
  const hash = await hashPin(clean, salt);
  try {
    localStorage.setItem(PIN_KEY, JSON.stringify({ salt, hash, scope } satisfies StoredPin));
    return true;
  } catch {
    return false;
  }
}

export function getPinConfig(): StoredPin | null {
  try {
    const raw = localStorage.getItem(PIN_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as StoredPin;
    return p?.salt && p?.hash ? p : null;
  } catch {
    return null;
  }
}

export const isPinEnabled = (): boolean => getPinConfig() !== null;

export async function verifyPin(pin: string): Promise<boolean> {
  const cfg = getPinConfig();
  if (!cfg) return true;
  const clean = normalizePinDigits(pin);
  if (clean.length !== 4) return false;
  return (await hashPin(clean, cfg.salt)) === cfg.hash;
}

export function clearPin(): void {
  try { localStorage.removeItem(PIN_KEY); } catch {}
}
