// The build supplies version and files. A waiting worker activates after
// existing tabs close, keeping the current code and cache in agreement.
self.addEventListener("install", (event) => {
  // During a Pages rollout, missing assets can return the homepage with HTTP 200.
  // Fetch fresh bytes and commit the full set atomically only if every file matches.
  const requests = Object.entries(files).map(
    ([url, integrity]) => new Request(url, { integrity, cache: "reload", redirect: "error" }),
  );
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(requests)));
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
  if (Object.hasOwn(files, key))
    event.respondWith(
      caches.open(version).then(async (cache) => (await cache.match(key)) || fetch(event.request)),
    );
});
