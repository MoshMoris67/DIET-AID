/* Diet Aid service worker.
   - App shell + static assets: cache-first (versioned).
   - Navigations: network-first with an offline fallback page.
   - NEVER caches authenticated areas, API responses, Supabase calls or non-GET requests (health & payment data stay off disk). */
const VERSION = 'v2';
const STATIC = `dietaid-static-${VERSION}`;
const PRECACHE = ['/offline.html', '/icons/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png'];
const PRIVATE = [/^\/cart/, /^\/consultation/, /^\/notifications/, /^\/checkout/, /^\/account/, /^\/nutritionist(?!s)/, /^\/admin/, /^\/auth/, /^\/api/, /^\/book/, /^\/payments/, /^\/login/, /^\/register/, /^\/reset-password/];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('dietaid-') && k !== STATIC).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (PRIVATE.some((re) => re.test(url.pathname))) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); return res; })));
  }
});
