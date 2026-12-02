/* PROPOSAL, NOT REGISTERED ANYWHERE (her yes first). The offline screen for m--k.me.
   Pages always come from the network; this only steps in when a page can't load at all (Wi-Fi dropped, lost signal),
   and then shows /errors/offline.html, which opens the page by itself once the connection is back.
   It never stores a page, so a push is never hidden behind an old copy.
   Register ONLY on m--k.me (her Vantage phone link runs its own helper at the same scope on its relay):
     if ('serviceWorker' in navigator && /(^|\.)m--k\.me$/.test(location.hostname)) navigator.serviceWorker.register('/sw.js');
   Kill switch: replace this file with  self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',()=>self.registration.unregister());  */
var C = 'mk-offline-1', KEEP = ['/errors/offline.html', '/errors/screens.css', '/errors/screens.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(C).then(function (c) { return c.addAll(KEEP); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (u.origin === location.origin && KEEP.indexOf(u.pathname) > 0) return e.respondWith(fetch(e.request).catch(function () { return caches.match(u.pathname); }));   // the offline screen's own two files
  if (e.request.mode !== 'navigate' || e.request.method !== 'GET') return;   // pictures, clips, other scripts: untouched
  e.respondWith(fetch(e.request).catch(function () { return caches.match('/errors/offline.html'); }));
});
