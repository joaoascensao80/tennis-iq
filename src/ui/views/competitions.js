/**
 * Gestao de competicoes, partilhada pelas vistas que precisam de escolher ou
 * criar uma. Os nomes sao unicos ignorando maiusculas, acentos e espacos
 * redundantes; renomear atualiza tambem os encontros ja registados.
 */

import { html, raw, toast, openFormDialog } from '../../core/dom.js';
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
  openFormDialog({
    title: 'Nova competição',
    confirmLabel: 'Criar e selecionar',
    body: html`
      <div class="field">
        <label class="field__label" for="nc-name">Nome da competição</label>
        <input id="nc-name" maxlength="150" placeholder="Ex.: XI Edição All Around" />
      </div>
    `,
    onSubmit: (dialog) => {
      const result = addCompetition(api, dialog.querySelector('#nc-name').value);
      return result.ok ? { ok: true, value: result.name } : { ok: false, error: result.error };
    },
  }).then((name) => {
    if (!name) return;
    onCreated?.(name);
    toast(`Competição "${name}" criada.`);
  });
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
  openFormDialog({
    title: 'Renomear competição',
    body: html`
      <div class="field">
        <label class="field__label" for="rc-name">Nome</label>
        <input id="rc-name" maxlength="150" value="${current.name}" />
        <span class="field__hint">Os encontros já registados passam a usar o novo nome.</span>
      </div>
    `,
    onSubmit: (dialog) => {
      const result = renameCompetition(api, index, dialog.querySelector('#rc-name').value);
      return result.ok ? { ok: true, value: result.name } : { ok: false, error: result.error };
    },
  });
}
