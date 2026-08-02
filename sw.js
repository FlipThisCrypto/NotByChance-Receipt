const CACHE = 'nbc-receipt-v2';
const ASSETS = ['./', './index.html', './manifest.json', './icon-128.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' }))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const isHtml = req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html');

  if (isHtml) {
    // Network-first for the page itself so a new deploy is visible on next load.
    event.respondWith(
      fetch(req)
        .then(resp => {
          const copy = resp.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
          return resp;
        })
        .catch(() => caches.match(req).then(resp => resp || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first for static assets (icons, manifest), populating on first fetch.
  event.respondWith(
    caches.match(req).then(resp => {
      if (resp) return resp;
      return fetch(req).then(networkResp => {
        const copy = networkResp.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
        return networkResp;
      });
    })
  );
});
