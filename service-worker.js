const cachePrefix = "fuel-consumptions-pages:";
const cacheName = cachePrefix + "8ad99d66c5abc4e1";
const scope = self.registration.scope;
const files = new Set(["DefaultImage.jpg","DefaultVideo.mp4","assets/index-DvnqZFof.js","assets/index-fxT_bs78.css","favicon.svg","fuel_consumptions/cars_minibus.jpg","fuel_consumptions/cars_minibus.mp4","fuel_consumptions/cars_sedan.jpg","fuel_consumptions/cars_sedan.mp4","fuel_consumptions/cars_suv.jpg","fuel_consumptions/cars_suv.mp4","fuel_consumptions/cars_truck.jpg","fuel_consumptions/cars_truck.mp4","icons/icon-192.png","icons/icon-512.png","index.html","manifest.webmanifest"].map((file) => new URL(file, scope).href));
const pages = new Set(["","fuel_consumptions","fuel_consumptions/feed","fuel_consumptions/feed/1","fuel_consumptions/feed/2","fuel_consumptions/feed/3","fuel_consumptions/feed/4","fuel_consumptions/feed/5"]);
const index = new URL("index.html", scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...files].map((url) => new Request(url, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  const path = new URL(request.url).pathname.slice(new URL(scope).pathname.length);
  const url = request.mode === "navigate" && pages.has(path.replace(/\/$/, ""))
    ? index
    : request.url;
  if (!files.has(url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(url);
    if (!cached) return fetch(request);
    const range = request.headers.get("range");
    return range ? respondWithRange(cached, range, request) : cached;
  })());
});

async function respondWithRange(response, range, request) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range);
  if (!match || (!match[1] && !match[2])) return fetch(request);

  const data = await response.blob();
  const size = data.size;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }

  return new Response(data.slice(start, end + 1), {
    status: 206,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Type": response.headers.get("Content-Type") ?? "application/octet-stream",
    },
  });
}
