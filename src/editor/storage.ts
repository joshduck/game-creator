import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openDB } from "idb";
import { fresh, type Game, parseProject, uid } from "./model";
import { starters } from "./starters";

export type Revision = { game: Game; stamp: number };
const db = () =>
  openDB("studio-projects", 1, {
    upgrade(d) {
      d.createObjectStore("projects");
      d.createObjectStore("versions");
      d.createObjectStore("prefs");
    },
  });
let connection: ReturnType<typeof db> | undefined;
function connect() {
  connection ??= db();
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

export async function save(game: Game, expected: number) {
  const d = await connect();
  const tx = d.transaction(["projects", "versions", "prefs"], "readwrite");
  const projects = tx.objectStore("projects");
  const history = tx.objectStore("versions");
  const prev = await projects.get(game.id);
  if ((prev?.stamp ?? 0) !== expected)
    throw Error("Another tab saved this project. Save a copy to keep both.");
  const stamp = Math.max(Date.now(), expected + 1);
  if (prev) {
    const old = (await history.get(game.id)) ?? [];
    if (!old.length || old[0].stamp + 60000 < prev.stamp)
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
export async function readBundle(file: Blob) {
  if (file.size > archiveLimit) throw Error("Archive exceeds 32 MiB");
  const seen = new Set();
  let remaining = file.size;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      remaining -= f.originalSize;
      if (
        remaining < 0 ||
        seen.has(f.name) ||
        f.compression !== 0 ||
        f.size !== f.originalSize ||
        !/^(game\.json|scripts\/[\w-]+\.py)$/.test(f.name)
      )
        throw Error("Invalid archive");
      seen.add(f.name);
      return true;
    },
  });
  const json = files["game.json"];
  if (!json) throw Error("Missing manifest");
  return parseProject(JSON.parse(strFromU8(json)), (id) => {
    const code = files[`scripts/${id}.py`];
    return code && strFromU8(code);
  });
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
async function recordLink(id: string, handle: LinkedHandle, file: File) {
  await (await connect()).put(
    "prefs",
    { handle, size: file.size, modified: file.lastModified },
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
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
  await recordLink(game.id, handle, await handle.getFile());
}
export async function linkNew(game: Game) {
  const handle = await picker.showSaveFilePicker?.({ suggestedName: game.name + ".gamestudio" });
  if (handle) await writeFile(game, handle);
}
export async function sync(game: Game) {
  const link = await linked(game.id);
  if (!link) return "";
  try {
    if ((await link.handle.queryPermission({ mode: "readwrite" })) !== "granted")
      return "Saved locally. Reopen the linked file to renew access.";
    const file = await link.handle.getFile();
    if (file.lastModified !== link.modified || file.size !== link.size)
      return "The file changed outside Game Studio. Both copies are safe. Use Files to open the other version.";
    await writeFile(game, link.handle);
    return "";
  } catch {
    return "Saved locally. File sync paused. Check access in Files.";
  }
}
export async function standalone(game: Game, format: "html" | "website") {
  const response = await fetch("/bin/player.txt");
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
