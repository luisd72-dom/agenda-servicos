const VERSION = '1.3.1';
const CACHE = `agenda-${VERSION}`;
const SHELL = './index.html';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './css/views.css',
  './js/app.js',
  './js/app-extras.js',
  './js/boot.js',
  './js/dates.js',
  './js/money.js',
  './js/domain.js',
  './js/summary.js',
  './js/db.js',
  './js/repo.js',
  './js/backup.js',
  './js/files.js',
  './js/license-key.js',
  './js/license.js',
  './js/license-store.js',
  './js/license-runtime.js',
  './js/license-request.js',
  './js/pdf-actions.js',
  './js/pwa.js',
  './js/pdf/writer.js',
  './js/pdf/layout.js',
  './js/pdf/report.js',
  './js/ui/dom.js',
  './js/ui/sheet.js',
  './js/ui/toast.js',
  './js/ui/calendar.js',
  './js/ui/agenda.js',
  './js/ui/day-sheet.js',
  './js/ui/month-picker.js',
  './js/ui/month-nav.js',
  './js/ui/new-service.js',
  './js/ui/service-item.js',
  './js/ui/service-sheet.js',
  './js/ui/service-actions.js',
  './js/ui/acumulado.js',
  './js/ui/relatorios.js',
  './js/ui/definicoes.js',
  './js/ui/owner-card.js',
  './js/ui/license-card.js',
  './js/ui/license-notice.js',
  './js/ui/backup-ui.js',
  './js/ui/backup-help.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => Promise.all(
      ASSETS.map((asset) => {
        const request = new Request(asset, { cache: 'reload' });
        return fetch(request).then((response) => {
          if (!response.ok) throw new Error(`Falha ao pré-carregar ${asset}`);
          return cache.put(asset, response);
        });
      })
    ))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(SHELL, copy));
          }
          return response;
        })
        .catch(() => caches.match(SHELL).then((cached) => cached || caches.match('./')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
