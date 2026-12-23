import type { CapacitorConfig } from "@capacitor/cli";
import appVersion from "./app-version.json";

/**
 * The Android app is a thin shell around the live site, so every Vercel deploy
 * reaches the phone without a reinstall. Only native changes (a new Health
 * Connect permission, a plugin, a Capacitor upgrade) need a new APK.
 */
const config: CapacitorConfig = {
  appId: "app.lifehabits",
  appName: "Life",
  // Only the offline fallback lives in the APK; the app itself comes from server.url.
  webDir: "native/www",
  server: {
    // LIFE_SITE is only for the emulator check (.github/workflows/phone.yml).
    url: process.env.LIFE_SITE || "https://life-habits.vercel.app",
    cleartext: !!process.env.LIFE_SITE,
    // First launch with no signal (before the service worker has cached anything).
    errorPath: "offline.html",
  },
  android: {
    backgroundColor: "#d8ecfb",
    // Lets the site tell it's inside the app (before the Capacitor bridge is ready)
    // and which build it is, so it can offer a newer one.
    appendUserAgent: `LifeAndroid/${appVersion.android}`,
  },
};

export default config;
