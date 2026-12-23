// Safari exposes synchronous access to origin-private files in workers.
// Write a new revision in its own file. Leave the last completed one alone
// until its successor has been flushed and read back.
interface SyncFile {
  write(data: Uint8Array): number;
  flush(): void;
  close(): void;
}
type Snapshot = { id: string; stamp: number; game: unknown };
async function store({ id, stamp, game }: Snapshot) {
  const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle(
    "studio-recovery",
    { create: true },
  );
  const prefix = id + ".";
  const name = prefix + stamp + ".json";
  const handle = (await folder.getFileHandle(name, { create: true })) as FileSystemFileHandle & {
    createSyncAccessHandle?: () => Promise<SyncFile>;
  };
  const json = JSON.stringify(game);
  const bytes = new TextEncoder().encode(json);
  if (handle.createWritable) {
    const stream = await handle.createWritable();
    try {
      await stream.write(bytes);
      await stream.close();
    } catch (error) {
      await stream.abort().catch(() => {});
      throw error;
    }
  } else if (handle.createSyncAccessHandle) {
    const sync = await handle.createSyncAccessHandle();
    try {
      if (sync.write(bytes) !== bytes.length) throw Error("Incomplete snapshot");
      sync.flush();
    } finally {
      sync.close();
    }
  } else throw Error("Private file writing unavailable");
  const saved = await handle.getFile();
  if (saved.size !== bytes.length || (await saved.text()) !== json)
    throw Error("Incomplete snapshot");
  const names: string[] = [];
  for await (const key of folder.keys()) {
    if (key.startsWith(prefix) && /^\d+\.json$/.test(key.slice(prefix.length)) && key < name)
      names.push(key);
  }
  // Only prune revisions older than our own write, including with two tabs.
  for (const previous of names.sort().reverse().slice(1)) await folder.removeEntry(previous);
}
let pending = Promise.resolve();
self.onmessage = (event: MessageEvent<Snapshot>) => {
  const { id, stamp } = event.data;
  pending = pending
    .then(() => store(event.data))
    .then(
      () => self.postMessage({ id, stamp, ok: true }),
      () => self.postMessage({ id, stamp, ok: false }),
    );
};

export {};
