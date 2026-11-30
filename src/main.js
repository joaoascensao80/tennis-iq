/**
 * Ponto de entrada.
 *
 * Carrega o estado guardado, aplica o tema, arranca a interface e regista o
 * service worker que permite usar a aplicacao sem rede em campo.
 */

import { load, getState, subscribe } from './core/store.js';
import { start } from './ui/app.js';

function applyTheme(state) {
  document.documentElement.dataset.theme = state.settings?.theme || 'auto';
}

function boot() {
  const state = load();
  applyTheme(state);
  subscribe(applyTheme);
  start();

  const isDev = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    if (isDev) {
      // Em desenvolvimento o service worker so atrapalha: serviria modulos em
      // cache depois de cada edicao. Remove-se qualquer registo anterior.
      navigator.serviceWorker.getRegistrations?.().then((registrations) => {
        for (const registration of registrations) registration.unregister();
      });
      caches?.keys?.().then((keys) => keys.forEach((key) => caches.delete(key)));
    } else {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {
          /* sem service worker a aplicacao continua a funcionar, apenas sem modo offline */
        });
      });
    }
  }

  // Expoe o estado em desenvolvimento, para inspecao na consola.
  if (isDev) window.tennisIQ = { getState };
}

boot();
