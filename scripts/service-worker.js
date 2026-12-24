// The build supplies version and files. A waiting worker activates after
// existing tabs close, keeping the current code and cache in agreement.
// A published version owns just its own URL directory and offline cache.
// In particular, opening the root or another edition must not evict it.
const base = new URL(self.registration.scope).pathname;
const prefix = "studio-release:" + base + ":";
const cacheName = prefix + version;
self.addEventListener("install", (event) => {
  // During a Pages rollout, missing assets can return the homepage with HTTP 200.
  // Fetch fresh bytes and commit the full set atomically only if every file matches.
  const requests = Object.entries(files).map(
    ([url, integrity]) =>
      new Request(base + url.slice(1), { integrity, cache: "reload", redirect: "error" }),
  );
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(requests)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        const legacy = base === "/" && key.startsWith("game-studio-");
        if (legacy || (key.startsWith(prefix) && key !== cacheName)) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(base)) return;
  const path = url.pathname.slice(base.length - 1);
  const key = path === "/index.html" ? "/" : path;
  if (Object.hasOwn(files, key))
    event.respondWith(
      caches
        .open(cacheName)
        .then(async (cache) => (await cache.match(base + key.slice(1))) || fetch(event.request)),
    );
});
