import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "vite";

// Standalone, portable file. Run after the editor has finished its own offline manifest.
const [result] = await build({
  configFile: false,
  publicDir: false,
  // Use the lab's sound lifecycle only in the embedded player.
  plugins: [
    {
      name: "lab-player-audio",
      enforce: "pre",
      resolveId(id, importer) {
        if (id === "./audio" && importer?.endsWith("/src/runtime/Player.tsx"))
          return fileURLToPath(new URL("./audio.ts", import.meta.url));
      },
    },
  ],
  logLevel: "error",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    write: false,
    license: { fileName: "licenses.md" },
    lib: { entry: "experiments/ux/main.tsx", name: "WorkspaceLab", formats: ["iife"] },
  },
});
const js = result.output.find((x) => x.type === "chunk").code;
const css = result.output.find((x) => x.fileName.endsWith(".css")).source;
const notices = result.output.find((x) => x.fileName === "licenses.md")?.source ?? "";
const licenses = await Promise.all(
  ["public/micropython-license.txt", "node_modules/@fontsource-variable/dm-sans/LICENSE"].map(
    (path) => readFile(path, "utf8"),
  ),
);
const html = (await readFile("experiments/ux/index.html", "utf8")).replace(
  '<script type="module" src="./main.tsx"></script>',
  () => `<style>${css}</style>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
<template id="licenses">${[...licenses, notices].join("\n").replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</template>`,
);
await mkdir("dist/ux", { recursive: true });
await writeFile("dist/ux/index.html", html);
