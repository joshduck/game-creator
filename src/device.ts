// Probe an isolated throwaway database so private browsing and quota errors
// show up even if the browser exposes the IndexedDB interface.
async function storage() {
  const name = `studio-device-${crypto.randomUUID()}`;
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("test");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<boolean>((resolve, reject) => {
        const tx = db.transaction("test", "readwrite");
        const store = tx.objectStore("test");
        store.put(42, "answer");
        const read = store.get("answer");
        tx.oncomplete = () => resolve(read.result === 42);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } finally {
    indexedDB.deleteDatabase(name);
  }
}

export const checks = [
  { name: "Canvas", test: () => Boolean(document.createElement("canvas").getContext("2d")) },
  {
    name: "WebAssembly",
    test: async () =>
      Boolean(await WebAssembly.instantiate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]))),
  },
  { name: "Web workers", test: () => typeof Worker === "function" },
  { name: "Local saves", test: storage },
];
