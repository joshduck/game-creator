import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openDB } from "idb";
import { fresh, type Game, parseProject, uid } from "./model";
import { starters } from "./starters";

export type Revision = { game: Game; stamp: number };
const db = () =>
  openDB("studio-projects", 1, {
    // Safari may terminate a background tab's connection. Reopen on the next request.
    terminated() {
      connection = undefined;
    },
    blocking(_old, _new, event) {
      (event.target as IDBDatabase).close();
      connection = undefined;
    },
    upgrade(d) {
      d.createObjectStore("projects");
      d.createObjectStore("versions");
      d.createObjectStore("prefs");
    },
  });
let connection: ReturnType<typeof db> | undefined;
function connect() {
  connection ??= db().catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}
export async function recent(): Promise<Revision> {
  const d = await connect();
  const url = new URL(location.href);
  const slug = url.searchParams.get("starter");
  const starter = slug && Object.hasOwn(starters, slug) && starters[slug];
  if (starter) {
    const id = "playtest_" + slug;
    const saved = await d.get("projects", id);
    url.searchParams.delete("starter");
    history.replaceState(history.state, "", url);
    if (saved) return { ...saved, game: parseProject(saved.game) };
    return { game: { ...starter.make(), id }, stamp: 0 };
  }
  const key = await d.get("prefs", "recent");
  const record = key && (await d.get("projects", key));
  return record ? { ...record, game: parseProject(record.game) } : { game: fresh(true), stamp: 0 };
}
export async function listProjects(): Promise<Revision[]> {
  return (await (await connect()).getAll("projects")).sort((a, b) => b.stamp - a.stamp);
}
export async function versions(id: string): Promise<Revision[]> {
  return (await (await connect()).get("versions", id)) ?? [];
}

// Opening is read-only for the project. Upgrading a save in memory should
// never replace the original until there is a real edit.
const conflict = "Another tab saved this project. Save a copy to keep both.";
export async function remember(id: string, expected: number) {
  const tx = (await connect()).transaction(["projects", "prefs"], "readwrite");
  // The Files list may have been open while a different tab saved.
  const current = await tx.objectStore("projects").get(id);
  if (current?.stamp !== expected) throw Error(conflict);
  await tx.objectStore("prefs").put(id, "recent");
  await tx.done;
}
export async function save(game: Game, expected: number, checkpoint = false) {
  const d = await connect();
  const tx = d.transaction(["projects", "versions", "prefs"], "readwrite");
  const projects = tx.objectStore("projects");
  const history = tx.objectStore("versions");
  const prev = await projects.get(game.id);
  if ((prev?.stamp ?? 0) !== expected) throw Error(conflict);
  const stamp = Math.max(Date.now(), expected + 1);
  if (prev) {
    const old = (await history.get(game.id)) ?? [];
    if (checkpoint || !old.length || old[0].stamp + 60000 < prev.stamp)
      await history.put([prev, ...old.slice(0, 9)], game.id);
  }
  await projects.put({ game, stamp }, game.id);
  await tx.objectStore("prefs").put(game.id, "recent");
  await tx.done;
  return stamp;
}

export function copy(game: Game): Game {
  return { ...game, id: uid(), name: game.name.slice(0, 74) + " copy" };
}

const archiveLimit = 32 * 1024 * 1024;
export function bundle(game: Game) {
  // Validate a copy before offering a backup or opening a writable stream.
  const clean = parseProject(game);
  const entries: Record<string, Uint8Array> = {};
  for (const s of [clean, ...clean.levels, ...Object.values(clean.objects)]) {
    if (s.code) entries[`scripts/${s.id}.py`] = strToU8(s.code);
    s.code = "";
  }
  entries["game.json"] = strToU8(JSON.stringify(clean));
  const data = new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], {
    type: "application/zip",
  });
  if (data.size > archiveLimit) throw new RangeError("Archive exceeds 32 MiB");
  return data;
}
function archive(bytes: Uint8Array) {
  const seen = new Set();
  let remaining = bytes.length;
  return unzipSync(bytes, {
    filter: (f) => {
      remaining -= f.originalSize;
      if (
        remaining < 0 ||
        seen.has(f.name) ||
        f.compression !== 0 ||
        f.size !== f.originalSize ||
        !/^(games?\.json|scripts\/[\w-]+\.py)$/.test(f.name)
      )
        throw Error("Invalid archive");
      seen.add(f.name);
      return true;
    },
  });
}
function single(files: Record<string, Uint8Array>) {
  if (files["games.json"]) throw Error("Use Import project for a collection");
  const json = files["game.json"];
  if (!json) throw Error("Missing manifest");
  return parseProject(JSON.parse(strFromU8(json)), (id) => {
    const code = files[`scripts/${id}.py`];
    return code && strFromU8(code);
  });
}
export async function readBundle(file: Blob) {
  if (file.size > archiveLimit) throw new RangeError("Archive exceeds 32 MiB");
  return single(archive(new Uint8Array(await file.arrayBuffer())));
}

// A collection contains editable snapshots only. File handles, browser
// preferences, the undo stack and device paths never leave this browser.
const collectionLimit = 96 * 1024 * 1024;
export function collection(current: Game, saved: Revision[], keepConflict = false) {
  const games = [
    current,
    ...saved.map((r) => r.game).filter((g) => keepConflict || g.id !== current.id),
  ];
  if (games.length > 1000) throw new RangeError("Library too large");
  const body = strToU8(JSON.stringify({ format: "GameStudioLibrary", version: 1, games }));
  if (body.length > collectionLimit - 256) throw new RangeError("Library too large");
  return new Blob([new Uint8Array(zipSync({ "games.json": body }, { level: 0 }))], {
    type: "application/zip",
  });
}
export async function importBackup(file: Blob): Promise<Game | Game[]> {
  if (file.size > collectionLimit) throw new RangeError("Library too large");
  const files = archive(new Uint8Array(await file.arrayBuffer()));
  const body = files["games.json"];
  if (!body) {
    if (file.size > archiveLimit) throw new RangeError("Archive exceeds 32 MiB");
    return single(files);
  }
  const data = JSON.parse(strFromU8(body));
  if (
    Object.keys(files).length !== 1 ||
    data?.format !== "GameStudioLibrary" ||
    data.version !== 1 ||
    !Array.isArray(data.games) ||
    !data.games.length ||
    data.games.length > 1000
  )
    throw Error("Invalid library");
  return data.games.map((game: unknown) => parseProject(game));
}
export async function restoreCollection(games: Game[]): Promise<Revision> {
  const db = await connect();
  const now = Date.now();
  const restored = games.map((game, i) => ({ game: copy(game), stamp: now - i }));
  const tx = db.transaction(["projects", "prefs"], "readwrite");
  const first = restored[0];
  if (!first) throw Error("Empty library");
  await Promise.all([
    ...restored.map((r) => tx.objectStore("projects").add(r, r.game.id)),
    tx.objectStore("prefs").put(first.game.id, "recent"),
    tx.done,
  ]);
  return first;
}
// The share sheet accepts ZIP on devices that reject unknown extensions.
// Both extensions contain exactly the same editable project.
function shareFile(data: Blob, name: string) {
  return new File([data], name.replaceAll("/", "-") + ".gamestudio.zip", {
    type: "application/zip",
  });
}
export function canSaveToFiles() {
  try {
    return (
      typeof navigator.share === "function" &&
      navigator.canShare?.({
        files: [shareFile(new Blob(["PK"]), "Game")],
      }) === true
    );
  } catch {
    return false;
  }
}
export async function saveToFiles(data: Blob, name: string) {
  const file = shareFile(data, name);
  if (!navigator.canShare?.({ files: [file] })) throw Error("File sharing unavailable");
  await navigator.share({ files: [file] });
}

export function download(data: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

interface LinkedHandle extends FileSystemFileHandle {
  requestPermission(options: { mode: "readwrite" }): Promise<string>;
  queryPermission(options: { mode: "readwrite" }): Promise<string>;
}
interface Link {
  handle: LinkedHandle;
  size: number;
  modified: number;
  digest?: string;
}
const picker = window as Window & {
  showOpenFilePicker?: () => Promise<LinkedHandle[]>;
  showSaveFilePicker?: (options: { suggestedName: string }) => Promise<LinkedHandle>;
};
export const canLink = Boolean(picker.showOpenFilePicker && picker.showSaveFilePicker);
export async function linked(id: string): Promise<Link | undefined> {
  return (await connect()).get("prefs", "file:" + id);
}
export async function disconnect(id: string) {
  await (await connect()).delete("prefs", "file:" + id);
}
async function fingerprint(data: Blob) {
  const digest = await crypto.subtle.digest("SHA-256", await data.arrayBuffer());
  return Array.from(new Uint8Array(digest)).join(".");
}
async function recordLink(id: string, handle: LinkedHandle, file: File, expected?: string) {
  const digest = await fingerprint(file);
  if (expected && digest !== expected) throw Error("File changed while saving");
  await (await connect()).put(
    "prefs",
    { handle, size: file.size, modified: file.lastModified, digest },
    "file:" + id,
  );
}
export async function linkExisting() {
  const [handle] = (await picker.showOpenFilePicker?.()) ?? [];
  if (!handle || (await handle.requestPermission({ mode: "readwrite" })) !== "granted")
    throw Error("File access was not granted");
  const file = await handle.getFile();
  const game = copy(await readBundle(file));
  await recordLink(game.id, handle, file);
  return game;
}
async function writeFile(game: Game, handle: LinkedHandle) {
  const data = bundle(game);
  const expected = await fingerprint(data);
  const writable = await handle.createWritable();
  try {
    await writable.write(data);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => {});
    throw error;
  }
  await recordLink(game.id, handle, await handle.getFile(), expected);
}
export async function linkNew(game: Game) {
  const handle = await picker.showSaveFilePicker?.({ suggestedName: game.name + ".gamestudio" });
  if (!handle) throw Error("No file selected");
  await writeFile(game, handle);
}
export async function sync(game: Game, checkOnly = false) {
  try {
    const link = await linked(game.id);
    if (!link) return "";
    if ((await link.handle.queryPermission({ mode: "readwrite" })) !== "granted")
      return "Saved on this device. Open Files and choose Resume sync to allow file access.";
    const file = await link.handle.getFile();
    if (
      file.lastModified !== link.modified ||
      file.size !== link.size ||
      (link.digest && (await fingerprint(file)) !== link.digest)
    )
      return "The file changed outside Game Studio. Both copies are safe. Use Files to open the other version.";
    if (!checkOnly) await writeFile(game, link.handle);
    return "";
  } catch {
    return "Saved locally. File sync paused. Check access in Files.";
  }
}
export async function resumeSync(game: Game, handle: LinkedHandle) {
  if ((await handle.requestPermission({ mode: "readwrite" })) !== "granted")
    throw Error("Allow file access to resume sync.");
  const warning = await sync(game);
  if (warning) throw Error(warning);
}
export async function standalone(game: Game, format: "html" | "website") {
  const response = await fetch("./bin/player.txt");
  if (!response.ok) throw Error("Cannot load player");
  const base = await response.text();
  if (!base.includes("GAME_DATA")) throw Error("Missing player template");
  const json = JSON.stringify(game).replaceAll("<", "\\u003c");
  const page = base.replace("GAME_DATA", () => json);
  const name = game.name.replace(/[\\/:*?"<>|]/g, "-").trim() || "Game";
  if (format === "website") {
    // A relative, single-file site also works when the host mounts it in a subdirectory.
    const zip = zipSync({ "index.html": strToU8(page) }, { level: 6 });
    const filename = name + "-website.zip";
    download(new Blob([new Uint8Array(zip)], { type: "application/zip" }), filename);
    return filename;
  } else {
    const filename = name + ".html";
    download(new Blob([page], { type: "text/html" }), filename);
    return filename;
  }
}
