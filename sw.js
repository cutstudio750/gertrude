/* ============================================================
   GERTRUDE STOCK — sw.js
   Service worker minimal : met en cache l'app shell pour un
   fonctionnement hors-ligne. Chemins relatifs uniquement
   (compatible GitHub Pages, quel que soit le sous-dossier).
   ============================================================ */

const CACHE_NAME = 'gertrude-stock-v2';

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './db.js',
  './sync.js',
  './dashboard.js',
  './ventes.js',
  './stock.js',
  './achats.js',
  './depenses.js',
  './statistiques.js',
  './parametres.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Stratégie : cache d'abord pour les fichiers de l'app, réseau sinon (avec repli sur le cache).
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          // On ne met en cache que les réponses valides de même origine (pas les CDN externes)
          if (res && res.status === 200 && req.url.startsWith(self.location.origin)) {
            const resClone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
