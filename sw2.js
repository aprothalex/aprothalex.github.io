const CACHE = 'alioth-v4';
const FILES = ['./', 'index.html', 'lab.html', 'book.html', 'style.css', 'app.js', 'world.html', 'blackhole.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  const own = url.origin === location.origin;
  const library = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', 'tessdata.projectnaptha.com'].includes(url.hostname);
  if (req.method !== 'GET' || (!own && !library)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Libraries: saved copy first. Your own files: newest first.
    const saved = await cache.match(req);
    if (library && saved) return saved;
    try {
      const res = await fetch(req.url, library ? { mode: 'cors' } : { cache: 'no-cache' });
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (saved) return saved;
      throw err;
    }
  })());
});
