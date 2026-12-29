const CACHE = 'alioth-v19';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'world.html', 'blackhole.html', 'Book.html', 'book.html', 'challenge-arena.html', 'study-studio.html', 'study-atlas.html', 'physics-desk.html', 'Index(2).html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map(path => cache.add(path).catch(() => null)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  const own = url.origin === self.location.origin;
  const mathLibrary = ['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname);
  if (request.method !== 'GET' || (!own && !mathLibrary)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    try {
      const response = await fetch(request, {cache:'no-store'});
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      if (cached) return cached;
      throw error;
    }
  })());
});