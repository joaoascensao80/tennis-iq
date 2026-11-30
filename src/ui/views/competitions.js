/**
 * Gestao de competicoes, partilhada pelas vistas que precisam de escolher ou
 * criar uma. Os nomes sao unicos ignorando maiusculas, acentos e espacos
 * redundantes; renomear atualiza tambem os encontros ja registados.
 */

import { html, raw, esc, toast } from '../../core/dom.js';
import { nameKey } from '../../domain/model.js';

/** Opcoes para um `<select>` de competicao. */
export function competitionOptions(state, includeName = '') {
  return state.competitions
    .filter((c) => !c.archived || c.name === includeName)
    .map((c) => ({ value: c.name, label: c.archived ? `${c.name} (arquivada)` : c.name }));
}

/**
 * Acrescenta uma competicao.
 * @returns {{ ok: boolean, name?: string, error?: string }}
 */
export function addCompetition(api, rawName) {
  const name = String(rawName || '').normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!name) return { ok: false, error: 'Introduz o nome da competição.' };

  const existing = api.state.competitions.find((c) => nameKey(c.name) === nameKey(name));
  if (existing) {
    return {
      ok: false,
      error: existing.archived
        ? 'Esta competição está arquivada. Reativa-a na Configuração.'
        : 'Já existe uma competição com este nome.',
    };
  }

  api.update((draft) => {
    draft.competitions.push({ name, archived: false });
  });
  return { ok: true, name };
}

/** Renomeia uma competicao e propaga o novo nome aos encontros. */
export function renameCompetition(api, index, rawName) {
  const name = String(rawName || '').normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!name) return { ok: false, error: 'Introduz o nome da competição.' };

  const clash = api.state.competitions.some((c, i) => i !== index && nameKey(c.name) === nameKey(name));
  if (clash) return { ok: false, error: 'Já existe uma competição com este nome.' };

  api.update((draft) => {
    const previous = draft.competitions[index].name;
    draft.competitions[index].name = name;
    for (const match of [...draft.matches, ...(draft.active ? [draft.active] : [])]) {
      if (match.competition === previous) match.competition = name;
    }
  });
  return { ok: true, name };
}

/** Arquiva ou reativa uma competicao. */
export function toggleCompetition(api, index) {
  api.update((draft) => {
    draft.competitions[index].archived = !draft.competitions[index].archived;
  });
}

/**
 * Abre o dialogo de criacao de competicao.
 * @param {object} api interface de accoes da vista
 * @param {(name: string) => void} [onCreated]
 */
export function openCompetitionDialog(api, onCreated) {
  const dialog = document.createElement('dialog');
  dialog.innerHTML = html`
    <form method="dialog">
      <div class="dialog__head"><h2>Nova competição</h2></div>
      <div class="dialog__body">
        <div class="field">
          <label class="field__label" for="nc-name">Nome da competição</label>
          <input id="nc-name" maxlength="150" required placeholder="Ex.: XI Edição All Around" />
          <span class="field__error" id="nc-error" role="alert"></span>
        </div>
      </div>
      <div class="dialog__foot">
        <button class="btn btn--ghost" type="button" data-close>Cancelar</button>
        <button class="btn" value="ok">Criar e selecionar</button>
      </div>
    </form>
  `;

  const form = dialog.querySelector('form');
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close(''));

  form.addEventListener('submit', (event) => {
    const input = dialog.querySelector('#nc-name');
    const result = addCompetition(api, input.value);
    if (!result.ok) {
      event.preventDefault();
      dialog.querySelector('#nc-error').textContent = result.error;
      return;
    }
    dialog.dataset.created = result.name;
  });

  dialog.addEventListener('close', () => {
    const created = dialog.dataset.created;
    dialog.remove();
    if (created) {
      onCreated?.(created);
      toast(`Competição "${created}" criada.`);
    }
  });

  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('#nc-name').focus();
}

/** Lista de competicoes para a vista de configuracao. */
export function competitionList(state) {
  if (!state.competitions.length) return '<p class="muted small">Sem competições.</p>';
  return state.competitions
    .map((competition, index) => {
      const used = state.matches.filter((m) => m.competition === competition.name).length;
      return html`
        <div class="row row-between" style="padding:var(--space-2) 0;border-bottom:1px solid var(--border)">
          <span class="grow">
            <b>${competition.name}</b>
            ${competition.archived ? raw('<span class="pill"> arquivada</span>') : ''}
            <br /><span class="xsmall muted">${used} ${used === 1 ? 'encontro' : 'encontros'}</span>
          </span>
          <button type="button" class="btn btn--ghost btn--sm" data-action="settings:renameComp" data-index="${index}">Renomear</button>
          <button type="button" class="btn btn--ghost btn--sm" data-action="settings:toggleComp" data-index="${index}">
            ${competition.archived ? 'Reativar' : 'Arquivar'}
          </button>
        </div>
      `;
    })
    .join('');
}

/** Dialogo de renomeacao. */
export function openRenameDialog(api, index) {
  const current = api.state.competitions[index];
  const dialog = document.createElement('dialog');
  dialog.innerHTML = html`
    <form method="dialog">
      <div class="dialog__head"><h2>Renomear competição</h2></div>
      <div class="dialog__body">
        <div class="field">
          <label class="field__label" for="rc-name">Nome</label>
          <input id="rc-name" maxlength="150" required value="${esc(current.name)}" />
          <span class="field__hint">Os encontros já registados passam a usar o novo nome.</span>
          <span class="field__error" id="rc-error" role="alert"></span>
        </div>
      </div>
      <div class="dialog__foot">
        <button class="btn btn--ghost" type="button" data-close>Cancelar</button>
        <button class="btn" value="ok">Guardar</button>
      </div>
    </form>
  `;
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close(''));
  dialog.querySelector('form').addEventListener('submit', (event) => {
    const result = renameCompetition(api, index, dialog.querySelector('#rc-name').value);
    if (!result.ok) {
      event.preventDefault();
      dialog.querySelector('#rc-error').textContent = result.error;
    }
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
