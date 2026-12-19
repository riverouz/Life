import appVersion from "../../app-version.json";

/** Newest Android shell. Bumped in app-version.json together with any native change. */
export const LATEST_ANDROID: number = appVersion.android;

/** The newest install, served by the site itself so the Update button can fetch it. */
export const APK_PATH = "/life.apk";
/** Which build the site serves at APK_PATH: {"version": N}. */
export const APK_INFO_PATH = "/life-apk.json";
/** The first build with the in-app Update button (the LifeUpdate plugin). */
export const UPDATER_FROM = 14;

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

/** The build the site serves, or null when it can't tell. */
export function servedVersion(json: unknown): number | null {
  const v = (json as { version?: unknown } | null)?.version;
  return typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;
}

/** Offer the button only when the site serves a build newer than the one on the phone. */
export function updateReady(installed: number | null, served: number | null): boolean {
  return installed != null && served != null && served > installed;
}
