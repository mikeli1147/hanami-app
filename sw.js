// Opens without a signal: always tries the newest version first, falls back to the last one seen.
const C = 'hanami-2', FILES = ['./', 'app.css', 'logic.js', 'plan.js', 'talk.js', 'demo.js', 'store.js', 'config.js', 'app.js', 'fb.js', 'icon-192.png'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/__/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put(e.request, x)); } return r; }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('./')))); });
