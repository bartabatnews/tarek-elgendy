/* خدمة العمل دون اتصال — موقع طارق الجندي */
const CACHE = 'tg-21c10479';
const SHELL = ["index.html", "news.html", "archive.html", "search.html", "about.html", "contact.html", "style.css", "app.js", "manifest.webmanifest", "img/logo.jpg", "img/icon-192.png", "fonts/Amiri-Regular.ttf", "fonts/Amiri-Bold.ttf", "data/search.json"];
const IMGS = ["img/4244fd21f963-1.jpg", "img/79b60f869e5c-1.jpg", "img/b0ba74bf237e-1.jpg", "img/13ad36aef871-1.jpg", "img/1afaff41e762-1.jpg", "img/ef257d7efbcf-1.jpg", "img/48a0c48a213a-1.jpg", "img/7acce93df264-1.jpg", "img/e3bbb0b09539-1.jpg", "img/b5e27ab32782-1.jpg"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.destination === 'image') {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }).catch(() => hit))));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    return res;
  }).catch(() => caches.match(req).then(hit => hit || caches.match('index.html'))));
});
