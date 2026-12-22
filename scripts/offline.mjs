import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";

const routes = (await readdir("dist", { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && f.name !== "sw.js")
  .map((f) => f.parentPath.slice(4) + "/" + f.name)
  .sort();
// Pages redirects /index.html to /. Always cache the canonical navigation URL.
// Bind each URL to the bytes of this build, including the unversioned homepage.
const files = {};
for (const path of routes) {
  const digest = createHash("sha256")
    .update(await readFile("dist" + path))
    .digest("base64");
  files[path === "/index.html" ? "/" : path] = "sha256-" + digest;
}
const worker = await readFile("scripts/service-worker.js", "utf8");
const hash = createHash("sha256").update(JSON.stringify(files)).update(worker);
await writeFile(
  "dist/sw.js",
  `const version='game-studio-${hash.digest("hex").slice(0, 16)}'
const files=${JSON.stringify(files)}
${worker}`,
);
