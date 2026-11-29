const CACHE = 'strategy-check-v3';
const FILES = ['./', './index.html', './style.css', './app.js', './share.mjs', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener('activate', event => event.waitUntil(Promise.all([
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('strategy-check-') && k !== CACHE).map(k => caches.delete(k)))),
  self.clients.claim()
])));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Share text, credentials, API responses and private reports are never cached.
  const clean = new Request(url.origin + url.pathname);
  event.respondWith(fetch(event.request).catch(() => caches.match(clean).then(r => r || caches.match('./index.html'))));
});
