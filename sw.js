// Offline-Cache für die App-Hülle. Version erhöhen, wenn sich Dateien ändern.
const CACHE = 'dodo-v4';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'dodo.js', ...['wave','welcome','thumbs','excited','laugh','shy','sad','think','idea','cards','write','listen','sing','read','check','dance','fire','trophy','sleep'].map((p) => `img/dodo/${p}.webp`), 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // Übersetzungen immer live
  // Netzwerk zuerst, damit Updates sofort ankommen; offline aus dem Cache
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});
