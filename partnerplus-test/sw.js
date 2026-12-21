const CACHE = 'partnerplus-test-0.16.0-4ea51859';
const PREFIX = 'partnerplus-test-';
const FILES = ["./","index.html","styles.css","app.js","umgebung.js","core.js","sync.js","cloud.js","excel.js","sql-wasm.js","sql-wasm.wasm","exceljs.min.js","manifest.webmanifest","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png"];
// Eigener Cache = PREFIX + Versionsnummer (z. B. 'partnerplus-0.13.3-…'); 'partnerplus-test-…' gehört dem Testsystem
const eigener = k => k.startsWith(PREFIX) && /^[0-9]/.test(k.slice(PREFIX.length));
// Beim Installieren am Browser-Cache vorbei laden (cache: 'reload'), sonst landen alte Dateien im neuen Cache
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => fetch(new Request(f, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return c.put(f, r); })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && eigener(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
