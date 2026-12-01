/**
 * Casca da aplicacao: cabecalho, navegacao, encaminhamento e despacho de
 * accoes. Cada vista e um modulo que declara o que mostrar e como reagir;
 * esta camada nao conhece o conteudo de nenhuma delas.
 */

import { $, mount, html, raw, esc, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { getState, subscribe, update, flush } from '../core/store.js';
import { isOnlineMode, onSyncStatus, syncStatus, hasSession, login, forget, isLocallyConfigured } from '../core/sync.js';
import { derive } from '../domain/scoring.js';
import { ui } from './uistate.js';

import dashboard from './views/dashboard.js';
import tactics from './views/tactics.js';
import match from './views/match.js';
import historyView from './views/history.js';
import settings from './views/settings.js';

const VIEWS = [tactics, match, dashboard, historyView, settings];
const TABS = ['dashboard', 'tactics', 'match', 'history'];
const BY_ID = Object.fromEntries(VIEWS.map((view) => [view.id, view]));

const ROUTES = {
  '#/tatica': 'tactics',
  '#/encontro': 'match',
  '#/desempenho': 'dashboard',
  '#/historico': 'history',
  '#/configuracao': 'settings',
};
const PATHS = Object.fromEntries(Object.entries(ROUTES).map(([path, id]) => [id, path]));

let currentId = 'tactics';
let rendering = false;

/* -------------------------------------------------------------------------
   Encaminhamento
   ------------------------------------------------------------------------- */

export function go(id, { replace = false } = {}) {
  if (!BY_ID[id]) id = 'tactics';
  currentId = id;
  const path = PATHS[id];
  if (location.hash !== path) {
    if (replace) history.replaceState(null, '', path);
    else history.pushState(null, '', path);
  }
  render();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

function routeFromLocation() {
  return ROUTES[location.hash] || 'tactics';
}

/* -------------------------------------------------------------------------
   Render
   ------------------------------------------------------------------------- */

export function render() {
  if (rendering) return;
  rendering = true;
  try {
    const state = getState();
    const view = BY_ID[currentId];
    renderHeader(view, state);
    mount('#main', `<div class="view is-active">${view.render(state)}</div>`);
    renderTabs(state);
    view.afterRender?.($('#main'), state);
  } finally {
    rendering = false;
  }
}

function renderHeader(view, state) {
  const head = view.header?.(state) || { title: view.title, subtitle: view.subtitle };
  mount(
    '#header',
    html`
      <div class="app-header__inner">
        <div class="app-header__top">
          <div>
            <h1 class="app-header__title">${raw(head.titleHtml || esc(head.title))}</h1>
            ${head.subtitle ? raw(`<p class="app-header__subtitle">${esc(head.subtitle)}</p>`) : ''}
          </div>
          <button type="button" class="app-header__action" data-action="app:settings"
                  aria-label="Configuração" title="Configuração">${raw(icon('gear'))}</button>
        </div>
        ${head.strip ? raw(head.strip) : ''}
        ${isOnlineMode
          ? raw(
              `<span class="sync-chip ${syncStatus.ok ? '' : 'sync-chip--bad'}">` +
                `<i class="sync-chip__dot"></i>${esc(syncStatus.text)}</span>`,
            )
          : ''}
      </div>
    `,
  );
}

function renderTabs(state) {
  const live = state.active ? derive(state.active) : null;
  mount(
    '#tabbar',
    TABS.map((id) => {
      const view = BY_ID[id];
      const active = id === currentId;
      const dot = id === 'match' && state.active && !live?.complete;
      return html`
        <button type="button" class="tabbar__btn" data-action="app:go" data-view="${id}"
                ${raw(active ? 'aria-current="page"' : '')}>
          ${raw(icon(view.icon))}
          <span>${view.tab}</span>
          ${dot ? raw('<i class="tabbar__dot"></i>') : ''}
        </button>
      `;
    }).join(''),
  );
}

/* -------------------------------------------------------------------------
   Accoes
   ------------------------------------------------------------------------- */

const globalActions = {
  'app:go': (el) => go(el.dataset.view),
  'app:settings': () => go('settings'),
  'app:back': () => history.back(),
};

/** Interface passada a cada accao de vista. */
const api = {
  go,
  render,
  update,
  get state() {
    return getState();
  },
  ui,
  toast,
  flush,
};

/** Elementos cujo clique pertence ao navegador, não a uma ação da vista. */
const FORM_CONTROLS = new Set(['SELECT', 'INPUT', 'TEXTAREA', 'OPTION']);

function dispatch(event) {
  const el = event.target.closest('[data-action]');
  // Um <form data-action> e tratado pelo listener de `submit`. Sem esta
  // guarda, qualquer clique ou alteracao dentro do formulario subiria ate ele
  // e dispararia a submissao.
  if (!el || el.tagName === 'FORM') return;
  const name = el.dataset.action;
  const view = BY_ID[currentId];
  const handler = view.actions?.[name] || globalActions[name];
  if (!handler) return;
  if (el.tagName === 'BUTTON' && el.type !== 'submit') event.preventDefault();
  handler(el, event, api);
}

/* -------------------------------------------------------------------------
   Arranque
   ------------------------------------------------------------------------- */

export function start() {
  // Um clique num campo de formulário não é uma ação: se o fosse, tocar num
  // <select> correria o handler, que redesenha a vista e destrói o elemento
  // antes de a lista chegar a abrir. Esses casos tratam-se em `change`.
  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-action]');
    if (el && FORM_CONTROLS.has(el.tagName)) return;
    dispatch(event);
  });
  document.addEventListener('change', (event) => {
    const el = event.target.closest('[data-action]');
    if (!el || el.tagName === 'BUTTON') return;
    dispatch(event);
  });
  document.addEventListener('input', (event) => {
    const el = event.target.closest('[data-input]');
    if (!el) return;
    const view = BY_ID[currentId];
    view.actions?.[el.dataset.input]?.(el, event, api);
  });
  document.addEventListener('submit', (event) => {
    const form = event.target.closest('form[data-action]');
    if (!form) return;
    event.preventDefault();
    const view = BY_ID[currentId];
    (view.actions?.[form.dataset.action] || globalActions[form.dataset.action])?.(form, event, api);
  });

  document.addEventListener('tenisiq:storage-error', (event) => toast(event.detail, 'bad'));

  window.addEventListener('popstate', () => {
    currentId = routeFromLocation();
    render();
  });

  subscribe(() => render());
  onSyncStatus(() => {
    if (currentId) renderHeader(BY_ID[currentId], getState());
  });

  currentId = routeFromLocation();

  if (isOnlineMode && !hasSession()) {
    renderLogin();
    return;
  }
  render();
}

/** Ecra de autenticacao do modo online. */
function renderLogin() {
  mount(
    '#header',
    html`
      <div class="app-header__inner">
        <h1 class="app-header__title">TENNIS <em>IQ</em></h1>
        <p class="app-header__subtitle">O teu jogo. Os teus dados. As tuas decisões.</p>
      </div>
    `,
  );
  mount('#tabbar', '');
  $('#tabbar').classList.add('hidden');
  mount(
    '#main',
    html`
      <form class="card stack" data-action="auth:login" style="max-width:420px;margin:0 auto">
        <header class="card__head">${raw(icon('users'))}<h2 class="card__title">Acesso privado</h2></header>
        <div class="field">
          <label class="field__label" for="email">Email</label>
          <input id="email" type="email" autocomplete="username" required />
        </div>
        <div class="field">
          <label class="field__label" for="password">Palavra-passe</label>
          <input id="password" type="password" autocomplete="current-password" required />
        </div>
        <button class="btn btn--block" type="submit">Entrar</button>
        <p id="loginError" class="field__error" role="alert"></p>
      </form>
      ${isLocallyConfigured()
        ? raw(
            `<button class="btn btn--ghost btn--block" style="max-width:420px;margin:var(--space-3) auto 0" ` +
              `data-action="auth:offline">Continuar sem sincronizar</button>`,
          )
        : ''}
    `,
  );

  $('#main form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('#main form button[type="submit"]');
    button.disabled = true;
    $('#loginError').textContent = '';

    const result = await login($('#email').value, $('#password').value, chooseDataSource);
    button.disabled = false;

    if (!result.ok) {
      if (result.cancelled) return;
      $('#loginError').textContent =
        'Não foi possível iniciar sessão ou carregar os dados. Verifica o URL, a chave e as credenciais.';
      return;
    }
    $('#tabbar').classList.remove('hidden');
    render();
    if (result.merged === 'local') toast('Os encontros deste dispositivo foram enviados para a tua conta.');
  });

  const offline = $('[data-action="auth:offline"]');
  if (offline) {
    offline.addEventListener('click', () => {
      forget();
      location.reload();
    });
  }
}

/**
 * Os dois lados tem encontros: quem manda?
 *
 * Perguntar e obrigatorio — escolher sozinho apagaria da vista o trabalho de
 * um dos dispositivos. O dialogo diz quantos encontros ha de cada lado.
 */
function chooseDataSource({ local, remote }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = html`
      <div class="dialog__head"><h2>Que dados ficam?</h2></div>
      <div class="dialog__body">
        <p class="small">
          A tua conta tem <b>${remote}</b> ${remote === 1 ? 'encontro' : 'encontros'} e este dispositivo tem
          <b>${local}</b>. Só um dos lados pode ficar.
        </p>
        <p class="small muted">
          Se tiveres encontros diferentes em cada lado, cancela, exporta uma cópia JSON do que está aqui e volta a
          entrar: depois podes restaurá-la por cima.
        </p>
      </div>
      <div class="dialog__foot" style="flex-direction:column">
        <button class="btn btn--block" value="remote">Usar os da conta (${remote})</button>
        <button class="btn btn--ghost btn--block" value="local">Enviar os deste dispositivo (${local})</button>
        <button class="btn btn--danger btn--block" value="">Cancelar</button>
      </div>
    `;
    dialog.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button) dialog.close(button.value);
    });
    dialog.addEventListener('close', () => {
      const value = dialog.returnValue;
      dialog.remove();
      resolve(value === 'remote' || value === 'local' ? value : null);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}
