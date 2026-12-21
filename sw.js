const CACHE_NAME = 'sarsak-mall-pwa-v6';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.all(
        ASSETS.map(url =>
          fetch(new Request(url, { cache: 'reload' }))
            .then(res => {
              if (res && res.ok) return cache.put(url, res);
            })
            .catch(() => {})
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() =>
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
          list.forEach(client => {
            try { client.postMessage({ type: 'SW_UPDATED', version: CACHE_NAME }); } catch (e) {}
          });
        })
      )
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  let reqUrl;
  try {
    reqUrl = new URL(event.request.url);
  } catch (e) {
    return;
  }
  // Never intercept cross-origin requests (e.g., Firebase Auth/Firestore, CDN, Google Maps)
  if (reqUrl.origin !== self.location.origin) return;

  const isDocOrConfig =
    event.request.mode === 'navigate' ||
    reqUrl.pathname.endsWith('/') ||
    reqUrl.pathname.endsWith('.html') ||
    reqUrl.pathname.endsWith('sw.js') ||
    reqUrl.pathname.endsWith('manifest.json');

  const fetchOpts = isDocOrConfig ? { cache: 'no-store' } : {};

  event.respondWith(
    fetch(event.request, fetchOpts)
      .then(res => {
        if (res && res.ok && !reqUrl.pathname.endsWith('sw.js')) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then(r => {
          if (r) return r;
          if (isDocOrConfig) return caches.match('./index.html');
          return Response.error();
        })
      )
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./');
    })
  );
});
