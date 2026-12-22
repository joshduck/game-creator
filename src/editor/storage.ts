import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openDB } from "idb";
import { fresh, type Game, parseProject, uid } from "./model";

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

export function bundle(game: Game) {
  const clean = structuredClone(game);
  const entries: Record<string, Uint8Array> = {};
  for (const s of [clean, ...clean.levels, ...Object.values(clean.objects)]) {
    if (s.code) entries[`scripts/${s.id}.py`] = strToU8(s.code);
    s.code = "";
  }
  entries["game.json"] = strToU8(JSON.stringify(clean, null, 2));
  return new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], { type: "application/zip" });
}
export async function readBundle(file: Blob) {
  if (file.size > 32 * 1024 * 1024) throw Error("Archive exceeds 32 MiB");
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
  const game = parseProject(JSON.parse(strFromU8(json)));
  for (const s of [game, ...game.levels, ...Object.values(game.objects)]) {
    const code = files[`scripts/${s.id}.py`];
    if (code) s.code = strFromU8(code);
  }
  return parseProject(game);
}
export function download(data: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
