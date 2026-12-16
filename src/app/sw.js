/* sw.js: the desktop app's helper (copied from src/app by the build). Network first: the newest version of the CRM
   always loads when online; the last copy is kept so the app still opens if the internet drops. Data is not touched
   (it lives in the browser's database, shared with the website). */
const CACHE = 'bw-crm-@@VERSION@@';
/* (v19.18.83) a new version saves its offline copy before it takes over. Before, the old copy was cleared and the new
   one stayed empty until the next visit online, so straight after an update the app would not open without internet.
   If this fails (no internet) the old version simply stays in charge and tries again later. */
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(['./', 'manifest.webmanifest'].map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  )
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k != CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
);
self.addEventListener('fetch', (e) => {
  const r = e.request,
    url = new URL(r.url),
    base = new URL(self.registration.scope).pathname;
  if (r.method != 'GET' || url.origin != location.origin) return;
  /* only the CRM page itself (not other pages on the site, which would overwrite it) and the app's icons are kept */
  const page = r.mode == 'navigate' && (url.pathname == base || url.pathname == base + 'index.html'),
    icon = /\/app-sun-(mask-|mac-)?\d+\.png$|manifest(-mac)?\.webmanifest$/.test(url.pathname);
  if (!page && !icon) return;
  const key = page ? './' : r;
  /* the page is checked with the website every time (GitHub lets browsers keep it for 10 minutes), so an app opened
     just after an update gets it straight away; a browser that cannot ask that way just fetches it normally */
  const net = page ? fetch(r, { cache: 'no-cache' }).catch(() => fetch(r)) : fetch(r);
  e.respondWith(
    net
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(key, copy));
        }
        return res;
      })
      .catch(() => caches.match(key).then((m) => m || caches.match('./')))
  );
});
