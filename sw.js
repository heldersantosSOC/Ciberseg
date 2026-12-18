// Service worker: funciona offline depois da 1.ª visita.
// Ao alterar ficheiros ou casos, sobe a versão para forçar a atualização.
const VERSION = "ciberseg-v2";
const SHELL = [
  "./", "index.html", "manifest.webmanifest",
  "css/styles.css", "js/app.js", "js/grade.js", "js/store.js",
  "assets/logo.svg", "assets/icons/icon-192.png", "assets/icons/icon-512.png",
  "data/index.json",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Rede primeiro para os dados (casos novos aparecem logo); cache primeiro para o resto.
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;

  if (url.pathname.includes("/data/")) {
    e.respondWith(
      fetch(e.request)
        .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res;
  })));
});
