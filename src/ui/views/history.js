/**
 * Vista "Histórico": encontros registados, adversarios, confronto direto,
 * padroes detetados e gestao dos dados (exportar, importar, apagar).
 */

import { html, raw, esc, toast, confirmDialog, download, formatDate, openFormDialog } from '../../core/dom.js';
import { icon } from '../../core/icons.js';
import {
  SURFACES,
  VENUES,
  FORMATS,
  HANDS,
  OPPONENT_TRAITS,
  UNCOMFORTABLE_BALLS,
  RESULTS,
  ENDINGS,
  DECIDERS,
  normalizeMatch,
  validateBackup,
  ensureOpponent,
  resultFor,
  nameKey,
} from '../../domain/model.js';
import { derive, compactScore, scoreline, setIsWon, formatOf, decidingSetIndex } from '../../domain/scoring.js';
import { opponents, patterns } from '../../domain/stats.js';
import { TACTIC_BY_ID } from '../../tactics/rules.js';
import { exportJSON, replaceState } from '../../core/store.js';
import {
  card,
  switcher,
  filterBar,
  matchRow,
  empty,
  field,
  select,
  chipGroup,
  ratingRow,
} from '../components.js';
import { ui, setUi } from '../uistate.js';
import { competitionOptions } from './competitions.js';
import { analysisSummaryLine } from './analysis.js';

/* --- Filtros -------------------------------------------------------------- */

const FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'Terra batida', label: 'Terra batida', icon: 'court' },
  { value: 'Rápido', label: 'Rápido', icon: 'court' },
  { value: 'Coberto', label: 'Coberto', icon: 'roof' },
  { value: 'wins', label: 'Vitórias', icon: 'trophy' },
  { value: 'losses', label: 'Derrotas', icon: 'cross' },
];

function applyFilters(state) {
  const query = nameKey(ui.historyQuery);
  return state.matches.filter((match) => {
    if (ui.historyCompetition && match.competition !== ui.historyCompetition) return false;
    if (query && !nameKey(match.opponent).includes(query)) return false;
    switch (ui.historyFilter) {
      case 'all':
        return true;
      case 'wins':
        return match.result === RESULTS.WIN;
      case 'losses':
        return match.result === RESULTS.LOSS;
      case 'Coberto':
        return match.venue === 'Coberto';
      default:
        return match.surface === ui.historyFilter;
    }
  });
}

/* --- Detalhe de um encontro ----------------------------------------------- */

function matchDetail(state, match) {
  const live = derive(match);
  const traits = OPPONENT_TRAITS.filter((t) => match.profile?.[t.key])
    .map((t) => `<span class="pill">${esc(t.label)}: ${esc(match.profile[t.key])}</span>`)
    .join('');
  const balls = (match.profile?.balls || []).map((b) => `<span class="pill pill--neutral">${esc(b)}</span>`).join('');

  const evolution = live.history.length
    ? live.history.map((h) => `${h.games[0]}:${h.games[1]}`).join(' → ')
    : 'Sem sequência registada (resultado introduzido manualmente).';

  const feedback = Object.entries(match.feedback || {})
    .map(([id, entry]) => {
      const tactic = TACTIC_BY_ID[id];
      const tone = entry.value === 'Eficaz' ? 'pill--good' : entry.value === 'Ineficaz' ? 'pill--bad' : '';
      return `<span class="pill ${tone}">${esc(tactic ? tactic.title : id)}: ${esc(entry.value)}</span>`;
    })
    .join('');

  const revisions = (match.revisions || [])
    .map((r) => `<p class="small">${esc(r.score)} · <b>${esc(r.decision)}</b> — ${esc(r.cause)}</p>`)
    .join('');

  return card({
    id: 'match-detail',
    title: match.opponent,
    iconName: 'users',
    body: html`
      <p class="small muted">
        ${formatDate(match.date, { day: '2-digit', month: 'long', year: 'numeric' })} · ${match.time} ·
        ${match.surface} · ${match.venue} · ${match.competition || 'Por classificar'} · ${FORMATS[match.format].label}
      </p>
      <p><b style="font-size:var(--text-xl)">${scoreline(match)}</b>
        <span class="pill ${match.result === RESULTS.WIN ? 'pill--good' : match.result === RESULTS.LOSS ? 'pill--bad' : ''}">
          ${match.result === RESULTS.WIN ? 'Vitória' : match.result === RESULTS.LOSS ? 'Derrota' : 'Inconclusivo'}
        </span>
      </p>
      ${traits || balls ? raw(`<div class="pill-group" style="margin-bottom:var(--space-3)">${traits}${balls}</div>`) : ''}
      ${feedback ? raw(`<h3>Eficácia tática</h3><div class="pill-group">${feedback}</div>`) : ''}
      ${revisions ? raw(`<h3 style="margin-top:var(--space-3)">Decisões em campo</h3>${revisions}`) : ''}
      ${raw(analysisSummaryLine(match))}
      <h3 style="margin-top:var(--space-3)">Evolução</h3>
      <p class="small muted">${evolution}</p>
      <h3>Estratégia utilizada</h3>
      <p class="small">${match.used || 'Não registada.'}</p>
      <h3>Notas</h3>
      <p class="small">${match.notes || 'Sem notas.'}</p>
      ${match.profile?.observed ? raw(`<h3>Observações em jogo</h3><p class="small">${esc(match.profile.observed)}</p>`) : ''}
      <div class="row" style="margin-top:var(--space-4)">
        <button class="btn btn--ghost grow" data-action="history:edit" data-id="${match.id}">${raw(icon('edit'))} Editar resultado</button>
        <button class="btn btn--danger grow" data-action="history:delete" data-id="${match.id}">${raw(icon('trash'))} Eliminar</button>
        <button class="btn btn--ghost grow" data-action="history:close">Fechar</button>
      </div>
    `,
  });
}

/* --- Edicao --------------------------------------------------------------- */

function editForm(state, match) {
  const setsText = derive(match)
    .sets.map((s) => `${s.games[0]}:${s.games[1]}`)
    .join(', ');

  return html`
    <form class="stack" data-action="history:save">
      ${raw(
        card({
          title: 'Editar encontro',
          iconName: 'edit',
          body: html`
            ${raw(field({ label: 'Adversário', control: `<input id="ed-opponent" value="${esc(match.opponent)}" required>` }))}
            ${raw(
              field({
                label: 'Competição',
                control: select({
                  id: 'ed-competition',
                  options: competitionOptions(state, match.competition),
                  value: match.competition,
                  placeholder: 'Por classificar',
                }),
              }),
            )}
            <div class="grid grid-2">
              ${raw(field({ label: 'Data', control: `<input id="ed-date" type="date" value="${esc(match.date)}" required>` }))}
              ${raw(field({ label: 'Hora', control: `<input id="ed-time" type="time" value="${esc(match.time)}" required>` }))}
              ${raw(field({ label: 'Piso', control: select({ id: 'ed-surface', options: SURFACES, value: match.surface }) }))}
              ${raw(field({ label: 'Condições', control: select({ id: 'ed-venue', options: VENUES, value: match.venue }) }))}
              ${raw(
                field({
                  label: 'Formato',
                  control: select({
                    id: 'ed-format',
                    options: Object.values(FORMATS).map((f) => ({ value: f.id, label: f.label })),
                    value: match.format,
                  }),
                }),
              )}
              ${raw(
                field({
                  label: 'Set decisivo',
                  control: select({
                    id: 'ed-decider',
                    options: DECIDERS.map((d) => ({ value: d.key, label: d.label })),
                    value: match.decider || 'set',
                  }),
                }),
              )}
              ${raw(
                field({
                  label: 'Como terminou',
                  control: select({
                    id: 'ed-ending',
                    options: ENDINGS.map((e) => ({ value: e.key, label: e.label })),
                    value: match.ending || 'normal',
                  }),
                  hint: 'O resultado é calculado a partir do marcador e deste motivo.',
                }),
              )}
            </div>
            ${raw(
              field({
                label: 'Resultado',
                control:
                  `<p class="pill ${match.result === RESULTS.WIN ? 'pill--good' : match.result === RESULTS.LOSS ? 'pill--bad' : ''}">` +
                  `${match.result === RESULTS.WIN ? 'Vitória' : match.result === RESULTS.LOSS ? 'Derrota' : 'Inconclusivo'}</p>`,
                hint: 'Não se escolhe à mão: sai do marcador abaixo e do motivo de fim. Para corrigir uma vitória ou uma derrota, corrige os sets.',
              }),
            )}
            ${raw(
              field({
                label: 'Sets',
                control: `<input id="ed-sets" value="${esc(setsText)}" placeholder="6:4, 7:5">`,
                hint:
                  `Resultados possíveis neste formato: até ${FORMATS[match.format].gamesPerSet}:${FORMATS[match.format].gamesPerSet - 2}, ` +
                  `${FORMATS[match.format].gamesPerSet + 1}:${FORMATS[match.format].gamesPerSet - 1} ou ` +
                  `${FORMATS[match.format].gamesPerSet + 1}:${FORMATS[match.format].gamesPerSet}. ` +
                  'Alterar o marcador descarta a sequência ponto a ponto, para não guardar uma evolução falsa.',
              }),
            )}
          `,
        }),
      )}

      ${raw(
        card({
          title: 'Perfil do adversário',
          iconName: 'target',
          body: html`
            ${raw(
              ratingRow({
                label: 'Mão dominante',
                iconName: 'racket',
                name: 'hand',
                action: 'history:rate',
                options: HANDS,
                value: match.profile?.hand || '',
              }),
            )}
            ${raw(
              OPPONENT_TRAITS.map((trait) =>
                ratingRow({
                  label: trait.label,
                  iconName: trait.icon,
                  name: trait.key,
                  action: 'history:rate',
                  options: trait.scale,
                  value: match.profile?.[trait.key] || '',
                }),
              ).join(''),
            )}
            <div class="field" style="margin-top:var(--space-3)">
              <span class="field__label">Bolas que o incomodam</span>
              ${raw(chipGroup({ action: 'history:ball', options: UNCOMFORTABLE_BALLS, selected: match.profile?.balls || [] }))}
            </div>
            ${raw(field({ label: 'Observações', control: `<textarea id="ed-notes-profile">${esc(match.profile?.notes || '')}</textarea>` }))}
            ${raw(field({ label: 'Observações em jogo', control: `<textarea id="ed-observed">${esc(match.profile?.observed || '')}</textarea>` }))}
          `,
        }),
      )}

      ${raw(
        card({
          title: 'Notas',
          iconName: 'edit',
          body:
            field({ label: 'Estratégia utilizada', control: `<textarea id="ed-used">${esc(match.used || '')}</textarea>` }) +
            field({ label: 'Notas', control: `<textarea id="ed-notes">${esc(match.notes || '')}</textarea>` }),
        }),
      )}

      <div class="row">
        <button class="btn grow" type="submit">${raw(icon('check'))} Guardar alterações</button>
        <button class="btn btn--ghost grow" type="button" data-action="history:cancelEdit">Cancelar</button>
      </div>
    </form>
  `;
}

/* --- Adversarios ---------------------------------------------------------- */

/**
 * Diálogo de criação de um adversário, sem encontro associado.
 * O identificador é permanente desde já, por isso a avaliação feita agora
 * acompanha-o quando o encontro for marcado.
 */
export function openOpponentDialog(api, onCreated) {
  openFormDialog({
    title: 'Novo adversário',
    confirmLabel: 'Criar',
    body: html`
      <div class="field">
        <label class="field__label" for="no-name">Nome</label>
        <input id="no-name" maxlength="80" placeholder="Ex.: Yigit" />
        <span class="field__hint">Podes avaliá-lo já, mesmo sem encontro marcado.</span>
      </div>
    `,
    onSubmit: (dialog) => {
      const name = dialog.querySelector('#no-name').value.trim();
      if (!name) return { ok: false, error: 'Introduz o nome do adversário.' };
      if (api.state.opponents.some((o) => nameKey(o.name) === nameKey(name))) {
        return { ok: false, error: 'Já existe um adversário com este nome.' };
      }
      let id = '';
      api.update((draft) => {
        id = ensureOpponent(draft, name)?.id || '';
      });
      return { ok: true, value: { id, name } };
    },
  }).then((created) => {
    if (!created) return;
    if (onCreated) {
      onCreated(created.id, created.name);
      return;
    }
    // Abre logo a avaliação: é para isso que se cria um adversário à parte.
    setUi({ historyTab: 'opponents', editingOpponentId: created.id });
    api.render();
    api.toast(`${created.name} criado. Avalia o que já souberes.`);
  });
}

/**
 * Lista de adversários.
 *
 * Inclui os que ainda não têm encontros: pode criar-se e avaliar-se um
 * adversário com antecedência, e esse perfil é o ponto de partida quando o
 * encontro for marcado.
 */
function opponentsPanel(state) {
  const played = opponents(state.matches);
  const byId = new Map(played.filter((o) => o.id).map((o) => [o.id, o]));

  // Junta o registo permanente com as estatísticas de quem já jogou.
  const rows = state.opponents.map((entry) => {
    const stats = byId.get(entry.id);
    return {
      id: entry.id,
      name: entry.name,
      // O perfil do último encontro tem precedência sobre o guardado na ficha.
      profile: stats?.last?.profile?.fh || stats?.last?.profile?.bh ? stats.last.profile : entry.profile || {},
      saved: entry.profile || {},
      matches: stats?.matches || [],
      wins: stats?.wins || 0,
      losses: stats?.losses || 0,
    };
  });

  // Adversários que existam só em encontros antigos sem ficha.
  for (const entry of played) {
    if (!entry.id || state.opponents.some((o) => o.id === entry.id)) continue;
    rows.push({ ...entry, saved: {}, profile: entry.profile || {} });
  }

  rows.sort((a, b) => b.matches.length - a.matches.length || a.name.localeCompare(b.name, 'pt'));

  const newButton = `<button class="btn btn--block" data-action="history:newOpponent">
      ${icon('plus')} Novo adversário
    </button>`;

  if (!rows.length) {
    return (
      card({
        title: 'Adversários',
        iconName: 'users',
        body:
          '<p class="small muted" style="margin-bottom:var(--space-3)">' +
          'Ainda não há adversários. Podes criar um agora e avaliá-lo antes de haver encontro marcado.</p>' +
          newButton,
      })
    );
  }

  const cards = rows
    .map((entry) => {
      const editing = ui.editingOpponentId === entry.id;
      const traits = OPPONENT_TRAITS.filter((t) => entry.profile?.[t.key])
        .map((t) => `<span class="pill">${esc(t.label)}: ${esc(entry.profile[t.key])}</span>`)
        .join('');
      const hand = entry.profile?.hand ? `<span class="pill pill--neutral">${esc(entry.profile.hand)}</span>` : '';
      const balls = (entry.profile?.balls || [])
        .map((b) => `<span class="pill pill--neutral">${esc(b)}</span>`)
        .join('');

      const assessment = editing
        ? html`
            <div style="margin-top:var(--space-3)">
              ${raw(
                ratingRow({
                  label: 'Mão dominante',
                  iconName: 'racket',
                  name: 'hand',
                  action: 'history:opponentRate',
                  options: HANDS,
                  value: entry.saved.hand || '',
                  extra: { id: entry.id },
                }),
              )}
              ${raw(
                OPPONENT_TRAITS.map((trait) =>
                  ratingRow({
                    label: trait.label,
                    iconName: trait.icon,
                    name: trait.key,
                    action: 'history:opponentRate',
                    options: trait.scale,
                    value: entry.saved[trait.key] || '',
                    extra: { id: entry.id },
                  }),
                ).join(''),
              )}
              <div class="field" style="margin-top:var(--space-3)">
                <span class="field__label">Bolas que o incomodam</span>
                ${raw(
                  chipGroup({
                    action: 'history:opponentBall',
                    options: UNCOMFORTABLE_BALLS,
                    selected: entry.saved.balls || [],
                    field: entry.id,
                  }),
                )}
              </div>
              ${raw(
                field({
                  label: 'Observações',
                  control:
                    `<textarea data-input="history:opponentNotes" data-id="${esc(entry.id)}" ` +
                    `placeholder="Ex.: canhoto, recua muito na resposta.">${esc(entry.saved.notes || '')}</textarea>`,
                }),
              )}
              <button class="btn btn--block" style="margin-top:var(--space-2)" data-action="history:closeOpponent">
                ${raw(icon('check'))} Concluir avaliação
              </button>
            </div>
          `
        : '';

      return card({
        title: entry.name,
        iconName: 'users',
        hint: entry.matches.length ? `${entry.wins}V / ${entry.losses}D` : 'sem encontros',
        body: html`
          <div class="pill-group" style="margin-bottom:var(--space-3)">
            ${raw(hand)}${raw(traits)}${raw(balls)}
            ${!hand && !traits && !balls ? raw('<span class="pill">Por avaliar</span>') : ''}
          </div>
          <div class="row">
            <button class="btn btn--ghost btn--sm grow" data-action="history:editOpponent" data-id="${entry.id}">
              ${raw(icon('edit'))} ${editing ? 'Fechar' : 'Avaliar'}
            </button>
            <button class="btn btn--ghost btn--sm grow" data-action="history:matchWith" data-id="${entry.id}">
              ${raw(icon('plus'))} Criar encontro
            </button>
            <button class="btn btn--danger btn--sm" data-action="history:deleteOpponent" data-id="${entry.id}"
                    aria-label="Eliminar ${entry.name}" title="Eliminar adversário">
              ${raw(icon('trash'))}
            </button>
          </div>
          ${raw(assessment)}
          ${entry.matches.length
            ? raw(`<div class="list" style="margin-top:var(--space-3)">${entry.matches.map((m) => matchRow(m)).join('')}</div>`)
            : ''}
        `,
      });
    })
    .join('');

  return cards + newButton;
}

function headToHead(matches) {
  const list = opponents(matches).filter((o) => o.total >= 2);
  if (!list.length) return '';
  const top = list[0];
  return html`
    <div class="card card--dark">
      <div class="card__head">${raw(icon('handshake'))}<h2 class="card__title">Confronto direto</h2></div>
      <p style="font-family:var(--font-display);font-size:var(--text-2xl);margin:0">
        ${top.name} · <span style="color:var(--lime-300)">${top.wins}V / ${top.losses}D</span>
      </p>
      <p class="muted small" style="margin-top:var(--space-2)">
        Último encontro: ${formatDate(top.last.date)} · ${compactScore(top.last)}
      </p>
    </div>
  `;
}

/* --- Dados ---------------------------------------------------------------- */

function toCsv(matches) {
  const columns = [
    'data', 'hora', 'adversario', 'competicao', 'piso', 'condicoes', 'formato',
    'resultado', 'marcador', 'estrategia', 'notas', 'perfil', 'eficacia',
  ];
  const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const rows = matches.map((match) =>
    [
      match.date,
      match.time,
      match.opponent,
      match.competition,
      match.surface,
      match.venue,
      FORMATS[match.format].label,
      match.result,
      scoreline(match),
      match.used,
      match.notes,
      JSON.stringify(match.profile),
      Object.entries(match.feedback || {})
        .map(([id, entry]) => `${id}=${entry.value}`)
        .join('|'),
    ]
      .map(quote)
      .join(';'),
  );
  return `﻿${columns.join(';')}\n${rows.join('\n')}`;
}

function dataCard() {
  return card({
    title: 'Dados e segurança',
    iconName: 'download',
    body: html`
      <p class="small">Exporta regularmente uma cópia. A cópia JSON contém tudo: encontros, perfis, competições e avaliações de eficácia.</p>
      <div class="row">
        <button class="btn btn--ghost grow" data-action="history:exportJson">${raw(icon('download'))} Exportar JSON</button>
        <button class="btn btn--ghost grow" data-action="history:exportCsv">${raw(icon('download'))} Exportar CSV</button>
      </div>
      ${raw(
        field({
          label: 'Restaurar cópia JSON',
          control: '<input type="file" accept=".json,application/json" data-action="history:restore">',
          hint: 'Substitui todos os dados atuais. Exporta antes de restaurar.',
        }),
      )}
    `,
  });
}

/* --- Vista ---------------------------------------------------------------- */

export default {
  id: 'history',
  tab: 'Histórico',
  icon: 'chart',
  title: 'Histórico',
  subtitle: 'Jogos e adversários',

  header() {
    return { titleHtml: '<em>Histórico</em>', subtitle: 'Jogos e adversários' };
  },

  render(state) {
    const editing = ui.editingId ? state.matches.find((m) => m.id === ui.editingId) : null;
    if (editing) return editForm(state, editing);

    const open = ui.openMatchId ? state.matches.find((m) => m.id === ui.openMatchId) : null;
    const matches = applyFilters(state);
    const insights = patterns(state.matches);

    return html`
      ${raw(
        switcher({
          action: 'history:tab',
          value: ui.historyTab,
          options: [
            { value: 'matches', label: 'Jogos', icon: 'racket' },
            { value: 'opponents', label: 'Adversários', icon: 'users' },
          ],
        }),
      )}

      ${ui.historyTab === 'opponents'
        ? raw(`<div class="stack" style="margin-top:var(--space-4)">${opponentsPanel(state)}</div>`)
        : raw(html`
            <div style="margin-top:var(--space-4)">
              ${raw(filterBar({ action: 'history:filter', options: FILTERS, value: ui.historyFilter }))}
            </div>
            <div class="grid grid-2" style="margin-top:var(--space-3)">
              ${raw(
                field({
                  control: `<input type="search" placeholder="Pesquisar adversário" value="${esc(ui.historyQuery)}" data-input="history:search">`,
                }),
              )}
              ${raw(
                field({
                  control: select({
                    id: 'hist-competition',
                    options: state.competitions.map((c) => c.name),
                    value: ui.historyCompetition,
                    placeholder: 'Todas as competições',
                    action: 'history:competition',
                  }),
                }),
              )}
            </div>

            ${open ? raw(matchDetail(state, open)) : ''}

            ${raw(
              card({
                variant: 'card--flush',
                body:
                  '<div class="list">' +
                  (matches.map((m) => matchRow(m)).join('') || empty('Sem encontros com estes filtros.', 'search')) +
                  '</div>',
              }),
            )}

            ${raw(headToHead(state.matches))}

            ${insights.length
              ? raw(
                  card({
                    title: 'Padrões',
                    iconName: 'chart',
                    body: `<ul style="padding-left:1.1rem;margin:0">${insights.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`,
                  }),
                )
              : ''}
          `)}

      ${raw(dataCard())}
    `;
  },

  afterRender(root) {
    // Sem isto, tocar num encontro no fundo da lista abre o detalhe lá em
    // cima e parece que não aconteceu nada.
    const target = ui.editingId ? root : root.querySelector('#match-detail');
    if (!target) return;
    if (ui.editingId) window.scrollTo({ top: 0, behavior: 'smooth' });
    else target.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },

  actions: {
    'history:newOpponent': (el, event, api) => openOpponentDialog(api),

    'history:editOpponent': (el, event, api) => {
      const id = el.dataset.id;
      setUi({ editingOpponentId: ui.editingOpponentId === id ? null : id });
      api.render();
    },
    'history:closeOpponent': (el, event, api) => {
      setUi({ editingOpponentId: null });
      api.render();
    },
    'history:opponentRate': (el, event, api) => {
      const { field: key, value, id } = el.dataset;
      api.update((draft) => {
        const entry = draft.opponents.find((o) => o.id === id);
        if (!entry) return;
        entry.profile ||= {};
        entry.profile[key] = entry.profile[key] === value ? '' : value;
      });
    },
    'history:opponentBall': (el, event, api) => {
      const { value, field: id } = el.dataset;
      api.update((draft) => {
        const entry = draft.opponents.find((o) => o.id === id);
        if (!entry) return;
        entry.profile ||= {};
        entry.profile.balls = Array.isArray(entry.profile.balls) ? entry.profile.balls : [];
        const index = entry.profile.balls.indexOf(value);
        if (index === -1) entry.profile.balls.push(value);
        else entry.profile.balls.splice(index, 1);
      });
    },
    'history:opponentNotes': (el, event, api) => {
      const id = el.dataset.id;
      api.update(
        (draft) => {
          const entry = draft.opponents.find((o) => o.id === id);
          if (entry) {
            entry.profile ||= {};
            entry.profile.notes = el.value;
          }
        },
        { silent: true },
      );
    },
    'history:deleteOpponent': async (el, event, api) => {
      const id = el.dataset.id;
      const entry = api.state.opponents.find((o) => o.id === id);
      if (!entry) return;
      const matches = api.state.matches.filter((m) => m.opponentId === id || nameKey(m.opponent) === nameKey(entry.name));

      // Um adversário com encontros é recriado a partir deles ao recarregar,
      // por isso eliminá-lo tem de eliminar também os encontros. Dizê-lo
      // antes, com o número, em vez de o fazer em silêncio.
      const ok = await confirmDialog(
        matches.length
          ? `${entry.name} tem ${matches.length} ${matches.length === 1 ? 'encontro' : 'encontros'} no histórico. ` +
              `Eliminar o adversário elimina também ${matches.length === 1 ? 'esse encontro' : 'esses encontros'}. A ação não pode ser anulada.`
          : `Eliminar a ficha de ${entry.name}? A ação não pode ser anulada.`,
        { confirmLabel: matches.length ? `Eliminar adversário e ${matches.length}` : 'Eliminar', danger: true },
      );
      if (!ok) return;

      api.update((draft) => {
        draft.opponents = draft.opponents.filter((o) => o.id !== id);
        draft.matches = draft.matches.filter(
          (m) => !(m.opponentId === id || nameKey(m.opponent) === nameKey(entry.name)),
        );
        if (draft.active && (draft.active.opponentId === id || nameKey(draft.active.opponent) === nameKey(entry.name))) {
          draft.active = null;
        }
      });
      if (ui.editingOpponentId === id) setUi({ editingOpponentId: null });
      if (ui.assessingOpponentId === id) setUi({ assessingOpponentId: '' });
      api.render();
      api.toast(`${entry.name} eliminado.`);
    },

    'history:matchWith': (el, event, api) => {
      const entry = api.state.opponents.find((o) => o.id === el.dataset.id);
      setUi({ prefillOpponent: entry?.name || '' });
      api.go('match');
    },

    'history:tab': (el, event, api) => {
      setUi({ historyTab: el.dataset.value, openMatchId: null });
      api.render();
    },
    'history:filter': (el, event, api) => {
      setUi({ historyFilter: el.dataset.value });
      api.render();
    },
    'history:search': (el, event, api) => {
      setUi({ historyQuery: el.value });
      api.render();
      const input = document.querySelector('[data-input="history:search"]');
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    },
    'history:competition': (el, event, api) => {
      setUi({ historyCompetition: el.value });
      api.render();
    },
    'history:open': (el, event, api) => {
      setUi({ openMatchId: ui.openMatchId === el.dataset.id ? null : el.dataset.id });
      api.render();
    },
    'history:close': (el, event, api) => {
      setUi({ openMatchId: null });
      api.render();
    },
    'history:edit': (el, event, api) => {
      setUi({ editingId: el.dataset.id, openMatchId: null });
      api.render();
    },
    'history:cancelEdit': (el, event, api) => {
      setUi({ editingId: null });
      api.render();
    },

    'history:rate': (el, event, api) => {
      const { field: key, value } = el.dataset;
      api.update((draft) => {
        const match = draft.matches.find((m) => m.id === ui.editingId);
        if (!match) return;
        match.profile[key] = match.profile[key] === value ? '' : value;
      });
    },
    'history:ball': (el, event, api) => {
      const { value } = el.dataset;
      api.update((draft) => {
        const match = draft.matches.find((m) => m.id === ui.editingId);
        if (!match) return;
        match.profile.balls = Array.isArray(match.profile.balls) ? match.profile.balls : [];
        const index = match.profile.balls.indexOf(value);
        if (index === -1) match.profile.balls.push(value);
        else match.profile.balls.splice(index, 1);
      });
    },

    'history:save': (form, event, api) => {
      const value = (id) => form.querySelector(`#${id}`).value.trim();
      const setsText = value('ed-sets');
      const parsed = setsText
        ? setsText.split(',').map((chunk) => {
            const parts = chunk.trim().match(/^(\d+)\s*[:–-]\s*(\d+)$/);
            return parts ? [Number(parts[1]), Number(parts[2])] : null;
          })
        : [];

      if (parsed.some((entry) => !entry)) {
        toast('Formato de sets inválido. Usa "6:4, 7:5".', 'bad');
        return;
      }
      if (!value('ed-opponent') || !value('ed-date') || !value('ed-time')) {
        toast('Adversário, data e hora são obrigatórios.', 'bad');
        return;
      }

      // Validacao estrita: 7:0 ou 8:3 nao sao resultados de set possiveis.
      const cfg = formatOf({ format: value('ed-format') });
      const decider = value('ed-decider');
      const superIndex = decider === 'super' ? decidingSetIndex(cfg) : -1;
      const badIndex = parsed.findIndex(
        (games, index) => !setIsWon(games, cfg, { super: index === superIndex }),
      );
      if (badIndex !== -1) {
        const [a, b] = parsed[badIndex];
        toast(
          badIndex === superIndex
            ? `O set decisivo é um super tie-break: regista-o como 1:0 ou 0:1, não ${a}:${b}.`
            : `${a}:${b} não é um resultado de set possível neste formato.`,
          'bad',
        );
        return;
      }
      if (cfg.setsToWin > 0) {
        const won = [
          parsed.filter((g) => g[0] > g[1]).length,
          parsed.filter((g) => g[1] > g[0]).length,
        ];
        if (Math.max(...won) > cfg.setsToWin) {
          toast(`Sets a mais para o formato escolhido (${cfg.label.toLowerCase()}).`, 'bad');
          return;
        }
      }

      api.update((draft) => {
        const match = draft.matches.find((m) => m.id === ui.editingId);
        if (!match) return;

        const previous = derive(match)
          .sets.map((s) => `${s.games[0]}:${s.games[1]}`)
          .join(', ');

        const opponent = ensureOpponent(draft, value('ed-opponent'));
        Object.assign(match, {
          opponentId: opponent?.id || match.opponentId,
          opponent: opponent?.name || value('ed-opponent'),
          competition: value('ed-competition'),
          date: value('ed-date'),
          time: value('ed-time'),
          surface: value('ed-surface'),
          venue: value('ed-venue'),
          format: value('ed-format'),
          decider: value('ed-decider'),
          ending: value('ed-ending'),
          used: form.querySelector('#ed-used').value,
          notes: form.querySelector('#ed-notes').value,
        });
        match.profile.notes = form.querySelector('#ed-notes-profile').value;
        match.profile.observed = form.querySelector('#ed-observed').value;

        if (previous !== setsText) {
          match.score = {
            seed: parsed.map(([a, b]) => ({ games: [a, b], tiebreak: null })),
            log: [],
            firstServer: match.score.firstServer,
          };
        }

        // O resultado decorre sempre do marcador e do motivo de fim.
        const liveAfter = derive(match);
        match.result = resultFor(match.ending, liveAfter);
        draft.matches[draft.matches.indexOf(match)] = normalizeMatch(match);
        draft.matches.sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
      });

      // Sair da edicao antes de notificar, para a vista ja desenhar a lista.
      setUi({ editingId: null });
      api.render();
      api.toast('Encontro atualizado.');
    },

    'history:delete': async (el, event, api) => {
      const ok = await confirmDialog('Eliminar este encontro do histórico? A ação não pode ser anulada.', {
        confirmLabel: 'Eliminar',
        danger: true,
      });
      if (!ok) return;
      const id = el.dataset.id;
      api.update((draft) => {
        draft.matches = draft.matches.filter((m) => m.id !== id);
      });
      setUi({ openMatchId: null });
      api.toast('Encontro eliminado.');
    },

    'history:exportJson': (el, event, api) => {
      const stamp = new Date().toISOString().slice(0, 10);
      download(`tennis-iq-${stamp}.json`, exportJSON(), 'application/json');
    },
    'history:exportCsv': (el, event, api) => {
      const stamp = new Date().toISOString().slice(0, 10);
      download(`tennis-iq-${stamp}.csv`, toCsv(api.state.matches), 'text/csv;charset=utf-8');
    },
    'history:restore': async (el, event, api) => {
      const file = el.files?.[0];
      if (!file) return;
      try {
        let data;
        try {
          data = JSON.parse(await file.text());
        } catch {
          toast('O ficheiro não é JSON válido.', 'bad');
          return;
        }

        const check = validateBackup(data);
        if (!check.ok) {
          toast(`Cópia recusada: ${check.errors[0]}`, 'bad');
          console.warn('Problemas na cópia:', check.errors);
          return;
        }

        const lines = [
          `${check.summary.matches} encontro(s)` +
            (check.summary.demo ? `, dos quais ${check.summary.demo} de demonstração` : ''),
          check.summary.exportedAt ? `exportada em ${check.summary.exportedAt.slice(0, 10)}` : '',
          ...check.warnings,
        ].filter(Boolean);

        const ok = await confirmDialog(
          `Substituir todos os dados atuais por esta cópia? ${lines.join('. ')}.`,
          { confirmLabel: 'Substituir', danger: true },
        );
        if (!ok) return;
        replaceState(data);
        api.toast('Cópia restaurada.');
      } finally {
        el.value = '';
      }
    },
  },
};
