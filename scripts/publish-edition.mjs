import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { assemble, digest, editionNumber, editionPrefix, packEditor } from "./editions.mjs";

// Only run on trusted main in the numbered release workflow. Do not
// execute anything downloaded from a release or deployment.
const { VERSION, GITHUB_REPOSITORY, GITHUB_SHA } = process.env;
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim();
const prefix = editionPrefix(VERSION);
const n = editionNumber(VERSION);
const tag = (v) => `studio-${v}`;
const filename = (v) => `Game-Studio-${v}.zip`;
const existing = JSON.parse(gh("release", "list", "--limit", "2000", "--json", "tagName")).filter(
  (entry) => /^studio-(v|rc)\d+$/.test(entry.tagName) && entry.tagName.startsWith(tag(prefix)),
);
if (existing.some((entry) => editionNumber(entry.tagName.slice(7)) > n))
  throw Error("A newer edition already exists");
const previous = JSON.parse(readFileSync("previous.json", "utf8"));
const archives = [];
const published = existing.some((entry) => entry.tagName === tag(VERSION));
for (let i = 1; i <= n; i++) {
  const version = `${prefix}${i}`;
  if (i === n && !published) {
    const run = gh(
      "run",
      "list",
      "--workflow",
      "studio.yml",
      "--branch",
      "main",
      "--event",
      "workflow_dispatch",
      "--commit",
      GITHUB_SHA,
      "--status",
      "success",
      "--limit",
      "1",
      "--json",
      "databaseId",
      "--jq",
      ".[0].databaseId",
    );
    if (!/^\d+$/.test(run))
      throw Error("Run the full Studio workflow manually on the matching main commit first");
    gh("run", "download", run, "--name", "site", "--dir", "tested");
    const bytes = packEditor("tested");
    writeFileSync(filename(version), bytes, { flag: "wx" });
    archives.push({ version, bytes });
  } else {
    const url = `repos/${GITHUB_REPOSITORY}/releases/tags/${tag(version)}`;
    const release = JSON.parse(gh("api", url));
    if (i === n && release.target_commitish !== GITHUB_SHA)
      throw Error("This version is already taken. Choose the next number.");
    const asset = release.assets.find((a) => a.name === filename(version));
    if (!asset) throw Error(`Missing archive for ${version}`);
    gh("release", "download", tag(version), "--pattern", asset.name);
    const bytes = readFileSync(asset.name);
    if (asset.digest !== `sha256:${digest(bytes)}`) throw Error("Damaged release download");
    archives.push({ version, bytes });
  }
}
assemble("editions", VERSION, archives, previous);
if (!published) {
  gh(
    "release",
    "create",
    tag(VERSION),
    filename(VERSION),
    "--target",
    GITHUB_SHA,
    ...(prefix === "rc" ? ["--prerelease"] : []),
    "--title",
    `Game Studio ${VERSION}`,
    "--notes",
    `The tested static editor for ${VERSION}. This archive contains no player projects. Keep the URL for this version to stay on it.`,
  );
}
