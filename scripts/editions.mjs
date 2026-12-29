import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { unzipSync, zipSync } from "fflate";

export function editionPrefix(name) {
  const match = /^(v|rc)[1-9]\d{0,2}$/.exec(name);
  if (!match) throw Error("Choose a numbered edition, starting with rc1 or v1");
  return match[1];
}

export function editionNumber(name) {
  return Number(name.slice(editionPrefix(name).length));
}

// Keep the playable editor and all offline assets, without the design labs.
// Use a deterministic archive so retrying a release can verify its identity.
export function packEditor(site) {
  const paths = readdirSync(site, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(site.length + 1))
    .filter((path) => !/^ux\d*\//.test(path))
    .sort();
  const data = Object.fromEntries(paths.map((path) => [path, readFileSync(join(site, path))]));
  return zipSync(data, { level: 6, mtime: new Date(2000, 0, 1) });
}
export function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
function unpack(zip) {
  let budget = 100 * 1024 * 1024;
  const names = new Set();
  const files = unzipSync(zip, {
    filter: ({ name, originalSize }) => {
      budget -= originalSize;
      if (
        budget < 0 ||
        names.has(name) ||
        !/^(?:assets\/|bin\/)?[a-zA-Z0-9][\w.-]*\.[a-zA-Z0-9]+$/.test(name)
      )
        throw Error("Unexpected archive entry");
      names.add(name);
      return true;
    },
  });
  for (const key of ["index.html", "sw.js", "manifest.webmanifest", "bin/player.txt"]) {
    if (!files[key]?.length) throw Error(`Missing ${key}`);
  }
  return files;
}
function install(folder, files) {
  for (const [path, bytes] of Object.entries(files)) {
    const file = join(folder, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes, { flag: "wx" });
  }
}

// The production site always contains every numbered edition. Cross-check
// against the live inventory before replacing anything, including on retry.
export function archiveTag(version, sha256, tags) {
  if (editionPrefix(version) === "rc" && /^[a-f0-9]{64}$/.test(sha256)) {
    const revision = `studio-${version}-${sha256}`;
    if (tags.has(revision)) return revision;
  }
  return "studio-" + version;
}

export function assemble(folder, wanted, archives, previous = [], replace = "") {
  const prefix = editionPrefix(wanted);
  const number = editionNumber(wanted);
  if (!Array.isArray(previous) || previous.length > number || archives.length !== number)
    throw Error("Refusing to remove an edition");
  if (
    replace &&
    (prefix !== "rc" ||
      previous.length !== number ||
      !/^[a-f0-9]{64}$/.test(replace) ||
      previous.at(-1)?.version !== wanted ||
      previous.at(-1)?.sha256 !== replace)
  )
    throw Error("Only the current candidate with the matching live digest can be refreshed");
  const editions = [];
  let count = 2;
  for (let i = 0; i < number; i++) {
    const { version, bytes } = archives[i];
    const sha256 = digest(bytes);
    if (version !== `${prefix}${i + 1}`) throw Error("Missing or out-of-order edition");
    if (
      !(replace && version === wanted) &&
      i < previous.length &&
      (previous[i].version !== version || previous[i].sha256 !== sha256)
    )
      throw Error(`Cannot replace published edition ${version}`);
    const files = unpack(bytes);
    count += Object.keys(files).length * (i === 0 ? 2 : 1);
    if (count > 20000) throw Error("Pages file limit reached. Keep the existing archive online.");
    install(join(folder, version), files);
    if (i === 0) install(folder, files);
    editions.push({ version, sha256 });
  }
  writeFileSync(join(folder, "editions.json"), JSON.stringify(editions), { flag: "wx" });
  // Don't silently open the root app when someone mistypes an edition's URL.
  writeFileSync(
    join(folder, "404.html"),
    "<title>Game Studio</title><p>That version is unavailable. Check the link.</p>",
  );
  return editions;
}
