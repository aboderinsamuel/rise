// Keeps Rise working with no connection. Raise the number when art, fonts or textures change.
const CACHE = 'rise-8';
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'vendor/supabase-2.120.0.js', 'js/config.js', 'js/data.js', 'js/rules.js', 'js/store.js', 'js/ai.js', 'js/widget.js', 'js/light.js', 'js/app.js',
  'fonts/figtree.woff2', 'fonts/ebgaramond-normal.woff2', 'fonts/ebgaramond-italic.woff2', 'tex/paint.webp', 'tex/spirit.webp', 'tex/mind.webp', 'tex/body.webp', 'tex/food.webp', 'icons/icon-192.png', 'art/prodigal.jpg'];
const LATER = ['art/shepherd.jpg', 'art/apprentice.jpg', 'art/builder.jpg', 'art/conqueror.jpg', 'art/king.jpg', 'gif/vigil-prodigal.gif'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('rise-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim(); const c = await caches.open(CACHE); for (const u of LATER) c.add(u).catch(() => {});
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  const heavy = /\/(art|gif|fonts|tex|icons)\//.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(e.request, { ignoreSearch: true });
    if (heavy && hit) return hit;
    const net = fetch(e.request).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r; });
    if (!hit) return net;
    // Newest code when the connection is good; the saved copy when it is slow or gone.
    return Promise.race([net.catch(() => hit), new Promise(r => setTimeout(() => r(hit), 2500))]);
  })());
});
// Nudges. Nothing private is in them, because they show on the lock screen.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(Promise.all([self.registration.showNotification(d.title || 'Rise', { body: d.body || 'Your day is waiting.', icon: 'icons/icon-192.png', tag: d.go || 'rise', data: d.go || '' }), d.left && navigator.setAppBadge ? navigator.setAppBadge(d.left).catch(() => {}) : null]));
});
self.addEventListener('notificationclick', e => { e.notification.close(); const go = e.notification.data; e.waitUntil((async () => {
  const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0]; if (c) { await c.focus(); c.postMessage({ go }); } else await self.clients.openWindow('./' + go);
})()); });
