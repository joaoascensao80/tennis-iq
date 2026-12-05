/**
 * Vista "Encontro": criacao do encontro e registo do marcador em campo.
 *
 * Esta e a vista usada com o telemovel na mao entre pontos, por isso os
 * alvos de toque sao grandes, as accoes destrutivas pedem confirmacao e o
 * estado e gravado a cada evento.
 */

import { html, raw, esc, toast, confirmDialog, formatDate, openFormDialog } from '../../core/dom.js';
import { icon } from '../../core/icons.js';
import {
  SURFACES,
  VENUES,
  FORMATS,
  DEFAULT_FORMAT,
  POINT_TAGS,
  ENDINGS,
  DECIDERS,
  createMatch,
  ensureOpponent,
  resultFor,
  nameKey,
} from '../../domain/model.js';
import {
  derive,
  gameLabel,
  gameSituation,
  pressure,
  addPoint,
  addGame,
  addManualSet,
  parseSetText,
  undo,
  scoreline,
  ME,
  OPP,
} from '../../domain/scoring.js';
import { card, field, select, empty } from '../components.js';
import { ui, setUi } from '../uistate.js';
import { openCompetitionDialog, competitionOptions } from './competitions.js';
import { reviewCard, currentStrategyCard, reviewActions } from './review.js';

/* --- Novo encontro -------------------------------------------------------- */

function todayParts() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  };
}

function newMatchForm(state) {
  const { date, time } = todayParts();
  // Inclui adversários criados sem encontro, não só os que já jogaram.
  const names = [...new Set([...state.opponents.map((o) => o.name), ...state.matches.map((m) => m.opponent)].filter(Boolean))];

  return html`
    <form class="stack" data-action="match:create">
      ${raw(
        card({
          title: 'Contexto do encontro',
          iconName: 'calendar',
          body: html`
            ${raw(
              field({
                label: 'Competição (obrigatória)',
                control:
                  select({
                    id: 'f-competition',
                    options: competitionOptions(state),
                    value: '',
                    placeholder: 'Selecionar competição',
                  }) +
                  `<button type="button" class="btn btn--ghost btn--sm" style="margin-top:var(--space-2)" ` +
                  `data-action="match:newCompetition" data-target="f-competition">${icon('plus')} Nova competição</button>`,
              }),
            )}
            ${raw(
              field({
                label: 'Adversário',
                control:
                  `<input id="f-opponent" type="text" list="known-names" required placeholder="Nome do adversário" value="${esc(ui.prefillOpponent || '')}">` +
                  `<datalist id="known-names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`,
                hint: 'Se já jogaste com ele, o perfil anterior é carregado automaticamente.',
              }),
            )}
            <div class="grid grid-2">
              ${raw(field({ label: 'Data', control: `<input id="f-date" type="date" value="${date}" required>` }))}
              ${raw(field({ label: 'Hora', control: `<input id="f-time" type="time" value="${time}" required>` }))}
              ${raw(field({ label: 'Piso', control: select({ id: 'f-surface', options: SURFACES, value: SURFACES[0] }) }))}
              ${raw(field({ label: 'Condições', control: select({ id: 'f-venue', options: VENUES, value: VENUES[0] }) }))}
            </div>
            ${raw(
              field({
                label: 'Formato',
                control: select({
                  id: 'f-format',
                  options: Object.values(FORMATS).map((f) => ({ value: f.id, label: f.label })),
                  value: DEFAULT_FORMAT,
                }),
              }),
            )}
            ${raw(
              field({
                label: 'Set decisivo',
                control: select({
                  id: 'f-decider',
                  options: DECIDERS.map((d) => ({ value: d.key, label: d.label })),
                  value: 'set',
                }),
                hint: 'Aplica-se ao último set do melhor de 3 ou de 5. Nos outros formatos é ignorado.',
              }),
            )}
            ${raw(
              field({
                label: 'Quem serve primeiro',
                control: select({
                  id: 'f-server',
                  options: [
                    { value: '0', label: 'Eu' },
                    { value: '1', label: 'O adversário' },
                  ],
                  value: '0',
                }),
              }),
            )}
          `,
        }),
      )}
      <button class="btn btn--block btn--lg" type="submit">${raw(icon('plus'))} Criar encontro e preparar tática</button>
      <button class="btn btn--ghost btn--block" type="button" data-action="match:assessOnly">
        ${raw(icon('clipboard'))} Avaliar sem criar encontro
      </button>
    </form>
  `;
}

/* --- Marcador ------------------------------------------------------------- */

function scoreboard(state, live) {
  const match = state.active;
  const columns = Math.max(1, live.sets.length + (live.current ? 1 : 0));
  const template = `minmax(0,1fr) repeat(${columns}, 46px)`;
  const me = state.settings.playerName || 'Tu';

  const cell = (setIndex, side) => {
    const set = live.sets[setIndex];
    if (set) {
      const won = set.winner === side;
      const tb = set.tiebreak ? `<sup>${Math.min(...set.tiebreak)}</sup>` : '';
      return `<span class="scoreboard__cell ${won ? 'scoreboard__cell--won' : ''}">${set.games[side]}${tb}</span>`;
    }
    return `<span class="scoreboard__cell">${live.current ? live.current.games[side] : 0}</span>`;
  };

  const headers = Array.from({ length: columns }, (_, i) => `<span>Set ${i + 1}</span>`).join('');
  const row = (side, name, extraClass) => `
    <div class="scoreboard__row ${extraClass}" style="grid-template-columns:${template}">
      <span class="scoreboard__name">
        <span class="scoreboard__flag"></span>
        <span>${esc(name)}</span>
        ${live.server === side && !live.complete ? icon('ball', { className: 'scoreboard__serve' }) : ''}
      </span>
      ${Array.from({ length: columns }, (_, i) => cell(i, side)).join('')}
    </div>`;

  return html`
    <div class="scoreboard">
      <div class="scoreboard__sets-head" style="grid-template-columns:${template}">
        <span></span>${raw(headers)}
      </div>
      ${raw(row(ME, me, ''))}
      ${raw(row(OPP, match.opponent, 'scoreboard__row--opp'))}
    </div>
  `;
}

function gameBox(state, live) {
  const match = state.active;
  const me = state.settings.playerName || 'Tu';
  const pointsMode = state.settings.scoringMode === 'points';
  const setNumber = live.sets.length + 1;

  // Com registo ao jogo não existe marcador de pontos: o número grande passa
  // a ser o set em curso, que é o que o jogador está a acompanhar.
  let caption;
  let big;
  let note;

  if (live.complete) {
    caption = 'Encontro concluído';
    big = live.setsWon.map(String);
    note = 'Sets ganhos';
  } else if (pointsMode) {
    const label = gameLabel(live, me, match.opponent);
    const moments = pressure(live, me, match.opponent);
    caption = live.tiebreak ? `Tie-break (Set ${setNumber})` : `Jogo atual (Set ${setNumber})`;
    big = [label.me, label.opp];
    note = moments.map((m) => m.text).join(' · ') || label.note;
  } else if (live.tiebreak) {
    caption = live.superDecider ? 'Super tie-break · decide o encontro' : `Tie-break (Set ${setNumber})`;
    big = live.tiebreak.map(String);
    note = `Até ${live.tiebreakTarget} pontos`;
  } else {
    caption = `Set ${setNumber}`;
    big = live.current.games.map(String);
    note = gameSituation(live, me, match.opponent);
  }

  return html`
    <div class="gamebox">
      <div class="gamebox__label">${caption}</div>
      <div class="gamebox__score">
        <span class="me">${big[0]}</span><span class="sep">–</span><span>${big[1]}</span>
      </div>
      <div class="gamebox__state">${note}</div>
      ${live.complete
        ? ''
        : raw(
            `<div class="gamebox__serve">${icon('ball')} Serve a seguir: ` +
              `<b>${esc(live.server === 0 ? state.settings.playerName || 'Tu' : match.opponent)}</b></div>`,
          )}
    </div>
  `;
}

function timeline(live) {
  if (!live.history.length) return empty('Os jogos registados aparecem aqui.', 'trend');
  const items = [...live.history]
    .reverse()
    .slice(0, 12)
    .map((entry, index) => {
      const current = index === 0 && !live.complete;
      return `<li class="timeline__item ${current ? 'timeline__item--current' : ''}">
        <span class="timeline__score">${entry.games[0]}–${entry.games[1]}</span>
        <span class="timeline__meta">Set ${entry.set}${entry.tiebreak ? ` · TB ${entry.tiebreak.join('–')}` : ''}${current ? ' (atual)' : ''}</span>
      </li>`;
    })
    .join('');
  return html`<ul class="timeline">${raw(items)}</ul>`;
}

function liveMatch(state) {
  const match = state.active;
  const live = derive(match);
  const pointsMode = state.settings.scoringMode === 'points';
  const detailed = state.settings.detailedPoints && pointsMode;

  // Num tie-break contam-se sempre pontos, mesmo com o registo ao jogo:
  // era isto que fazia o super tie-break fechar aos 6 "jogos".
  const inTiebreak = Boolean(live.tiebreak);
  const scoringPoints = pointsMode || inTiebreak;
  const trackServe = state.settings.trackServe && pointsMode && !inTiebreak;
  const serverName = live.server === ME ? state.settings.playerName || 'Tu' : match.opponent;

  const actionButtons = live.complete
    ? ''
    : html`
        ${trackServe
          ? raw(
              `<div class="serve-toggle">` +
                `<span class="serve-toggle__label">Serviço de ${esc(serverName)}</span>` +
                `<div class="segmented" role="group" aria-label="Primeiro ou segundo serviço">` +
                [1, 2]
                  .map(
                    (n) =>
                      `<button type="button" class="segmented__btn" data-action="match:serve" data-value="${n}" ` +
                      `aria-pressed="${ui.pendingServe === n}">${n}.º serviço</button>`,
                  )
                  .join('') +
                `</div></div>`,
            )
          : ''}
        <div class="point-buttons">
          <button class="btn" data-action="match:score" data-side="0">
            ${raw(icon('plus'))} ${scoringPoints ? 'Ponto meu' : 'Jogo meu'}
          </button>
          <button class="btn btn--clay" data-action="match:score" data-side="1">
            ${raw(icon('plus'))} ${scoringPoints ? 'Ponto dele' : 'Jogo dele'}
          </button>
        </div>
        ${inTiebreak && !pointsMode
          ? raw(
              `<span class="field__hint">Tie-break: regista ponto a ponto. Volta aos jogos quando o set fechar.</span>`,
            )
          : ''}
        ${detailed
          ? raw(
              `<div class="filterbar" style="margin-top:var(--space-2)" role="group" aria-label="Etiqueta do próximo ponto">` +
                POINT_TAGS.map(
                  (tag) =>
                    `<button type="button" class="filterbar__btn" data-action="match:tag" data-value="${esc(tag.key)}" ` +
                    `aria-pressed="${ui.pendingTag === tag.key}">${esc(tag.label)}</button>`,
                ).join('') +
                `</div><span class="field__hint">A etiqueta aplica-se ao próximo ponto registado.</span>`,
            )
          : ''}
      `;

  return html`
    ${raw(card({ body: scoreboard(state, live) + gameBox(state, live) }))}
    ${raw(actionButtons)}
    <div class="row">
      <button class="btn btn--ghost grow" data-action="match:undo" ${live.canUndo ? '' : 'disabled'}>
        ${raw(icon('undo'))} Desfazer
      </button>
      <button class="btn btn--ghost grow" data-action="match:manualSet">${raw(icon('layers'))} Introduzir set</button>
      <button class="btn btn--positive grow" data-action="match:finish">${raw(icon('flag'))} Finalizar</button>
    </div>

    <div class="grid grid-pair">
      ${raw(card({ title: 'Evolução do marcador', iconName: 'trend', body: timeline(live) }))}
      ${raw(currentStrategyCard(state))}
    </div>

    ${raw(reviewCard(state, { compact: true }))}

    ${raw(
      card({
        title: 'Notas do encontro',
        iconName: 'edit',
        body:
          field({
            label: 'Estratégia que usei',
            control: `<textarea data-input="match:used" placeholder="Ex.: pressão sobre a esquerda, bolas altas e profundas.">${esc(match.used || '')}</textarea>`,
          }) +
          field({
            label: 'Notas',
            control: `<textarea data-input="match:notes" placeholder="O que funcionou? O que preciso de melhorar?">${esc(match.notes || '')}</textarea>`,
          }),
      }),
    )}

    <div class="row">
      <button class="btn btn--ghost grow" data-action="match:editContext">${raw(icon('edit'))} Editar contexto</button>
      <button class="btn btn--danger grow" data-action="match:discard">${raw(icon('trash'))} Cancelar encontro</button>
    </div>
  `;
}

/* --- Dialogos ------------------------------------------------------------- */

/**
 * Pergunta como terminou o encontro.
 *
 * O resultado nao e escolhido diretamente: decorre do marcador e do motivo,
 * para que nunca haja um encontro marcado como vitoria sem que o marcador ou
 * uma desistencia o justifiquem.
 */
function promptEnding(live) {
  const options = ENDINGS.map(
    (ending) => `<option value="${esc(ending.key)}">${esc(ending.label)}</option>`,
  ).join('');

  const dialog = openFormDialog({
    title: 'Terminar encontro',
    confirmLabel: 'Guardar encontro',
    body: html`
      <p class="small muted">
        O marcador registado é <b>${scoreline({ score: live.score, format: live.formatId })}</b> e não cumpre o
        formato escolhido. Indica como terminou: o resultado é determinado a partir daí.
      </p>
      <div class="field">
        <label class="field__label" for="end-reason">Como terminou</label>
        <select id="end-reason">${raw(options)}</select>
        <span class="field__hint" id="end-outcome"></span>
      </div>
    `,
    onSubmit: (el) => ({ ok: true, value: el.querySelector('#end-reason').value }),
  });

  // Dizer, enquanto se escolhe, qual o resultado que daí sai.
  const select = document.querySelector('#end-reason');
  const outcome = document.querySelector('#end-outcome');
  if (select && outcome) {
    const describe = () => {
      const result = resultFor(select.value, live);
      outcome.textContent =
        result === 'V'
          ? 'Fica registado como vitória.'
          : result === 'D'
            ? 'Fica registado como derrota.'
            : 'Fica registado como inconclusivo: o encontro não teve vencedor.';
    };
    select.addEventListener('change', describe);
    describe();
  }

  return dialog;
}

function promptManualSet(cfg, superSet) {
  // Um so campo, na notacao de sempre: 6:4, 7:6(5) ou, no super tie-break
  // decisivo, os pontos (10:8). Era aqui que faltava poder dar o tie-break.
  const exemplo = superSet ? '10:8' : `${cfg.tiebreakAt + 1}:${cfg.tiebreakAt}(5)`;
  return openFormDialog({
    title: superSet ? 'Introduzir super tie-break' : 'Introduzir set',
    confirmLabel: 'Adicionar',
    body: html`
      <div class="field">
        <label class="field__label" for="ms-set">${superSet ? 'Pontos do super tie-break' : 'Resultado do set'}</label>
        <input id="ms-set" type="text" inputmode="numeric" autocomplete="off" placeholder="${esc(exemplo)}" />
      </div>
      <p class="field__hint">
        ${superSet
          ? 'Os meus pontos primeiro: 10:8, 7:10. Vai aos 10, com dois de diferença.'
          : 'Os meus jogos primeiro. Se o set foi ao tie-break, acrescenta entre parêntesis os pontos de quem o perdeu: 7:6(5).'}
      </p>
    `,
    onSubmit: (el) => {
      const parsed = parseSetText(el.querySelector('#ms-set').value, cfg, { super: superSet });
      if (!parsed.ok) return { ok: false, error: parsed.error };
      return { ok: true, value: parsed };
    },
  });
}

function editContextDialog(state, api) {
  const match = state.active;
  openFormDialog({
    title: 'Editar encontro em curso',
    body: html`
      ${raw(field({ label: 'Adversário', control: `<input id="e-opponent" value="${esc(match.opponent)}">` }))}
      ${raw(
        field({
          label: 'Competição',
          control: select({
            id: 'e-competition',
            options: competitionOptions(state, match.competition),
            value: match.competition,
            placeholder: 'Selecionar competição',
          }),
        }),
      )}
      <div class="grid grid-2">
        ${raw(field({ label: 'Data', control: `<input id="e-date" type="date" value="${esc(match.date)}">` }))}
        ${raw(field({ label: 'Hora', control: `<input id="e-time" type="time" value="${esc(match.time)}">` }))}
        ${raw(field({ label: 'Piso', control: select({ id: 'e-surface', options: SURFACES, value: match.surface }) }))}
        ${raw(field({ label: 'Condições', control: select({ id: 'e-venue', options: VENUES, value: match.venue }) }))}
      </div>
    `,
    onSubmit: (el) => {
      const value = (id) => el.querySelector(`#${id}`).value.trim();
      const next = {
        opponent: value('e-opponent'),
        competition: value('e-competition'),
        date: value('e-date'),
        time: value('e-time'),
        surface: value('e-surface'),
        venue: value('e-venue'),
      };
      if (!next.opponent || !next.competition) {
        return { ok: false, error: 'Adversário e competição são obrigatórios.' };
      }
      api.update((draft) => Object.assign(draft.active, next));
      return { ok: true, value: next };
    },
  });
}

/* --- Vista ---------------------------------------------------------------- */

export default {
  id: 'match',
  tab: 'Encontro',
  icon: 'ball',
  title: 'Encontro',
  subtitle: 'Registo do marcador',

  header(state) {
    const match = state.active;
    if (!match) {
      return { titleHtml: 'Novo <em>encontro</em>', subtitle: 'Contexto e formato' };
    }
    const strip = html`
      <div class="context-strip">
        <span class="context-strip__item">${raw(icon('calendar'))} ${formatDate(match.date)} · ${match.time}</span>
        <span class="context-strip__sep">|</span>
        <span class="context-strip__item">${raw(icon('court'))} ${match.surface}</span>
        <span class="context-strip__sep">|</span>
        <span class="context-strip__item">${raw(icon(match.venue === 'Coberto' ? 'roof' : 'sun'))} ${match.venue}</span>
      </div>
    `;
    return { titleHtml: 'Encontro <em>em curso</em>', subtitle: `vs. ${match.opponent}`, strip };
  },

  render(state) {
    return state.active ? liveMatch(state) : newMatchForm(state);
  },

  actions: {
    ...reviewActions,
    'match:create': (form, event, api) => {
      const value = (id) => form.querySelector(`#${id}`).value.trim();
      const context = {
        competition: value('f-competition'),
        opponent: value('f-opponent'),
        date: value('f-date'),
        time: value('f-time'),
        surface: value('f-surface'),
        venue: value('f-venue'),
        format: value('f-format'),
        decider: value('f-decider'),
      };
      if (!context.competition || !context.opponent || !context.date || !context.time) {
        toast('Preenche competição, adversário, data e hora.', 'bad');
        return;
      }

      const state = api.state;
      const previous = state.matches.find((m) => nameKey(m.opponent) === nameKey(context.opponent));
      const record = state.opponents.find((o) => nameKey(o.name) === nameKey(context.opponent));
      const assessed = (p) => p && Object.entries(p).some(([k, v]) => k !== 'balls' && v);

      // Precedência: o perfil do último encontro, depois a ficha do
      // adversário criada à parte, e só então o rascunho avulso.
      let profile;
      if (previous) {
        profile = { ...previous.profile, inheritedFrom: previous.date, confirmedAt: '' };
      } else if (assessed(record?.profile) || record?.profile?.balls?.length) {
        profile = { ...record.profile, inheritedFrom: 'ficha', confirmedAt: '' };
      } else {
        profile = { ...state.draftProfile, inheritedFrom: '', confirmedAt: '' };
      }
      delete profile.checks;

      api.update((draft) => {
        const opponent = ensureOpponent(draft, context.opponent);
        draft.active = createMatch(
          { ...context, opponent: opponent.name },
          { profile, firstServer: Number(value('f-server')), opponentId: opponent.id },
        );
        draft.draftProfile = { balls: [], notes: '', observed: '', inheritedFrom: '', confirmedAt: '' };
      });
      setUi({ prefillOpponent: '' });
      api.toast(
        previous
          ? 'Encontro criado. O perfil anterior foi carregado: confirma-o no aquecimento.'
          : 'Encontro criado.',
      );
      api.go('tactics');
    },

    'match:assessOnly': (el, event, api) => api.go('tactics'),
    'match:toTactics': (el, event, api) => api.go('tactics'),

    'match:newCompetition': (el, event, api) => {
      openCompetitionDialog(api, (name) => {
        const target = document.getElementById(el.dataset.target);
        if (!target) return;
        if (!Array.from(target.options).some((o) => o.value === name)) target.add(new Option(name, name));
        target.value = name;
      });
    },

    'match:score': (el, event, api) => {
      const side = Number(el.dataset.side);
      const state = api.state;
      const tag = state.settings.detailedPoints ? ui.pendingTag : null;
      const serve = state.settings.trackServe ? ui.pendingServe : undefined;
      api.update((draft) => {
        if (!draft.active) return;
        // Num tie-break é sempre ponto a ponto, seja qual for a preferência.
        const emTiebreak = Boolean(derive(draft.active).tiebreak);
        if (draft.settings.scoringMode === 'points' || emTiebreak) {
          addPoint(draft.active, side, tag || undefined, emTiebreak ? undefined : serve);
        } else {
          addGame(draft.active, side);
        }
      });
      // Cada ponto novo começa outra vez no primeiro serviço.
      setUi({ pendingTag: null, pendingServe: 1 });
      api.render();
    },

    'match:serve': (el, event, api) => {
      setUi({ pendingServe: Number(el.dataset.value) === 2 ? 2 : 1 });
      api.render();
    },

    'match:tag': (el, event, api) => {
      const value = el.dataset.value;
      setUi({ pendingTag: ui.pendingTag === value ? null : value });
      api.render();
    },

    'match:undo': (el, event, api) => {
      api.update((draft) => {
        if (draft.active) undo(draft.active);
      });
    },

    'match:manualSet': async (el, event, api) => {
      const live = derive(api.state.active);
      const result = await promptManualSet(live.cfg, live.superDecider);
      if (!result) return;
      let error = null;
      api.update((draft) => {
        if (!draft.active) return;
        const outcome = addManualSet(draft.active, result.games[0], result.games[1], result.tiebreak);
        if (!outcome.ok) error = outcome.error;
      });
      if (error) toast(error, 'bad');
    },

    'match:finish': async (el, event, api) => {
      const state = api.state;
      const live = derive(state.active);
      const ending = live.complete
        ? 'normal'
        : await promptEnding({ ...live, score: state.active.score, formatId: state.active.format });
      if (!ending) return;
      const result = resultFor(ending, live);
      api.update((draft) => {
        const match = draft.active;
        if (!match) return;
        match.ending = ending;
        match.result = result;
        draft.matches.unshift(match);
        draft.matches.sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
        draft.active = null;
      });
      await api.flush();
      api.toast('Encontro guardado no histórico.');
      api.go('dashboard');
    },

    'match:discard': async (el, event, api) => {
      const ok = await confirmDialog('Eliminar o encontro em curso? Os dados registados perdem-se.', {
        confirmLabel: 'Eliminar',
        danger: true,
      });
      if (!ok) return;
      api.update((draft) => {
        draft.active = null;
      });
    },

    'match:editContext': (el, event, api) => editContextDialog(api.state, api),

    'match:used': (el, event, api) => {
      api.update((draft) => {
        if (draft.active) draft.active.used = el.value;
      }, { silent: true });
    },
    'match:notes': (el, event, api) => {
      api.update((draft) => {
        if (draft.active) draft.active.notes = el.value;
      }, { silent: true });
    },
  },
};
