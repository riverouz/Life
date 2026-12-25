import { expect, test } from "vitest";
import { staleKeys } from "./dates";

test("old day notes are tidied away, everything else stays", () => {
  const keys = ["life-water-2026-01-01-12", "life-checkin-2026-01-02", "life-mission:2026-01-03", "life-water-2026-03-01-3", "life-place", "life-fate:2026-01-01", "life-backup-2026-01-01.json", "life-duo-auth", "theme-v4"];
  expect(staleKeys(keys, "2026-02-01")).toEqual(["life-water-2026-01-01-12", "life-checkin-2026-01-02", "life-mission:2026-01-03"]);
});
