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
import { emptyState, mergeStates } from '../domain/model.js';

const STORAGE_KEY = 'tennisiq.sync.v1';
const SESSION_KEY = 'tennisiq.session.v1';

/**
 * Le a configuracao de sincronizacao.
 *
 * Duas origens, por esta ordem: o que o utilizador introduziu na propria
 * aplicacao (guardado neste navegador) e, se nao houver, o `config.js` do
 * repositorio. A primeira existe para o URL e a chave nao terem de ser
 * escritos no codigo — o que importa num repositorio publico — e para a
 * ligacao se fazer no telemovel sem passar por uma publicacao.
 */
function readConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved?.url && saved?.key) return { url: String(saved.url), key: String(saved.key) };
  } catch {
    /* configuracao ilegivel: cai para o config.js */
  }
  const fromFile = typeof window !== 'undefined' ? window.TENNIS_CONFIG || {} : {};
  return fromFile.url && fromFile.key ? { url: String(fromFile.url), key: String(fromFile.key) } : {};
}

let config = readConfig();

export const isOnlineMode = Boolean(config.url && config.key);

/** A configuracao veio da aplicacao (e nao do config.js)? */
export function isLocallyConfigured() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return Boolean(saved?.url && saved?.key);
  } catch {
    return false;
  }
}

/**
 * Guarda o URL e a chave publica do projeto Supabase neste dispositivo.
 * A aplicacao recarrega a seguir, para arrancar em modo online.
 */
export function configure(url, key) {
  const clean = { url: String(url || '').trim().replace(/\/$/, ''), key: String(key || '').trim() };
  if (!/^https:\/\/[^\s]+\.supabase\.co$/.test(clean.url)) {
    return { ok: false, error: 'O URL do projeto deve ser parecido com https://xxxxxxxx.supabase.co' };
  }
  if (clean.key.length < 20) {
    return { ok: false, error: 'A chave parece demasiado curta. Copia a chave publishable (ou anon).' };
  }
  if (/^sb_secret|service_role/.test(clean.key)) {
    return { ok: false, error: 'Essa é uma chave secreta. Usa a chave publishable (ou anon), que é pública por desenho.' };
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  config = clean;
  return { ok: true };
}

/** Remove a configuracao deste dispositivo e volta ao modo local. */
export function forget() {
  localStorage.removeItem(STORAGE_KEY);
}

let session = null;
let version = null;

/**
 * A sessao fica guardada neste dispositivo.
 *
 * Sem isto, cada abertura da aplicacao pedia outra vez o email e a
 * palavra-passe — inaceitavel num telemovel que se abre entre pontos. Guarda-se
 * o par de tokens que o Supabase devolve e renova-se o acesso com o token de
 * renovacao quando expira, que e exatamente o que a biblioteca oficial faz.
 */
function saveSession(value) {
  session = value;
  try {
    if (!value) localStorage.removeItem(SESSION_KEY);
    else {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          access_token: value.access_token,
          refresh_token: value.refresh_token,
          expires_at: value.expires_at || Math.floor(Date.now() / 1000) + (value.expires_in || 3600),
          user: { id: value.user?.id },
        }),
      );
    }
  } catch {
    /* sem espaco para guardar: a sessao dura so esta visita */
  }
}

function storedSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return saved?.refresh_token && saved?.user?.id ? saved : null;
  } catch {
    return null;
  }
}

/** Ha uma sessao guardada que valha a pena tentar retomar? */
export function hasStoredSession() {
  return isOnlineMode && Boolean(storedSession());
}

/** Troca o token de renovacao por um acesso novo. */
async function refreshSession(saved) {
  const next = await api('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    body: { refresh_token: saved.refresh_token },
    token: null,
  });
  saveSession(next);
  return next;
}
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
/**
 * Inicia sessao e decide o que fazer com os dados.
 *
 * O primeiro login de um dispositivo que ja tem encontros gravados e o
 * momento onde se perdem dados com mais facilidade: a versao anterior
 * substituia sempre o estado local pelo remoto, o que apagava da vista tudo
 * o que estivesse so neste dispositivo. Agora:
 *
 *  - nuvem vazia e dispositivo com dados  -> envia-se o que esta aqui;
 *  - nuvem com dados e dispositivo vazio  -> traz-se o que esta la;
 *  - ambos com dados                      -> juntam-se, sem perguntar nada.
 */
export async function login(email, password) {
  try {
    setStatus('A iniciar sessão…');
    saveSession(
      await api('/auth/v1/token?grant_type=password', {
        method: 'POST',
        body: { email, password },
        token: null,
      }),
    );

    const localState = getState();
    const localCount = localState.matches?.length || 0;

    let rows = await api(`/rest/v1/tennis_state?owner=eq.${session.user.id}`);

    // Primeira vez neste projeto: leva-se o que já existe no dispositivo.
    if (!rows.length) {
      rows = await api('/rest/v1/tennis_state', {
        method: 'POST',
        body: { owner: session.user.id, state: localCount ? localState : emptyState(), version: 0 },
      });
      version = rows[0].version;
      setStatus(localCount ? 'Ligado · dados deste dispositivo enviados' : 'Ligado · dados privados');
      setSyncAdapter({ push });
      return { ok: true, merged: localCount ? 'local' : 'empty' };
    }

    version = rows[0].version;
    const remoteState = rows[0].state || emptyState();
    const remoteCount = remoteState.matches?.length || 0;

    // Nada se descarta: junta-se o que esta no aparelho com o que esta na
    // conta. Era isto que a pergunta "que dados ficam?" resolvia mal, e ao
    // repeti-la em cada sessao so estorvava.
    const merged = mergeStates(localState, remoteState);
    const gained = merged.matches.length - remoteCount;
    replaceState(merged, { persist: true });
    setSyncAdapter({ push });
    if (gained > 0 || localCount > remoteCount) await push(getState());

    setStatus(
      gained > 0
        ? `Ligado · ${gained} ${gained === 1 ? 'encontro enviado' : 'encontros enviados'} deste dispositivo`
        : 'Ligado · dados privados',
    );
    return { ok: true, merged: 'merge', gained };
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

/**
 * Retoma a sessao guardada neste dispositivo, sem pedir credenciais.
 *
 * @returns {Promise<{ ok: boolean }>} `ok` falso manda mostrar o ecra de acesso.
 */
export async function restore() {
  const saved = storedSession();
  if (!saved) return { ok: false };

  try {
    setStatus('A retomar sessão…');
    const fresh = Math.floor(Date.now() / 1000) < (saved.expires_at || 0) - 60;
    if (fresh) session = { ...saved };
    else await refreshSession(saved);

    const rows = await api(`/rest/v1/tennis_state?owner=eq.${session.user.id}`);
    if (!rows.length) {
      const created = await api('/rest/v1/tennis_state', {
        method: 'POST',
        body: { owner: session.user.id, state: getState(), version: 0 },
      });
      version = created[0].version;
    } else {
      version = rows[0].version;
      replaceState(mergeStates(getState(), rows[0].state || emptyState()), { persist: true });
    }

    setSyncAdapter({ push });
    setStatus('Ligado · dados privados');
    return { ok: true };
  } catch (error) {
    // Token expirado ou revogado: pede-se de novo as credenciais.
    saveSession(null);
    session = null;
    version = null;
    setStatus('Sessão expirada. Inicia sessão novamente.', false);
    return { ok: false, error: String(error.message || error) };
  }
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
  saveSession(null);
  session = null;
  version = null;
  setSyncAdapter(null);
  return true;
}
