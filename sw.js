/* 离线缓存：安装后离线也能打开，数据仍存在本机
   国产自带浏览器对 Cache API 支持参差不齐，全部 try/catch 兜底 */
const CACHE = 'health-diet-v12';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => { /* 某些国产浏览器 addAll 会因为资源 404 整体失败，忽略即可 */ })
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      /* 只清理本应用自己的旧缓存，不影响同域名下的其他版本 */
      .then(keys => Promise.all(
        keys.filter(k => k.indexOf('health-diet-') === 0 && k !== CACHE).map(k => caches.delete(k).catch(() => {}))
      ))
      .then(() => self.clients.claim())
      .catch(() => {})
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;

  /* 打开页面时先走网络，拿到新版本就顺手更新缓存；断网再用缓存 */
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() =>
        caches.match(e.request).then(hit => hit || caches.match('./index.html'))
      )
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
      }).catch(() => hit);
    }).catch(() => fetch(e.request))
  );
});
