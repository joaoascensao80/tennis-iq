/**
 * Utilitarios minimos de DOM.
 *
 * A aplicacao nao usa framework. Esta camada da-nos tres coisas: interpolacao
 * segura de HTML, delegacao de eventos por atributo `data-action` e um par de
 * atalhos de selecao. Tudo o resto e DOM nativo.
 */

/** Escapa texto para interpolacao segura em HTML. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);
}

/**
 * Template tag que escapa automaticamente cada valor interpolado.
 * Arrays sao concatenados; valores `null`/`undefined`/`false` desaparecem.
 * Para injetar HTML ja construido usa `raw()`.
 */
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i += 1) {
    out += render(values[i]) + strings[i + 1];
  }
  return out;
}

const RAW = Symbol('raw-html');

/** Marca uma string como HTML confiavel (ja escapado a montante). */
export function raw(value) {
  return { [RAW]: String(value ?? '') };
}

function render(value) {
  if (value === null || value === undefined || value === false || value === true) return '';
  if (Array.isArray(value)) return value.map(render).join('');
  if (typeof value === 'object' && RAW in value) return value[RAW];
  return esc(value);
}

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

/** Substitui o conteudo de um elemento por uma string HTML. */
export function mount(target, markup) {
  const el = typeof target === 'string' ? $(target) : target;
  if (el) el.innerHTML = typeof markup === 'string' ? markup : String(markup ?? '');
  return el;
}

/**
 * Delegacao de eventos: liga um unico listener ao documento e despacha
 * para o handler indicado em `data-action`.
 *
 *   <button data-action="match:point" data-side="0">
 *   on('click', { 'match:point': (el, event) => ... })
 */
export function delegate(type, handlers, root = document) {
  root.addEventListener(type, (event) => {
    const el = event.target.closest('[data-action]');
    if (!el || !root.contains(el)) return;
    const handler = handlers[el.dataset.action];
    if (!handler) return;
    handler(el, event);
  });
}

/** Lê os `data-*` de um elemento convertendo numeros quando aplicavel. */
export function dataOf(el) {
  const out = {};
  for (const [key, value] of Object.entries(el.dataset)) {
    out[key] = /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
  }
  return out;
}

/** Anuncia uma mensagem curta. */
export function toast(message, variant = '') {
  let host = $('.toast-host');
  if (!host) {
    host = document.createElement('div');
    host.className = 'toast-host';
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    document.body.append(host);
  }
  const node = document.createElement('div');
  node.className = 'toast' + (variant ? ` toast--${variant}` : '');
  node.textContent = message;
  host.append(node);
  setTimeout(() => node.remove(), 3600);
}

/** Descarrega conteudo gerado como ficheiro. */
export function download(filename, content, mime) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Um `confirm` com texto proprio, devolvido como promessa.
 *
 * A resposta e dada no proprio clique, e nao no evento `close` do elemento:
 * ha navegadores onde esse evento nao chega a disparar, e a promessa ficava
 * pendente para sempre — a acao que dela dependia nunca acontecia e nada o
 * indicava. Ver tambem `openFormDialog`.
 */
export function confirmDialog(message, { confirmLabel = 'Confirmar', danger = false } = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = html`
      <div class="dialog__head"><h2>Confirmar</h2></div>
      <div class="dialog__body"><p>${message}</p></div>
      <div class="dialog__foot">
        <button class="btn btn--ghost" type="button" value="cancel">Cancelar</button>
        <button class="btn ${danger ? 'btn--clay' : ''}" type="button" value="ok">${confirmLabel}</button>
      </div>
    `;

    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      resolve(ok);
    };

    dialog.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button) finish(button.value === 'ok');
    });
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(false);
    });

    document.body.append(dialog);
    dialog.showModal();
  });
}

/** Formata uma data ISO (YYYY-MM-DD) em pt-PT curto. */
export function formatDate(iso, options = { day: '2-digit', month: 'short' }) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('pt-PT', options);
}

/** Percentagem inteira segura. */
export function pct(part, total) {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

/**
 * Diálogo com formulário.
 *
 * Existe porque submeter um `<form method="dialog">` fecha a caixa mas nem
 * sempre dispara o evento `close` — e vários diálogos faziam o seu trabalho
 * nesse evento, pelo que fechavam sem gravar nada. Aqui o trabalho acontece
 * na submissão, que é determinística, e o `close` serve apenas para limpar.
 *
 * `onSubmit` recebe o elemento do diálogo e devolve:
 *   - `{ ok: true, value }`   fecha e resolve com `value`
 *   - `{ ok: false, error }`  mantém aberto e mostra o erro
 *
 * @returns {Promise<any|null>} o valor devolvido, ou `null` se cancelado.
 */
export function openFormDialog({ title, body, confirmLabel = 'Guardar', cancelLabel = 'Cancelar', onSubmit, danger = false }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = html`
      <form novalidate>
        <div class="dialog__head"><h2>${title}</h2></div>
        <div class="dialog__body">
          ${raw(body)}
          <p class="field__error" data-error role="alert"></p>
        </div>
        <div class="dialog__foot">
          <button class="btn btn--ghost" type="button" data-cancel>${cancelLabel}</button>
          <button class="btn ${danger ? 'btn--clay' : ''}" type="submit">${confirmLabel}</button>
        </div>
      </form>
    `;

    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      resolve(value);
    };

    dialog.querySelector('[data-cancel]').addEventListener('click', () => finish(null));
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(null);
    });

    dialog.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const result = onSubmit ? onSubmit(dialog) : { ok: true };
      if (result && result.ok === false) {
        dialog.querySelector('[data-error]').textContent = result.error || 'Verifica os campos.';
        return;
      }
      finish(result && 'value' in result ? result.value : true);
    });

    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('input, select, textarea')?.focus();
  });
}
