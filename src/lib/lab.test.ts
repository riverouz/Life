import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Nothing builds this file, so a broken one would go out unseen (it did once, with a merge half done).
it("the sample phones' script can be read", () => {
  expect(() => new Function(readFileSync("public/lab.js", "utf8"))).not.toThrow();
});
