// Modo offline do app instalado: guarda o app na primeira visita e usa a rede quando houver,
// para as atualizações chegarem; sem internet, abre a cópia guardada.
const CACHE = 'laboratorio-v1';
const ARQUIVOS = ['./', './index.html', './laboratorio.html', './manifest.webmanifest', './icones/icone-192.png', './icones/icone-256.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Lichess, Chess.com etc. vão direto
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./laboratorio.html'))));
});
