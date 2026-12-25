// Offline-Cache für die App-Hülle. Version erhöhen, wenn sich Dateien ändern.
const CACHE = 'dodo-v10';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'dodo.js', ...['wave','welcome','thumbs','excited','laugh','shy','sad','think','idea','cards','write','listen','sing','read','check','dance','fire','trophy','sleep'].map((p) => `img/dodo/${p}.webp`), 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PUSH_CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || url.pathname.includes('/api/') || e.request.method !== 'GET') return; // live
  // Netzwerk zuerst, damit Updates sofort ankommen; offline aus dem Cache
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});

// ---------- Push: tägliche Lern-Erinnerung ----------
// Der Push vom Server ist leer. Wie viele Wörter fällig sind, hat die App vorher in den Cache geschrieben.
const PUSH_CACHE = 'dodo-push';
const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function reminderText() {
  let count = 0;
  try {
    const res = await (await caches.open(PUSH_CACHE)).match('/__due');
    if (res) count = ((await res.json()).days || {})[localDate(new Date())] || 0;
  } catch (e) { /* allgemeiner Text */ }
  return {
    title: 'Dodo wartet auf dich',
    body: count === 1 ? 'Ein Wort ist fällig. Das schaffst du in 30 Sekunden!'
      : count > 1 ? `${count} Wörter sind fällig. Lust auf eine kurze Runde?`
      : 'Zeit für eine kurze Vokabelrunde!',
  };
}

self.addEventListener('push', (event) => {
  event.waitUntil(reminderText().then((t) => self.registration.showNotification(t.title, {
    body: t.body, tag: 'dodo-reminder', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: './?learn=1' },
  })));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus().then((w) => (w && 'navigate' in w ? w.navigate(url) : w));
    return self.clients.openWindow(url);
  }));
});
