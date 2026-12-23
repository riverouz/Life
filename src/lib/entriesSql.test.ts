import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ENTRIES_SQL } from "./entriesSql";

describe("the copyable database update", () => {
  it("matches the migration file", () => {
    expect(ENTRIES_SQL).toBe(readFileSync("supabase/migrations/20261216000000_entries.sql", "utf8"));
  });

  it("takes every kind of entry the app writes", () => {
    const rule = new RegExp(ENTRIES_SQL.match(/kind ~ '([^']+)'/)![1]);
    const kinds = new Set<string>();
    for (const f of readdirSync("src", { recursive: true, encoding: "utf8" })) {
      if (!/\.tsx?$/.test(f) || /\.test\./.test(f)) continue;
      const code = readFileSync(`src/${f}`, "utf8");
      if (!/putEntry|Entries|entriesOn/.test(code)) continue;
      for (const m of code.matchAll(/(?:kind: |_KIND = |listEntries\(|entriesOn\(|useEntries\()"([^"]+)"/g)) kinds.add(m[1]);
    }
    expect(kinds).toContain("mealName");
    expect([...kinds].filter((k) => !rule.test(k))).toEqual([]);
  });
});
