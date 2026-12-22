import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";

// Library mode embeds the two WASM binaries. Keep this player free of the
// project database, editor components and dynamic imports so file: works.
const [result] = await build({
  configFile: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  publicDir: false,
  logLevel: "error",
  build: {
    write: false,
    license: { fileName: "licenses.md" },
    lib: { entry: "src/runtime/standalone.tsx", name: "StudioPlayer", formats: ["iife"] },
  },
});
const js = result.output.find((x) => x.type === "chunk").code;
const css = result.output.find((x) => x.fileName.endsWith(".css")).source;
const notices = result.output.find((x) => x.fileName === "licenses.md")?.source ?? "";
const mp = await readFile("public/micropython-license.txt", "utf8");
await mkdir("public/bin", { recursive: true });
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Game Studio</title>
<style>${css}</style>
<body style="margin:0"><div id="root"></div>
<script type="application/json" id="project">GAME_DATA</script>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
<details><summary>Licenses</summary><pre>${(notices + "\\n" + mp).replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</pre></details>
</body></html>`;
await writeFile("public/bin/player.txt", html);
