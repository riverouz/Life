import { describe, expect, it } from "vitest";
import { androidUpdateWaiting, installedAndroid } from "./appUpdate";

const chrome = "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36";

describe("Android app version", () => {
  it("reads the build from the user agent", () => {
    expect(installedAndroid(chrome)).toBeNull();
    expect(installedAndroid(`${chrome} LifeAndroid`)).toBe(5);
    expect(installedAndroid(`${chrome} LifeAndroid/12`)).toBe(12);
  });

  it("offers an update only to an older app", () => {
    expect(androidUpdateWaiting(chrome, 7)).toBe(false);
    expect(androidUpdateWaiting(`${chrome} LifeAndroid`, 7)).toBe(true);
    expect(androidUpdateWaiting(`${chrome} LifeAndroid/6`, 7)).toBe(true);
    expect(androidUpdateWaiting(`${chrome} LifeAndroid/7`, 7)).toBe(false);
    expect(androidUpdateWaiting(`${chrome} LifeAndroid/8`, 7)).toBe(false);
  });
});
