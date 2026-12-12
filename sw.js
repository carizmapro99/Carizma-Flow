// Carizma Flow service worker: lets the app open (and show saved notes) while the PC is off.
const CACHE = 'carizma-flow-v13';
const SHELL = ['./', './manifest.json', './icon-180.png', './icon-512.png', './icon-round.png', './fa.woff2', './lat.woff2'];
const abs = p => new URL(p, self.registration.scope).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(abs))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const key = e.request.mode === 'navigate' ? abs('./') : url.origin + url.pathname;
  const isShell = e.request.mode === 'navigate' || SHELL.map(abs).includes(key);
  if (!isShell) return;
  e.respondWith((async () => {
    try {
      const res = await Promise.race([fetch(e.request), timeout(2500)]);
      if (res && res.ok) {
        const c = await caches.open(CACHE);
        c.put(key, res.clone());
      }
      return res;
    } catch (err) {
      const hit = await caches.match(key, { ignoreSearch: true });
      return hit || new Response('offline', { status: 503 });
    }
  })());
});
