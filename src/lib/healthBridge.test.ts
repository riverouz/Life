import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";

// Health Connect stands in through the same fake the browser tests use.
const end = new Date(Date.now() - 3 * 3600_000).toISOString();
const night = { startDate: new Date(Date.parse(end) - 450 * 60_000).toISOString(), endDate: end, value: 450 };
let sleepSamples: unknown[] = [];
let sleepFails = false;
(globalThis as unknown as { window: unknown }).window = {
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
  __lifeHealthFake: {
    isAvailable: async () => ({ available: true }),
    requestAuthorization: async () => ({ readAuthorized: ["sleep", "steps"], readDenied: [] }),
    checkAuthorization: async () => ({ readAuthorized: ["sleep"], readDenied: ["steps"] }),
    readSamples: async ({ dataType }: { dataType: string }) => {
      if (dataType === "sleep" && sleepFails) throw new Error("no permission");
      return { samples: dataType === "sleep" ? sleepSamples : [] };
    },
    queryWorkouts: async () => ({ workouts: [] }),
    queryAggregated: async () => ({ samples: [] }),
  },
};

describe("reading sleep from Health Connect", () => {
  it("keeps what the last read found, so Today can say why last night is missing", async () => {
    const { connectHealth, initHealth, peekHealth, syncHealth } = await import("./healthBridge");
    await initHealth("Asia/Baghdad");
    sleepSamples = [night];
    expect(await connectHealth("Asia/Baghdad")).toBe(true);
    expect(peekHealth().sleepSeen).toEqual({ sessions: 1, latestEnd: end, error: null });
    // Permissions are checked again on every read, not only when connecting.
    expect(peekHealth().denied).toEqual(["workouts", "steps", "weight", "restingHeartRate"]);

    sleepFails = true;
    await syncHealth("Asia/Baghdad", { force: true });
    expect(peekHealth().sleepSeen).toEqual({ sessions: 0, latestEnd: null, error: "no permission" });
    expect(peekHealth().connected).toBe(true);
  });
});
