// Life service worker: makes the app open with no signal.
// Pages: network first (fresh after deploys), cached copy when offline.
// Hashed build assets and icons: cache first (they never change in place).
// Supabase and other cross-origin requests are never touched.

const VERSION = "v21";
const CACHE = `life-${VERSION}`;
const PAGES = ["/", "/journey", "/plan", "/settings", "/care", "/history", "/workout", "/weight"];
const NETWORK_TIMEOUT_MS = 3500;

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(["/manifest.webmanifest", "/icons/icon-192.png"]);
  await Promise.all(
    PAGES.map(async (path) => {
      const res = await fetch(path, { cache: "no-store" });
      if (!res.ok) return;
      const html = await res.clone().text();
      await cache.put(path, res);
      // Pull in the JS/CSS each page needs, so routes never visited still open offline.
      const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
      await Promise.all(assets.map((a) => cache.match(a).then((hit) => hit || cache.add(a).catch(() => {}))));
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

function deleteOldCaches() {
  return caches
    .keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("life-") && k !== CACHE).map((k) => caches.delete(k))));
}

self.addEventListener("activate", (event) => {
  event.waitUntil(deleteOldCaches().then(() => self.clients.claim()));
});

// The previous worker can still be finishing a request during the handover and
// re-create its cache after activate deleted it. Sweep again on our first fetch.
let swept = false;

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

async function networkFirstPage(request) {
  const url = new URL(request.url);
  const key = PAGES.includes(url.pathname) ? url.pathname : null;
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(request), timeout(NETWORK_TIMEOUT_MS)]);
    if (res.ok && key) cache.put(key, res.clone());
    return res;
  } catch {
    return (key && (await cache.match(key))) || (await cache.match("/")) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener("push", (event) => {
  let payload = { title: "Life", body: "Due now.", tag: "life" };
  try {
    const data = event.data?.json();
    if (data && typeof data.title === "string") payload = { title: data.title, body: data.body || payload.body, tag: data.tag || payload.tag };
  } catch {
    // A ping with no extra text still shows.
  }
  event.waitUntil(self.registration.showNotification(payload.title, { body: payload.body, tag: payload.tag }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const open = clients.find((client) => "focus" in client);
      if (open) return open.focus();
      return self.clients.openWindow("/");
    }),
  );
});

self.addEventListener("fetch", (event) => {
  if (!swept) {
    swept = true;
    event.waitUntil(deleteOldCaches());
  }
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  } else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
  }
});
