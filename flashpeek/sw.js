const CACHE = 'flashpeek-1.0.0';
const FILES = ["./", "app.js", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "index.html", "manifest.webmanifest", "privacy.html", "src/parse.js", "styles.css", "vendor/LICENSE-sqljs.txt", "vendor/LICENSES-libs.txt", "vendor/appkit.js", "vendor/engine.js", "vendor/fflate.js", "vendor/kit.js", "vendor/mdlite.js", "vendor/more.js", "vendor/nudge.js", "vendor/pro.js", "vendor/sql-wasm.js", "vendor/sql-wasm.wasm", "vendor/util.js", "vendor/xlsx.js", "vendor/zstd.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => {
    const net = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; }).catch(() => hit || caches.match('index.html'));
    return hit || net;
  }));
});
