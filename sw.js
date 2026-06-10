/* =====================================================
   three breaths - sw.js (service worker)
   network-first with cache fallback. full offline after first visit.
   the api and cross-origin requests bypass the cache.
   bump CACHE_NAME on every shippable change so returning
   users are not served stale files.
   ===================================================== */
var CACHE_NAME = 'three-breaths-2.0.10';
var ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  '/favicon.ico',
  '/humans.txt',
  '/COLOPHON.md',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-512-maskable.png',
  '/icons/apple-touch-icon.png'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(key) {
          return key !== CACHE_NAME;
        }).map(function(key) {
          return caches.delete(key);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(event) {
  var url = new URL(event.request.url);
  /* don't cache cross-origin requests */
  if (url.origin !== self.location.origin) {
    return;
  }
  /* don't cache the api */
  if (url.pathname.startsWith('/api/')) {
    return;
  }
  /* network-first: fresh when online, cached when offline */
  event.respondWith(
    fetch(event.request).then(function(response) {
      return caches.open(CACHE_NAME).then(function(cache) {
        cache.put(event.request, response.clone());
        return response;
      });
    }).catch(function() {
      return caches.match(event.request);
    })
  );
});
