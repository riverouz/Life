// Runs before every build. On Vercel it stamps the service worker with the commit, so each deploy is
// a new version that phones fetch by themselves. Elsewhere the file stays as it is.
import { readFileSync, writeFileSync } from "node:fs";

const sha = process.env.LIFE_VERSION_STAMP ?? (process.env.VERCEL ? process.env.VERCEL_GIT_COMMIT_SHA : "");
if (sha) {
  const file = "public/sw.js";
  const sw = readFileSync(file, "utf8");
  const next = sw.replace(/const VERSION = "([^"]*)";/, (_, v) => `const VERSION = "${v.split("-")[0]}-${sha.slice(0, 9)}";`);
  if (next === sw) throw new Error("sw.js has no VERSION line to stamp");
  writeFileSync(file, next);
}
