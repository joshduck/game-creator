import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";

const routes = (await readdir("dist", { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && f.name !== "sw.js")
  .map((f) => f.parentPath.slice(4) + "/" + f.name)
  .sort();
const hash = createHash("sha256");
for (const path of routes) hash.update(path).update(await readFile("dist" + path));
// Pages redirects /index.html to /. Browsers reject a redirected response
// when a service worker serves it for a navigation, even after a successful install.
const files = routes.map((path) => (path === "/index.html" ? "/" : path));
const worker = await readFile("scripts/service-worker.js", "utf8");
hash.update(JSON.stringify(files)).update(worker);
await writeFile(
  "dist/sw.js",
  `const version='game-studio-${hash.digest("hex").slice(0, 16)}'
const files=${JSON.stringify(files)}
${worker}`,
);
