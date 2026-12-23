import { beforeAll, describe, expect, it } from "vitest";

/** Capacitor as the Android shell sets it up: the plugin list is there before any script runs. */
beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.androidBridge = { postMessage() {} };
  g.Capacitor = {
    PluginHeaders: [{ name: "DuoPush", methods: [{ name: "register", rtype: "promise" }, { name: "takeOpen", rtype: "promise" }] }],
    nativePromise: async (_plugin: string, method: string) => (method === "register" ? { state: "waiting", granted: false } : {}),
    nativeCallback() {},
    isNativePlatform: () => true,
  };
});

describe("the phone's push plugin", () => {
  it("can be awaited and called", async () => {
    const { nativePush } = await import("./usePush");
    const p = await Promise.race([nativePush(), new Promise<"stuck">((r) => setTimeout(() => r("stuck"), 1000))]);
    expect(p).not.toBe("stuck");
    expect(await (p as { register(o: object): Promise<unknown> }).register({ vapid: "x" })).toEqual({ state: "waiting", granted: false });
  });
});
