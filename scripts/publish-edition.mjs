import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import {
  archiveTag,
  assemble,
  digest,
  editionNumber,
  editionPrefix,
  packEditor,
} from "./editions.mjs";

// Only run on trusted main in the numbered release workflow. Do not
// execute anything downloaded from a release or deployment.
const { VERSION, GITHUB_REPOSITORY, GITHUB_SHA } = process.env;
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim();
const prefix = editionPrefix(VERSION);
const n = editionNumber(VERSION);
const replace = process.env.REPLACE_CANDIDATE ?? "";
const filename = (v) => `Game-Studio-${v}.zip`;
const releases = JSON.parse(gh("release", "list", "--limit", "2000", "--json", "tagName"));
const tags = new Set(releases.map((entry) => entry.tagName));
const existing = releases.filter(
  (entry) =>
    /^studio-(v|rc)\d+$/.test(entry.tagName) && entry.tagName.startsWith("studio-" + prefix),
);
if (existing.some((entry) => editionNumber(entry.tagName.slice(7)) > n))
  throw Error("A newer edition already exists");
const previous = JSON.parse(readFileSync("previous.json", "utf8"));
const archives = [];
const published = tags.has("studio-" + VERSION);
if (
  replace &&
  (!published ||
    prefix !== "rc" ||
    previous.at(-1)?.sha256 !== replace ||
    previous.at(-1)?.version !== VERSION)
)
  throw Error("Check the latest published candidate and its live digest.");
let publishTag;
for (let i = 1; i <= n; i++) {
  const version = `${prefix}${i}`;
  if (i === n && (!published || replace)) {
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
    publishTag = replace ? `studio-${version}-${digest(bytes)}` : "studio-" + version;
    // A prior attempt may have archived this build before Pages completed.
    if (tags.has(publishTag)) {
      const release = JSON.parse(
        gh("api", `repos/${GITHUB_REPOSITORY}/releases/tags/${publishTag}`),
      );
      if (
        release.target_commitish !== GITHUB_SHA ||
        !release.assets.some(
          (a) => a.name === filename(version) && a.digest === "sha256:" + digest(bytes),
        )
      )
        throw Error("Unexpected candidate archive");
      publishTag = undefined;
    }
    writeFileSync(filename(version), bytes, { flag: "wx" });
    archives.push({ version, bytes });
  } else {
    const tag = archiveTag(version, previous[i - 1]?.sha256, tags);
    const url = `repos/${GITHUB_REPOSITORY}/releases/tags/${tag}`;
    const release = JSON.parse(gh("api", url));
    if (i === n && release.target_commitish !== GITHUB_SHA)
      throw Error("This version is already taken. Choose the next number.");
    const asset = release.assets.find((a) => a.name === filename(version));
    if (!asset) throw Error(`Missing archive for ${version}`);
    gh("release", "download", tag, "--pattern", asset.name);
    const bytes = readFileSync(asset.name);
    if (asset.digest !== `sha256:${digest(bytes)}`) throw Error("Damaged release download");
    archives.push({ version, bytes });
  }
}
assemble("editions", VERSION, archives, previous, replace);
if (publishTag) {
  gh(
    "release",
    "create",
    publishTag,
    filename(VERSION),
    "--target",
    GITHUB_SHA,
    ...(prefix === "rc" ? ["--prerelease"] : []),
    "--title",
    `Game Studio ${VERSION}` + (replace ? " refresh " + GITHUB_SHA.slice(0, 7) : ""),
    "--notes",
    `The tested static editor for ${VERSION}. This archive contains no player projects. Keep the URL for this version to stay on it.`,
  );
}
