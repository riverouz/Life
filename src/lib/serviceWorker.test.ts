import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("service worker", () => {
  it("keeps every screen for offline use", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    const pages = JSON.parse(sw.match(/const PAGES = (\[[^\]]*\]);/)![1]) as string[];
    const routes = ["/", ...readdirSync("src/app", { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(`src/app/${d.name}/page.tsx`))
      .map((d) => `/${d.name}`)];
    expect([...pages].sort()).toEqual(routes.sort());
  });

  it("also keeps the share page and the fonts named in the stylesheets", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toContain("/w.html");
    expect(sw).toContain("static\\/media");
  });
});
