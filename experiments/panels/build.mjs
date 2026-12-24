import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "vite";

// Build an independent site after the editor's offline manifest and the first lab.
const [dir, out, title] = process.argv.includes("--compare")
  ? ["compare", "dist/ux11", "Event studio"]
  : process.argv.includes("--player")
    ? ["player", "dist/ux10", "Player lab"]
    : process.argv.includes("--quest")
      ? ["quest", "dist/ux9", "Key Quest"]
      : process.argv.includes("--sheet")
        ? ["sheet", "dist/ux8", "Event sheets"]
        : process.argv.includes("--python")
          ? ["python", "dist/ux7", "Python playground"]
          : process.argv.includes("--flow")
            ? ["flow", "dist/ux6", "Game properties"]
            : process.argv.includes("--shelf")
              ? ["shelf", "dist/ux5", "Tool menus"]
              : process.argv.includes("--add")
                ? ["add", "dist/ux4", "Quick add"]
                : process.argv.includes("--map")
                  ? ["map", "dist/ux3", "Map tools"]
                  : ["panels", "dist/ux2", "The inspector"];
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
        if (
          ["quest", "player", "compare"].includes(dir) &&
          id === "./events.py?raw" &&
          importer?.endsWith("/src/python/sandbox.ts")
        )
          return fileURLToPath(new URL("../quest/quest.py", import.meta.url)) + "?raw";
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
<title>Studio Lab · ${title}</title><link rel="icon" href="data:,">
<style>${css}</style></head><body><div id="root"></div>
<script>${code.replace(/<\/script/gi, "<\\/script")}</script>
<template id="notices">${[...notices, license].join("\n").replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</template></body></html>`;
await mkdir(out, { recursive: true });
await writeFile(out + "/index.html", html);
