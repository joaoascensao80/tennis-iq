/**
 * Service worker do Tennis IQ.
 *
 * Objetivo: a aplicacao abre e funciona num court sem rede. Os dados do
 * jogador vivem em localStorage, por isso basta garantir que a casca da
 * aplicacao esta em cache.
 *
 * Estrategia:
 *  - instalacao: pre-cache dos ficheiros da casca;
 *  - navegacao: rede primeiro, cache como alternativa (para apanhar versoes
 *    novas sem obrigar a limpar nada);
 *  - restantes pedidos do mesmo site: cache primeiro, rede em segundo plano;
 *  - pedidos para outros dominios (Supabase): sempre rede, nunca cache.
 *
 * Ao publicar uma versao nova, alterar CACHE.
 */

const CACHE = 'tennisiq-v2.10.0';

const SHELL = [
  '/',
  '/index.html',
  '/config.js',
  '/manifest.webmanifest',
  '/assets/icon.svg',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/src/main.js',
  '/src/styles/tokens.css',
  '/src/styles/base.css',
  '/src/styles/components.css',
  '/src/core/dom.js',
  '/src/core/icons.js',
  '/src/core/store.js',
  '/src/core/sync.js',
  '/src/domain/model.js',
  '/src/domain/scoring.js',
  '/src/domain/stats.js',
  '/src/domain/demo.js',
  '/src/tactics/rules.js',
  '/src/tactics/engine.js',
  '/src/ui/app.js',
  '/src/ui/components.js',
  '/src/ui/uistate.js',
  '/src/ui/views/dashboard.js',
  '/src/ui/views/tactics.js',
  '/src/ui/views/match.js',
  '/src/ui/views/history.js',
  '/src/ui/views/settings.js',
  '/src/ui/views/competitions.js',
  '/src/ui/views/review.js',
  '/src/ui/views/analysis.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase e outros: sempre rede.

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          return response;
        })
        .catch(() => caches.match('/index.html')),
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
    }),
  );
});
