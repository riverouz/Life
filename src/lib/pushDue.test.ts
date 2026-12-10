import { describe, expect, it } from "vitest";
import { allowedPushEndpoint, duePings, type DueHabit } from "../../supabase/functions/push-due/due";

const habit: DueHabit = {
  id: "walk",
  name: "Walk",
  emoji: "🚶",
  kind: "habit",
  startDay: "2026-12-01",
  remindAt: "12:00",
  frequency: "daily",
  everyN: 1,
  days: "0123456",
  archived: false,
};

// 12:10 in Baghdad is 09:10 UTC.
const noon = new Date("2026-12-10T09:10:00Z");

describe("duePings", () => {
  it("pings a habit in the hours after its time", () => {
    const pings = duePings({
      now: noon,
      timezone: "Asia/Baghdad",
      remindersEnabled: true,
      supplementsEnabled: false,
      habits: [habit],
      doneKeys: new Set(),
      sentKeys: new Set(),
    });
    expect(pings).toEqual([{ habitId: "walk", day: "2026-12-10", title: "🚶 Walk", tag: "life-walk-2026-12-10" }]);
  });

  it("stays quiet when the habit is already done or already pinged", () => {
    const base = {
      now: noon,
      timezone: "Asia/Baghdad",
      remindersEnabled: true,
      supplementsEnabled: false,
      habits: [habit],
      sentKeys: new Set<string>(),
    };
    expect(duePings({ ...base, doneKeys: new Set(["walk|2026-12-10"]) })).toEqual([]);
    expect(duePings({ ...base, doneKeys: new Set(), sentKeys: new Set(["walk|2026-12-10"]) })).toEqual([]);
  });

  it("does not ping a day that is not on the schedule", () => {
    const pings = duePings({
      now: noon,
      timezone: "Asia/Baghdad",
      remindersEnabled: true,
      supplementsEnabled: false,
      habits: [{ ...habit, frequency: "days", days: "1" }],
      doneKeys: new Set(),
      sentKeys: new Set(),
    });
    expect(pings).toEqual([]);
  });
});

describe("allowedPushEndpoint", () => {
  it("accepts the phone push services and refuses anything else", () => {
    expect(allowedPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(allowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(allowedPushEndpoint("https://example.com/hook")).toBe(false);
    expect(allowedPushEndpoint("http://web.push.apple.com/abc")).toBe(false);
  });
});
