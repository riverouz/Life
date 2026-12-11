/** Helpers for the error screens: say what broke, and reload from a clean slate. */

/** Which build is running, so a screenshot tells stale from fresh. */
export const BUILD = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? "dev").slice(0, 7);

/** The cause in one short line (name, message, two stack frames), for small print. */
export function describe(error: unknown): string {
  if (error instanceof Error) {
    const where = (error.stack ?? "")
      .split("\n")
      .slice(1, 3)
      .map((l) => l.trim().replace(/https?:\/\/[^/]+/g, ""))
      .join(" ");
    const digest = "digest" in error && error.digest ? ` (${String(error.digest)})` : "";
    return `${error.name}: ${error.message}${digest} ${where}`.slice(0, 300);
  }
  return String(error).slice(0, 300);
}

/**
 * Drops the service worker and its cached pages and scripts, then opens Today fresh.
 * Entries live in IndexedDB, which this never touches.
 */
export async function hardReload() {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
    if (typeof caches !== "undefined") {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("life-")).map((k) => caches.delete(k)));
    }
  } catch {
    // Reload anyway.
  }
  window.location.replace("/");
}
