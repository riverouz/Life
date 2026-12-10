import appVersion from "../../app-version.json";

/** Newest Android shell. Bumped in app-version.json together with any native change. */
export const LATEST_ANDROID: number = appVersion.android;

export const ANDROID_RELEASES_URL = "https://github.com/riverouz/Life/releases/latest";

/**
 * Which Android build this page runs in, from the user agent the shell appends
 * ("LifeAndroid/6"); null in a plain browser. Build 5 predates the number.
 */
export function installedAndroid(ua: string): number | null {
  const m = /\bLifeAndroid(?:\/(\d+))?/.exec(ua);
  if (!m) return null;
  return m[1] ? Number(m[1]) : 5;
}

export function androidUpdateWaiting(ua: string, latest = LATEST_ANDROID): boolean {
  const v = installedAndroid(ua);
  return v != null && v < latest;
}
