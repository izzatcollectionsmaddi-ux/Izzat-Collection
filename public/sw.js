const CACHE_NAME = "shopcard-pwa-v2";
const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isLocalHostname(hostname) {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
  );
}

function shouldCacheRequest(url) {
  if (url.origin !== self.location.origin) return false;
  const p = url.pathname;
  const isLocal = isLocalHostname(url.hostname);

  if (
    p.startsWith("/api/owner") ||
    p.startsWith("/api/cron") ||
    p.startsWith("/auth")
  ) {
    return false;
  }

  // Never cache Next.js dev/Turbopack chunks or owner pages on localhost so
  // hot-reloaded modules never collide with stale cached chunk factories.
  if (isLocal) {
    if (p.startsWith("/_next/")) return false;
    return (
      p.startsWith("/c/") ||
      p.startsWith("/api/customers/card/") ||
      p.startsWith("/icons/") ||
      p === "/manifest.webmanifest"
    );
  }

  return (
    p.startsWith("/c/") ||
    p.startsWith("/s/") ||
    p.startsWith("/api/customers/card/") ||
    p.startsWith("/_next/static/") ||
    p.startsWith("/icons/") ||
    p === "/manifest.webmanifest"
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (!shouldCacheRequest(url)) return;

  const isLocal = isLocalHostname(url.hostname);
  const isImmutableStatic =
    !isLocal &&
    (url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/icons/") ||
      url.pathname === "/manifest.webmanifest");

  if (isImmutableStatic) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  // Network-first with offline cache fallback for customer cards & icons
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "ShopCard Loyalty",
    body: "You have a new loyalty card update!",
    url: "/",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: "shopcard-update",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || "/icons/icon-192.png",
      badge: payload.badge || "/icons/icon-192.png",
      tag: payload.tag || "shopcard-update",
      data: { url: payload.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            if (client.url.includes(targetUrl)) {
              return client.focus();
            }
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
