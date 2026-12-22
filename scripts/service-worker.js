// The build supplies version and files. A waiting worker activates after
// existing tabs close, keeping the current code and cache in agreement.
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(files)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("game-studio-") && key !== version) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  const key = url.pathname === "/index.html" ? "/" : url.pathname;
  if (files.includes(key))
    event.respondWith(
      caches.open(version).then(async (cache) => (await cache.match(key)) || fetch(event.request)),
    );
});
