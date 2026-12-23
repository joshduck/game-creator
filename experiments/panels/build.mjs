import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "vite";

// Build an independent site after the editor's offline manifest and the first lab.
const shelf = process.argv.includes("--shelf");
const add = process.argv.includes("--add");
const maps = process.argv.includes("--map");
const dir = shelf ? "shelf" : add ? "add" : maps ? "map" : "panels";
const out = shelf ? "dist/ux5" : add ? "dist/ux4" : maps ? "dist/ux3" : "dist/ux2";
const [result] = await build({
  configFile: false,
  publicDir: false,
  logLevel: "error",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "import.meta.env.PANEL_LAB": "true",
  },
  plugins: [
    {
      name: "panel-lab",
      enforce: "pre",
      resolveId(id, importer) {
        if (id === "idb" && importer?.endsWith("/src/editor/storage.ts"))
          return fileURLToPath(new URL("../" + dir + "/database.ts", import.meta.url));
        if (id === "./audio" && importer?.endsWith("/src/runtime/Player.tsx"))
          return fileURLToPath(new URL("../ux/audio.ts", import.meta.url));
      },
    },
  ],
  build: {
    write: false,
    license: { fileName: "licenses.md" },
    lib: { entry: "experiments/" + dir + "/main.tsx", name: "PanelLab", formats: ["iife"] },
  },
});
const code = result.output.find((f) => f.type === "chunk").code;
const css = result.output.find((f) => f.fileName.endsWith(".css")).source;
const license = result.output.find((f) => f.fileName === "licenses.md")?.source ?? "";
const notices = await Promise.all(
  ["public/micropython-license.txt", "node_modules/@fontsource-variable/dm-sans/LICENSE"].map((f) =>
    readFile(f, "utf8"),
  ),
);
const html = `<!doctype html><html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Studio Lab · ${shelf ? "Tool menus" : add ? "Quick add" : maps ? "Map tools" : "The inspector"}</title><link rel="icon" href="data:,">
<style>${css}</style></head><body><div id="root"></div>
<script>${code.replace(/<\/script/gi, "<\\/script")}</script>
<template id="notices">${[...notices, license].join("\n").replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</template></body></html>`;
await mkdir(out, { recursive: true });
await writeFile(out + "/index.html", html);
