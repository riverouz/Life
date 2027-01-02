// Life service worker: makes the app open with no signal.
// Pages: the copy that came with this version, at once, signal or not. A new deploy is a new
// version (scripts/version.mjs stamps it), downloaded whole in the background; the app then moves to
// it at a quiet moment (src/lib/updates.ts).
// Hashed build assets and icons: cache first (they never change in place).
// Supabase and other cross-origin requests are never touched.

const VERSION = "v138";
const CACHE = `life-${VERSION}`;
const PAGES = ["/", "/chat", "/play", "/me", "/journey", "/plan", "/settings", "/care", "/history", "/workout", "/weight"];
const NETWORK_TIMEOUT_MS = 3500;

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(["/manifest.webmanifest", "/icons/icon-192.png", "/icons/two.svg", "/w.html"]);
  await Promise.all(
    PAGES.map(async (path) => {
      const res = await fetch(path, { cache: "no-store" });
      if (!res.ok) return;
      const html = await res.clone().text();
      await cache.put(path, res);
      await keepPieces(cache, path);
      // Pull in the JS/CSS each page needs, so routes never visited still open offline.
      const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
      await Promise.all(
        assets.map(async (a) => {
          if (await cache.match(a)) return;
          // Named by their content, so what an older version already brought is the same file.
          const got = (await caches.match(a)) || (await fetch(a).catch(() => null));
          if (!got || !got.ok) return;
          await cache.put(a, got.clone());
          // Fonts are named only inside the CSS, so a page opened offline still gets its type.
          if (a.endsWith(".css")) {
            const css = await got.text();
            const fonts = [...new Set(css.match(/\/_next\/static\/media\/[^"')\s]+/g) || [])];
            await Promise.all(fonts.map((f) => cache.match(f).then((hit) => hit || cache.add(f).catch(() => {}))));
          }
        }),
      );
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

// Older caches stay until a page has started from this version: one still on screen may need a
// piece of its own version that it hasn't loaded yet.
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

let swept = false;

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

async function page(request) {
  const url = new URL(request.url);
  if (url.pathname === "/day") return Response.redirect(`/me${url.search}`, 302);
  const key = PAGES.includes(url.pathname) ? url.pathname : null;
  const cache = await caches.open(CACHE);
  const kept = key && (await cache.match(key));
  if (kept) return kept;
  try {
    return await Promise.race([fetch(request), timeout(NETWORK_TIMEOUT_MS)]);
  } catch {
    return (await cache.match("/")) || Response.error();
  }
}

/**
 * What Next asks for to move to a page without loading it whole: the page's outline ("/_tree") and its
 * content. Every page here is the same for everyone, so within a version these two are all there is.
 */
const PIECES = (path) => ["/_tree", `${path === "/" ? "" : path}/__PAGE__`];
const pieceKey = (path, piece) => `/__piece${path}?p=${encodeURIComponent(piece)}`;

async function keepPieces(cache, path) {
  await Promise.all(
    PIECES(path).map(async (piece) => {
      const res = await fetch(`${path}?_rsc=1`, { cache: "no-store", headers: { RSC: "1", "Next-Router-Prefetch": "1", "Next-Router-Segment-Prefetch": piece } }).catch(() => null);
      if (res && res.ok && isPiece(res)) await cache.put(pieceKey(path, piece), new Response(await res.blob(), { headers: res.headers }));
    }),
  );
}
const isPiece = (res) => (res.headers.get("content-type") || "").startsWith("text/x-component");

async function move(request) {
  const cache = await caches.open(CACHE);
  const piece = request.headers.get("Next-Router-Segment-Prefetch");
  const key = piece && pieceKey(new URL(request.url).pathname, piece);
  const kept = key && (await cache.match(key));
  if (kept) return kept;
  try {
    const res = await Promise.race([fetch(request), timeout(NETWORK_TIMEOUT_MS)]);
    if (key && res.ok && !res.redirected && isPiece(res)) cache.put(key, res.clone());
    return res;
  } catch {
    // Next then opens the page whole, which is kept here.
    return Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await caches.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener("push", (event) => {
  let payload = { title: "Life", body: "Due now.", tag: "life" };
  let extra = {};
  try {
    const data = event.data?.json();
    if (data && typeof data.title === "string") payload = { title: data.title, body: data.body || payload.body, tag: data.tag || payload.tag };
    // A habit's own reminder: the button on it ticks the habit without opening Life.
    if (data && typeof data.habitId === "string" && /^[A-Za-z0-9-]{1,80}$/.test(data.habitId) && /^\d{4}-\d{2}-\d{2}$/.test(data.day || "")) extra = { icon: "/icons/icon-192.png", badge: "/icons/favicon-32.png", data: { habitId: data.habitId, day: data.day }, ...(typeof data.done === "string" ? { actions: [{ action: "done", title: data.done.slice(0, 20) }] } : {}) };
    // From the partner: with their photo, and a place to land.
    if (data && isPlace(data.url)) extra = { icon: "/icons/icon-192.png", badge: "/icons/favicon-32.png", renotify: true, data: { go: data.url }, ...(typeof data.photo === "string" && data.photo.startsWith("https://") ? { image: data.photo } : {}) };
  } catch {
    // A ping with no extra text still shows.
  }
  event.waitUntil(self.registration.showNotification(payload.title, { body: payload.body, tag: payload.tag, ...extra }));
});

/** Only the app's own short addresses are ever opened from a notification. */
function isPlace(url) {
  return typeof url === "string" && /^\/\?go=[a-z_]{2,16}(&[a-z_]{1,12}=[A-Za-z0-9_-]{1,48}){0,3}$/.test(url);
}

// Buttons on a reminder log without opening Life: the log waits in a small queue that the
// app applies the next time it's open (or right away, if it is).
function queueQuick(log) {
  return new Promise((resolve) => {
    let req;
    try {
      req = indexedDB.open("life-quick", 1);
    } catch {
      return resolve();
    }
    req.onupgradeneeded = () => req.result.createObjectStore("q", { autoIncrement: true });
    req.onerror = () => resolve();
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction("q", "readwrite");
        tx.objectStore("q").add(log);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    };
  });
}

const OPENABLE = ["weight", "mood", "checkin", "note", "meals", "sleep"];

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const day = typeof data.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.day) ? data.day : null;
  if (event.action === "water" && day) {
    event.waitUntil(queueQuick({ kind: "water", day, n: 1 }).then(tellClients));
    return;
  }
  if (event.action === "done" && day && typeof data.habitId === "string") {
    event.waitUntil(queueQuick({ kind: "habit", day, habitId: data.habitId }).then(tellClients));
    return;
  }
  const target = OPENABLE.includes(data.open) ? `/?open=${data.open}` : isPlace(data.go) ? data.go : "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const open = clients.find((client) => "focus" in client);
      if (open) {
        if (target !== "/" && "navigate" in open) return open.navigate(target).then((c) => (c || open).focus());
        return open.focus();
      }
      return self.clients.openWindow(target);
    }),
  );
});

function tellClients() {
  return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    for (const c of clients) c.postMessage({ type: "life-quick" });
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has("lab") || url.pathname.startsWith("/lab.")) return; // sample phones (lab.html) are framed, which only the server allows

  if (request.mode === "navigate") {
    if (!swept) {
      swept = true;
      event.waitUntil(new Promise((done) => setTimeout(done, 15000)).then(deleteOldCaches));
    }
    event.respondWith(page(request));
  } else if (request.headers.get("RSC") || url.searchParams.has("_rsc")) {
    event.respondWith(move(request));
  } else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
  }
});
