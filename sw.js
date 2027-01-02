// Keeps Rise working with no connection. Raise the number with every release: that is what brings the new version to people.
const CACHE = 'rise-20';
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'vendor/supabase-2.120.0.js', 'js/config.js', 'js/data.js', 'js/rules.js', 'js/store.js', 'js/ai.js', 'js/life.js', 'js/bible.js', 'js/light.js', 'js/app.js',
  'fonts/figtree.woff2', 'fonts/ebgaramond-normal.woff2', 'fonts/ebgaramond-italic.woff2', 'tex/paint.webp', 'tex/spirit.webp', 'tex/mind.webp', 'tex/body.webp', 'tex/food.webp', 'icons/icon-192.png', 'art/prodigal.jpg'];
const LATER = ['art/shepherd.jpg', 'art/apprentice.jpg', 'art/builder.jpg', 'art/conqueror.jpg', 'art/king.jpg', 'gif/vigil-prodigal.gif'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('rise-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim(); const c = await caches.open(CACHE); for (const u of LATER) c.add(u).catch(() => {});
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  if (!/(\/|\.(html|js|css|webmanifest|json|jpg|png|webp|gif|woff2))$/.test(u.pathname)) return;   // only Rise's own files, never anyone's data
  e.respondWith((async () => {
    // The Bible never changes, so a book is fetched once and kept through updates.
    if (/\/kjv\/\d+\.json$/.test(u.pathname)) { const k = await caches.open('kjv-1'), had = await k.match(e.request); if (had) return had; const r = await fetch(e.request); if (r.status === 200) k.put(e.request, r.clone()); return r; }
    const c = await caches.open(CACHE), hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;   // one whole version at a time: a new one comes in with a new number above, never in pieces
    const net = fetch(e.request).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r; });
    return net;
  })());
});
