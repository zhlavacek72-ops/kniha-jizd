// Nejdřív síť (ať se projeví nová verze), bez signálu uložená kopie.
const C = 'kniha-7', F = ['./', 'index.html', 'app.js', 'logika.js', 'cteni.js', 'sdileni.js', 'napoveda.js', 'obrazky.js', 'styl.css', 'pismo/overpass.woff2', 'pismo/overpass-ext.woff2', 'manifest.webmanifest', 'ikona.svg', 'ikona-180.png', 'ikona-192.png', 'ikona-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(F.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('kniha-') && x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Čtečka má přes 7 MB a nemění se: stáhne se jednou a dál jen z paměti telefonu.
  if (e.request.url.includes('/cteni/')) {
    e.respondWith(caches.open('cteni-1').then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  // GitHub Pages dovoluje držet soubory 10 minut. Ověření u serveru zabrání míchání staré a nové verze.
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then((r) => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then((c) => c.put(e.request, k))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
