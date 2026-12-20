const CACHE = 'gadwelny-v29';
const FILES = ['./', 'index.html', 'styles.css', 'i18n.js', 'i18n-ux.js', 'moods.js', 'morning.js', 'backup.js', 'prayer.js', 'importer.js', 'habits.js', 'trips.js', 'weather.js', 'profile.js', 'native-notify.js', 'today.js', 'quickadd.js', 'tour.js', 'app.js', 'map.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first, so updates show up right away; cache when offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

// Meeting reminder: opens the meeting link.
// Stage reminder: its ✅ button confirms in the background if the app is still running;
// tapping the reminder itself confirms and brings the app up.
self.addEventListener('notificationclick', (e) => {
  const data = e.notification.data || {};
  e.notification.close();
  if (data.url) { e.waitUntil(self.clients.openWindow(data.url)); return; }
  const stage = e.action || data.stage || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const client = list[0];
    if (client) {
      if (stage) client.postMessage({ confirm: stage, key: data.key, ago: data.ago || 0 });
      return e.action ? undefined : client.focus();
    }
    return self.clients.openWindow(stage ? `./?confirm=${stage}&d=${data.key}&ago=${data.ago || 0}` : './');
  }));
});
