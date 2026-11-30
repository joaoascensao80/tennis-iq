/**
 * Modo online opcional (Supabase).
 *
 * Modelo de dados: uma unica linha por utilizador na tabela `tennis_state`,
 * com o estado inteiro em JSON e um inteiro `version` usado como controlo de
 * concorrencia optimista. Uma gravacao so e aceite se a versao em base for a
 * que esta sessao leu; caso contrario a sessao bloqueia a sincronizacao e
 * pede ao utilizador que exporte antes de resolver o conflito.
 *
 * A chave publica (`anon` / `publishable`) e visivel no codigo por desenho.
 * A seguranca vem das politicas RLS definidas em supabase/schema.sql.
 * Nunca colocar aqui a service_role nem qualquer segredo.
 */

import { getState, replaceState, setSyncAdapter } from './store.js';
import { emptyState } from '../domain/model.js';

const config = typeof window !== 'undefined' ? window.TENNIS_CONFIG || {} : {};

export const isOnlineMode = Boolean(config.url && config.key);

let session = null;
let version = null;
let blocked = false;
let queue = Promise.resolve();
let statusHandler = () => {};

/** Estado de sincronizacao legivel pela interface. */
export const syncStatus = {
  mode: isOnlineMode ? 'online' : 'local',
  text: isOnlineMode ? 'Sessão por iniciar' : 'Modo local · dados neste navegador',
  ok: true,
};

function setStatus(text, ok = true) {
  syncStatus.text = text;
  syncStatus.ok = ok;
  statusHandler(syncStatus);
}

export function onSyncStatus(handler) {
  statusHandler = handler;
  handler(syncStatus);
}

async function api(path, { method = 'GET', body, token } = {}) {
  const base = String(config.url || '').replace(/\/$/, '');
  const response = await fetch(base + path, {
    method,
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${token ?? session?.access_token ?? config.key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`HTTP ${response.status}${detail ? ` · ${detail.slice(0, 160)}` : ''}`);
  }
  return response.status === 204 ? null : response.json();
}

/**
 * Inicia sessao e carrega (ou cria) a linha de estado do utilizador.
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function login(email, password) {
  try {
    setStatus('A iniciar sessão…');
    session = await api('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email, password },
      token: null,
    });

    let rows = await api(`/rest/v1/tennis_state?owner=eq.${session.user.id}`);
    if (!rows.length) {
      rows = await api('/rest/v1/tennis_state', {
        method: 'POST',
        body: { owner: session.user.id, state: emptyState(), version: 0 },
      });
    }
    version = rows[0].version;
    replaceState(rows[0].state, { persist: true });
    setStatus('Ligado · dados privados');
    setSyncAdapter({ push });
    return { ok: true };
  } catch (error) {
    session = null;
    setStatus('Não foi possível iniciar sessão.', false);
    return { ok: false, error: String(error.message || error) };
  }
}

/**
 * Envia o estado. As gravacoes sao serializadas numa fila para que duas
 * alteracoes rapidas nao disputem a mesma versao.
 */
export function push(state = getState()) {
  if (!isOnlineMode || !session) return Promise.resolve();
  const snapshot = JSON.parse(JSON.stringify(state));
  setStatus('A guardar…');

  queue = queue.then(async () => {
    if (blocked) return;
    try {
      const rows = await api(
        `/rest/v1/tennis_state?owner=eq.${session.user.id}&version=eq.${version}`,
        { method: 'PATCH', body: { state: snapshot, version: version + 1 } },
      );
      if (!Array.isArray(rows) || rows.length !== 1) throw new Error('Conflito de versões');
      version += 1;
      setStatus('Guardado online');
    } catch (error) {
      blocked = true;
      setStatus(
        'Não sincronizado. Exporta uma cópia JSON antes de recarregar e resolve o conflito ou inicia sessão novamente.',
        false,
      );
      console.error('Falha de sincronização:', error);
    }
  });

  return queue;
}

export function isBlocked() {
  return blocked;
}

export function hasSession() {
  return Boolean(session);
}

/** Termina a sessao online depois de confirmar que nao ha gravacoes por enviar. */
export async function logout() {
  if (!isOnlineMode) return false;
  if (blocked) return false;
  await queue;
  session = null;
  version = null;
  setSyncAdapter(null);
  return true;
}
