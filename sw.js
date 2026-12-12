/* خدمة العمل دون اتصال — موقع طارق الجندي */
const CACHE = 'tg-f71596dc';
const SHELL = ["index.html", "news.html", "archive.html", "search.html", "about.html", "contact.html", "style.css", "app.js", "manifest.webmanifest", "img/logo.jpg", "img/icon-192.png", "fonts/Amiri-Regular.ttf", "fonts/Amiri-Bold.ttf", "data/search.json"];
const IMGS = ["img/6a7e1ea93975-1.jpg", "img/3135fdff6e45-1.jpg", "img/69886d3db219-1.jpg", "img/62a910362619-1.jpg", "img/58ed96465731-1.jpg", "img/58ed96465731-1.jpg"];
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
