// Trạm Dân Sinh v2.1 — Seamless Auto-Updating PWA Service Worker
// Strategy:
// - HTML navigations: Network-First (always loads freshest Vercel build when online; offline fallback to cache)
// - Static hashed chunks (/_next/static/*): Stale-While-Revalidate
// - API / version / admin / partner: Network-Only (never stale)
const SW_CACHE_VERSION = 'tram-dan-sinh-v2.1-luminous';
const PRECACHE_ASSETS = ['/', '/dia-phuong', '/manifest.json', '/icon.svg', '/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SW_CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .catch(() => undefined),
  );
  // Activate immediately so installed apps sync with every new Vercel deployment
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SW_CACHE_VERSION).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: 'SW_ACTIVATED', cacheVersion: SW_CACHE_VERSION });
        }
      }),
  );
});

self.addEventListener('message', (event) => {
  const payload = event.data;
  if (!payload || typeof payload !== 'object') return;

  if (payload.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (payload.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))),
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache dynamic APIs, version probe, or privileged portals
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/partner')
  ) {
    return;
  }

  // Immutable hashed Next.js static assets: cache-first with background refresh
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              const clone = response.clone();
              caches
                .open(SW_CACHE_VERSION)
                .then((cache) => cache.put(request, clone))
                .catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkPromise;
      }),
    );
    return;
  }

  // HTML navigations & public assets: strict Network-First with cache-busting freshness
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (
          response.ok &&
          (request.mode === 'navigate' ||
            url.pathname.endsWith('.png') ||
            url.pathname.endsWith('.svg') ||
            url.pathname === '/manifest.json')
        ) {
          const clone = response.clone();
          caches
            .open(SW_CACHE_VERSION)
            .then((cache) => cache.put(request, clone))
            .catch(() => undefined);
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => cached || caches.match('/')),
      ),
  );
});
