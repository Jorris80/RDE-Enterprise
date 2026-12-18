/* RDE service worker — offline shell, CDN library cache, map tile cache */
var VER = 'rde-v1.0.0';
var SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
var OPTIONAL = ['./demo.html', './app.html'];
var CDN = /cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com/;
var TILES = /tile\.openstreetmap\.org|arcgisonline\.com/;
var NEVER = /supabase\.co|script\.google\.com|googleusercontent\.com|googleapis\.com/;
var MAX_TILES = 600;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VER).then(function (c) {
    return c.addAll(SHELL).then(function () { return Promise.all(OPTIONAL.map(function (u) { return c.add(u).catch(function () { }); })); });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('rde-') === 0 && k !== VER && k !== 'rde-tiles'; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function trimTiles() { caches.open('rde-tiles').then(function (c) { c.keys().then(function (k) { if (k.length > MAX_TILES) Promise.all(k.slice(0, k.length - MAX_TILES).map(function (r) { return c.delete(r); })); }); }); }
self.addEventListener('fetch', function (e) {
  var req = e.request, url = req.url;
  if (req.method !== 'GET' || NEVER.test(url)) return; // data & auth always go to the network
  if (TILES.test(url)) {
    e.respondWith(caches.open('rde-tiles').then(function (c) { return fetch(req).then(function (r) { if (r.ok || r.type === 'opaque') { c.put(req, r.clone()); trimTiles(); } return r; }).catch(function () { return c.match(req); }); }));
    return;
  }
  if (CDN.test(url)) {
    e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req).then(function (r) { var cp = r.clone(); caches.open(VER).then(function (c) { c.put(req, cp); }); return r; }); }));
    return;
  }
  if (req.mode === 'navigate' || new URL(url).origin === location.origin) {
    e.respondWith(fetch(req).then(function (r) { var cp = r.clone(); caches.open(VER).then(function (c) { c.put(req, cp); }); return r; }).catch(function () { return caches.match(req, { ignoreSearch: true }).then(function (m) { return m || caches.match('./index.html'); }); }));
  }
});
