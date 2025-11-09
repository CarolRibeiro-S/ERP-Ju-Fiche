const CACHE_NAME = 'ju-fiche-cache-v1';
const STATIC_ASSETS = [
  './public/assets/styles.css',
  './public/assets/app.js',
  './manifest.webmanifest',
  './public/icons/icon-192.png',
  './public/icons/icon-256.png',
  './public/icons/icon-384.png',
  './public/icons/icon-512.png',
  './public/icons/logo2024.jpg',
  'https://cdn.jsdelivr.net/npm/chart.js'
];
const HTML_SHELL = './index.html';

// Install: Pre-cache the HTML shell and static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Service Worker: Caching app shell and static assets');
      // Cache static assets
      cache.addAll(STATIC_ASSETS);
      // Cache the main HTML file separately
      return cache.add(HTML_SHELL);
    }).then(() => self.skipWaiting())
  );
});

// Activate: Clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Service Worker: Clearing old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: Apply mixed caching strategy
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Strategy 1: Network-first for navigation requests (HTML pages)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          // If the network request is successful, cache it and return it
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
          return networkResponse;
        })
        .catch(() => {
          // If the network fails, serve the cached HTML shell
          return caches.match(HTML_SHELL);
        })
    );
    return;
  }

  // Strategy 2: Cache-first for static assets
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      // Return the cached response if it exists
      if (cachedResponse) {
        return cachedResponse;
      }

      // Otherwise, fetch from the network, cache it, and return the response
      return fetch(request).then((networkResponse) => {
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(request, responseClone);
        });
        return networkResponse;
      });
    })
  );
});