const CACHE = 'cashjoke-pwa-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './fonts/CashSans-Regular.woff2',
  './fonts/CashSans-Medium.woff2',
  './fonts/CashSans-Semibold.woff2',
  './fonts/CashSans-Bold.woff2',
  './fonts/CashSans-Black.woff2',
  './fonts/CashSansMono-Regular.woff2'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Navigations: try the network first so a fresh deploy shows up on the next
// launch, and fall back to the cached app shell when there is no internet.
// Everything else local (fonts, icons, manifest): cache-first from the
// precache, so the app works completely offline, including cold launches.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  const isNav = req.mode === 'navigate';

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);

    if (isNav) {
      try {
        const resp = await fetch(req, { cache: 'no-store' });
        if (resp && resp.ok) {
          cache.put('./index.html', resp.clone());
          return resp;
        }
      } catch (err) {}
      const index = await cache.match('./index.html', { ignoreSearch: true });
      if (index) return index;
      const loose = await cache.match(req, { ignoreSearch: true });
      if (loose) return loose;
      return new Response('Offline', { status: 504, statusText: 'Offline' });
    }

    const cached = await cache.match(req);
    if (cached) return cached;
    try {
      const resp = await fetch(req);
      if (resp && resp.ok) {
        cache.put(req, resp.clone());
        return resp;
      }
      return resp;
    } catch (err) {
      const loose = await cache.match(req, { ignoreSearch: true });
      if (loose) return loose;
      return new Response('Offline', { status: 504, statusText: 'Offline' });
    }
  })());
});
