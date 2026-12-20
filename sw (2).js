const CACHE = 'moasser-v3';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(ASSETS.map(a => c.add(new Request(a, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function keep(res){
  const a = res.clone(), b = res.clone();
  caches.open(CACHE).then(c => {
    c.put('./index.html', a).catch(() => {});
    c.put('./', b).catch(() => {});
  }).catch(() => {});
  return res;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  if (e.request.mode === 'navigate') {
    // ?offline-test=1 makes the network leg fail on purpose so the offline path can be exercised
    const simulateOffline = new URL(e.request.url).searchParams.has('offline-test');
    const net = simulateOffline
      ? Promise.reject(new Error('offline-test'))
      : fetch(e.request, { cache: 'no-store' });

    e.respondWith(
      net.then(res => keep(res))
         .catch(() => caches.match('./index.html').then(hit => hit || caches.match('./')))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(hit => {
      if (hit) return hit;
      return fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
