/**
 * Contentor de estado.
 *
 * Um unico objeto de estado, mutado atraves de `update()`. Depois de cada
 * mutacao o estado e persistido e os subscritores sao notificados. A camada
 * de sincronizacao online regista-se como adaptador adicional; o
 * armazenamento local acontece sempre, mesmo em modo online, para que um
 * encontro em curso sobreviva a uma falha de rede em campo.
 */

import { emptyState, normalizeState } from '../domain/model.js';

const STORAGE_KEY = 'tennisiq.state.v2';
const LEGACY_KEYS = ['tennisIQ-release-local-v1'];

let state = emptyState();
const listeners = new Set();
let adapter = null;
let saveTimer = null;
let dirty = false;

/** Carrega o estado guardado neste navegador (incluindo versoes anteriores). */
export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const key of LEGACY_KEYS) {
        const legacy = localStorage.getItem(key);
        if (legacy) {
          raw = legacy;
          break;
        }
      }
    }
  } catch {
    raw = null;
  }

  try {
    state = normalizeState(raw ? JSON.parse(raw) : null);
  } catch {
    state = emptyState();
  }
  return state;
}

export function getState() {
  return state;
}

/** Substitui integralmente o estado (restauro de cópia, sessão online). */
export function replaceState(next, { persist = true } = {}) {
  state = normalizeState(next);
  if (persist) schedulePersist();
  notify();
  return state;
}

/**
 * Aplica uma mutacao ao estado.
 * @param {(draft: object) => void} mutator
 * @param {{ silent?: boolean, persist?: boolean }} [options]
 */
export function update(mutator, options = {}) {
  mutator(state);
  if (options.persist !== false) schedulePersist();
  if (!options.silent) notify();
  return state;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  for (const listener of listeners) listener(state);
}

/** Regista o adaptador de sincronizacao online. */
export function setSyncAdapter(next) {
  adapter = next;
}

function schedulePersist() {
  dirty = true;
  persistLocal();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 600);
}

function persistLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Não foi possível guardar localmente:', error);
    notifyStorageFailure();
  }
}

let warned = false;
function notifyStorageFailure() {
  if (warned) return;
  warned = true;
  document.dispatchEvent(
    new CustomEvent('tenisiq:storage-error', {
      detail: 'Não foi possível guardar neste navegador. Exporta uma cópia JSON.',
    }),
  );
}

/** Forca a gravacao pendente (local e, se existir, remota). */
export async function flush() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!dirty) return;
  dirty = false;
  persistLocal();
  if (adapter) await adapter.push(state);
}

/** Exportacao integral em JSON. */
export function exportJSON() {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}

/** Validacao minima de uma cópia antes de a aceitar. */
export function isValidBackup(data) {
  return Boolean(data) && typeof data === 'object' && Array.isArray(data.matches);
}

/** Grava antes de a pagina ser fechada. */
window.addEventListener('pagehide', () => {
  if (dirty) persistLocal();
});
