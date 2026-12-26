const CACHE = 'alioth-v8';
const FILES = ['./', 'index.html', 'index(1).html', 'Index(2).html', 'Lab.html', 'lab2.html', 'style.css', 'app.js', 'app1.js', 'world.html', 'blackhole.html', 'book.html', 'Book.html', 'challenge-arena.html', 'study-atlas.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==CACHE)await caches.delete(k);await clients.claim()})()));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  const own = url.origin === location.origin;
  const library = ['cdn.jsdelivr.net', 'tessdata.projectnaptha.com'].includes(url.hostname);
  if (req.method !== 'GET' || (!own && !library)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(req);
    if (library && saved) return saved;
    try {
      const res = await fetch(req.url, library ? { mode: 'cors' } : { cache: 'no-cache' });
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) { if (saved) return saved; throw err; }
  })());
});