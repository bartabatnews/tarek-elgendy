/* خدمة العمل دون اتصال — موقع طارق الجندي */
const CACHE = 'tg-9129b703';
const SHELL = ["index.html", "news.html", "archive.html", "search.html", "about.html", "contact.html", "style.css", "app.js", "manifest.webmanifest", "img/logo.jpg", "img/icon-192.png", "fonts/Amiri-Regular.ttf", "fonts/Amiri-Bold.ttf", "data/search.json"];
const IMGS = ["img/7c41de9a2b6f-1.jpg", "img/b91446bf035b-1.jpg", "img/a8b555eb1a6b-1.jpg", "img/06bc6cf4c07b-1.jpg", "img/e40216454615-1.jpg", "img/c9311a99ed27-1.jpg", "img/ea2c3c83702a-1.jpg", "img/b3806991f97a-1.jpg"];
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
