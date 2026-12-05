/* BLIMP TECHNOLOGIES: sw.js — offline / maintenance fallback.
   - Precaches the maintenance page + its assets at install time.
   - Navigations: network-first; any failure or non-OK response serves offline.html.
   - Same-origin assets: network-first with cache fallback.
   - Cross-origin requests (Google Sheet prices, Turnstile) and /api/* pass through untouched.
   Only registered on http(s); does nothing on file://. */
'use strict';

var VERSION = 'blimp-offline-v3';
// Canonical URLs (no .html) — Vercel cleanUrls redirects /offline.html -> /offline,
// and a redirect during precache can leave the fallback uncacheable.
var PRECACHE = ['/offline', '/dino.js', '/styles.css'];
var OFFLINE_PAGE = '/offline';

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION)
      // '/offline' is the canonical URL on Vercel (cleanUrls); 'offline.html'
      // covers plain static hosts (python -m http.server, file servers, etc.)
      .then(function (cache) {
        return cache.addAll(PRECACHE).catch(function () {
          return cache.addAll(['offline.html', '/dino.js', '/styles.css']);
        });
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') { return; }

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) { return; }        // external: prices sheet, Turnstile, etc.
  if (url.pathname.indexOf('/api/') === 0) { return; }        // booking API: always live

  if (req.mode === 'navigate') {
    event.respondWith(
      // no-store: a cached copy must not mask a real outage
      fetch(req.url, { cache: 'no-store', credentials: 'same-origin', redirect: 'follow' }).then(function (res) {
        if (res && res.ok) { return res; }
        return offlinePage();
      }).catch(function () {
        return offlinePage();
      })
    );
    return;
  }

  // Same-origin static assets: fresh copy when online, cached copy when offline.
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put(req, copy); });
        return res;
      }
      return caches.match(req).then(function (hit) { return hit || offlinePage(); });
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || offlinePage(); });
    })
  );
});

function offlinePage() {
  return caches.match(OFFLINE_PAGE).then(function (hit) {
    return hit || caches.match('offline.html');
  });
}
