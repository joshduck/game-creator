import { useEffect, useState, useSyncExternalStore } from "react";
import { type Game, parseProject } from "./model";

// These copies can recover from a damaged IndexedDB. Like IndexedDB, the
// origin-private file system cannot follow someone to a different URL.
const privateFiles =
  !import.meta.env.PANEL_LAB && typeof navigator.storage?.getDirectory === "function";
// WebKit can expose getDirectory in temporary sessions while refusing to
// open the directory. Check once per session before offering recovery.
const access = (async () => {
  if (!privateFiles) return false;
  try {
    await navigator.storage.getDirectory();
    return true;
  } catch {
    return false;
  }
})();
export function usePrivateFiles() {
  const [available, setAvailable] = useState<boolean>();
  useEffect(() => {
    access.then(setAvailable);
  }, []);
  return available;
}

// Report failure independently of the primary save indicator.
const failures = new Set<string>();
const listeners = new Set<() => void>();
function notify(id: string, failed: boolean) {
  if (failed) failures.add(id);
  else failures.delete(id);
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function useRecoveryFailure(id: string) {
  return useSyncExternalStore(subscribe, () => failures.has(id));
}
let worker: Worker | undefined;
const writing = new Map<string, number>();
const pending = new Map<string, { game: Game; stamp: number; timer: number }>();
function flush(id: string) {
  const value = pending.get(id);
  if (!value) return;
  pending.delete(id);
  clearTimeout(value.timer);
  try {
    if (!worker) {
      worker = new Worker(new URL("./recovery.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }) => {
        if (writing.get(data.id) !== data.stamp) return;
        writing.delete(data.id);
        notify(data.id, !data.ok);
      };
      worker.onerror = () => {
        for (const key of writing.keys()) notify(key, true);
        writing.clear();
        worker?.terminate();
        worker = undefined;
      };
    }
    writing.set(id, value.stamp);
    worker.postMessage({ game: value.game, id, stamp: value.stamp });
  } catch {
    writing.delete(id);
    notify(id, true);
    // The independent IndexedDB save is still valid. Offer only recovery
    // files that can actually be read.
  }
}
export async function snapshot(game: Game, stamp: number) {
  if (!(await access)) return;
  const id = game.id;
  const current = pending.get(id);
  if (current) clearTimeout(current.timer);
  pending.set(id, { game, stamp, timer: window.setTimeout(() => flush(id), 800) });
  if (document.visibilityState === "hidden") flush(id);
}
function flushAll() {
  for (const key of pending.keys()) flush(key);
}
if (privateFiles) {
  window.addEventListener("pagehide", flushAll);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushAll();
  });
}

export type Recovery = { name: string; stamp: number; file: File };
export async function findCopies() {
  const root = await navigator.storage.getDirectory();
  const folder = await root.getDirectoryHandle("studio-recovery", { create: true });
  const copies: Recovery[] = [];
  for await (const handle of folder.values()) {
    const match = /^([\w-]+)\.(\d+)\.json$/.exec(handle.name);
    if (handle.kind !== "file" || !match) continue;
    try {
      const file = await handle.getFile();
      const info = JSON.parse(await file.text());
      if (info.id === match[1] && typeof info.name === "string")
        copies.push({ name: info.name, stamp: Number(match[2]), file });
    } catch {
      /* An interrupted file must not hide other usable revisions. */
    }
  }
  return copies.sort((a, b) => b.stamp - a.stamp);
}
export async function recover({ file }: Recovery) {
  return parseProject(JSON.parse(await file.text()));
}
