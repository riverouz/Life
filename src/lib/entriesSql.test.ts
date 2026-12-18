import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ENTRIES_SQL } from "./entriesSql";

describe("the copyable database update", () => {
  it("matches the migration file", () => {
    expect(ENTRIES_SQL).toBe(readFileSync("supabase/migrations/20261216000000_entries.sql", "utf8"));
  });
});
