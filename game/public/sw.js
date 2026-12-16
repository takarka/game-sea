/* Service worker: makes the game installable and playable offline after the first visit.
 *  - page (navigation): network first, cached copy when offline
 *  - /assets/* (hashed file names): cache first, they never change
 *  - models, voice, audio, pictures, fonts: show the cached copy, refresh it in the background
 * Bump CACHE to throw away everything that was stored before. */
const CACHE = 'kapitan-daulet-v1';
const SHELL = ['./', './manifest.webmanifest', './favicon.svg', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const put = async (req, res) => {
  if (res && (res.status === 200 || res.type === 'opaque')) (await caches.open(CACHE)).put(req, res.clone());
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return; // media range requests go straight to the network
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !font) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => put(new Request('./'), res)).catch(() => caches.match('./').then((r) => r || Response.error())),
    );
    return;
  }
  if (sameOrigin && url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(req, res))));
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => {
      const fresh = fetch(req).then((res) => put(req, res)).catch(() => hit);
      return hit || fresh;
    }),
  );
});
