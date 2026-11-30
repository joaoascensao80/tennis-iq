/**
 * Vista "Encontro": criacao do encontro e registo do marcador em campo.
 *
 * Esta e a vista usada com o telemovel na mao entre pontos, por isso os
 * alvos de toque sao grandes, as accoes destrutivas pedem confirmacao e o
 * estado e gravado a cada evento.
 */

import { html, raw, esc, toast, confirmDialog, formatDate } from '../../core/dom.js';
import { icon } from '../../core/icons.js';
import {
  SURFACES,
  VENUES,
  FORMATS,
  DEFAULT_FORMAT,
  POINT_TAGS,
  RESULTS,
  createMatch,
  nameKey,
} from '../../domain/model.js';
import {
  derive,
  gameLabel,
  pressure,
  addPoint,
  addGame,
  addManualSet,
  undo,
  ME,
  OPP,
} from '../../domain/scoring.js';
import { buildContext, buildPlan } from '../../tactics/engine.js';
import { card, field, select, empty } from '../components.js';
import { ui, setUi } from '../uistate.js';
import { openCompetitionDialog, competitionOptions } from './competitions.js';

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
  const names = [...new Set(state.matches.map((m) => m.opponent).filter(Boolean))];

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
                  `<input id="f-opponent" type="text" list="known-names" required placeholder="Nome do adversário">` +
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
  const label = gameLabel(live, state.settings.playerName || 'Tu', match.opponent);
  const moments = pressure(live, state.settings.playerName || 'Tu', match.opponent);
  const setNumber = live.sets.length + 1;
  const caption = live.complete
    ? 'Encontro concluído'
    : live.tiebreak
      ? `Tie-break (Set ${setNumber})`
      : `Jogo atual (Set ${setNumber})`;

  return html`
    <div class="gamebox">
      <div class="gamebox__label">${caption}</div>
      <div class="gamebox__score">
        <span class="me">${label.me}</span><span class="sep">–</span><span>${label.opp}</span>
      </div>
      <div class="gamebox__state">${moments.map((m) => m.text).join(' · ') || label.note}</div>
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

function reminders(state) {
  const ctx = buildContext(state, state.active);
  const { plan } = buildPlan(ctx, 3);
  if (!plan.length) return empty('Avalia o adversário na vista Tática.', 'target');
  return html`
    <ul style="padding-left:1.1rem;margin:0">
      ${raw(plan.map((t) => `<li style="margin-bottom:var(--space-2)"><b>${esc(t.title)}</b><br><span class="small muted">${esc(t.summary)}</span></li>`).join(''))}
    </ul>
    <button type="button" class="btn btn--ghost btn--sm btn--block" style="margin-top:var(--space-3)" data-action="match:toTactics">
      Abrir plano completo
    </button>
  `;
}

function liveMatch(state) {
  const match = state.active;
  const live = derive(match);
  const pointsMode = state.settings.scoringMode === 'points';
  const detailed = state.settings.detailedPoints && pointsMode;

  const actionButtons = live.complete
    ? ''
    : html`
        <div class="point-buttons">
          <button class="btn" data-action="match:score" data-side="0">
            ${raw(icon('plus'))} ${pointsMode ? 'Ponto meu' : 'Jogo meu'}
          </button>
          <button class="btn btn--clay" data-action="match:score" data-side="1">
            ${raw(icon('plus'))} ${pointsMode ? 'Ponto dele' : 'Jogo dele'}
          </button>
        </div>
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
    <div class="row" style="margin-top:var(--space-3)">
      <button class="btn btn--ghost grow" data-action="match:undo" ${live.canUndo ? '' : 'disabled'}>
        ${raw(icon('undo'))} Desfazer
      </button>
      <button class="btn btn--ghost grow" data-action="match:manualSet">${raw(icon('layers'))} Introduzir set</button>
      <button class="btn btn--positive grow" data-action="match:finish">${raw(icon('flag'))} Finalizar</button>
    </div>

    <div class="grid grid-pair" style="margin-top:var(--space-4)">
      ${raw(card({ title: 'Evolução do marcador', iconName: 'trend', body: timeline(live) }))}
      ${raw(card({ title: 'Lembretes táticos', iconName: 'target', body: reminders(state) }))}
    </div>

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

    <div class="row" style="margin-top:var(--space-4)">
      <button class="btn btn--ghost grow" data-action="match:editContext">${raw(icon('edit'))} Editar contexto</button>
      <button class="btn btn--danger grow" data-action="match:discard">${raw(icon('trash'))} Cancelar encontro</button>
    </div>
  `;
}

/* --- Dialogos ------------------------------------------------------------- */

function promptResult() {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = html`
      <div class="dialog__head"><h2>Resultado final</h2></div>
      <div class="dialog__body">
        <p class="small muted">O encontro não chegou ao fim do formato escolhido. Como queres registá-lo?</p>
      </div>
      <div class="dialog__foot">
        <button class="btn" value="V">Vitória</button>
        <button class="btn btn--clay" value="D">Derrota</button>
        <button class="btn btn--ghost" value="I">Inconclusivo</button>
      </div>
    `;
    dialog.addEventListener('click', (event) => {
      const btn = event.target.closest('button');
      if (btn) dialog.close(btn.value);
    });
    dialog.addEventListener('close', () => {
      const value = dialog.returnValue;
      dialog.remove();
      resolve(['V', 'D', 'I'].includes(value) ? value : null);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

function promptManualSet() {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = html`
      <form method="dialog">
        <div class="dialog__head"><h2>Introduzir set</h2></div>
        <div class="dialog__body">
          <div class="grid grid-2">
            <div class="field"><label class="field__label" for="ms-a">Os meus jogos</label><input id="ms-a" type="number" min="0" max="20" required></div>
            <div class="field"><label class="field__label" for="ms-b">Jogos dele</label><input id="ms-b" type="number" min="0" max="20" required></div>
          </div>
          <p class="field__hint">Usa esta opção quando o set já terminou e não foi registado ponto a ponto.</p>
          <p class="field__error" id="ms-error" role="alert"></p>
        </div>
        <div class="dialog__foot">
          <button class="btn btn--ghost" type="button" data-close>Cancelar</button>
          <button class="btn" value="ok">Adicionar</button>
        </div>
      </form>
    `;
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close(''));
    dialog.addEventListener('close', () => {
      if (dialog.returnValue !== 'ok') {
        dialog.remove();
        resolve(null);
        return;
      }
      const a = Number(dialog.querySelector('#ms-a').value);
      const b = Number(dialog.querySelector('#ms-b').value);
      dialog.remove();
      resolve([a, b]);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

function editContextDialog(state, api) {
  const match = state.active;
  const dialog = document.createElement('dialog');
  dialog.innerHTML = html`
    <form method="dialog">
      <div class="dialog__head"><h2>Editar encontro em curso</h2></div>
      <div class="dialog__body stack-sm">
        ${raw(field({ label: 'Adversário', control: `<input id="e-opponent" value="${esc(match.opponent)}" required>` }))}
        ${raw(
          field({
            label: 'Competição',
            control: select({ id: 'e-competition', options: competitionOptions(state, match.competition), value: match.competition, placeholder: 'Selecionar competição' }),
          }),
        )}
        <div class="grid grid-2">
          ${raw(field({ label: 'Data', control: `<input id="e-date" type="date" value="${esc(match.date)}">` }))}
          ${raw(field({ label: 'Hora', control: `<input id="e-time" type="time" value="${esc(match.time)}">` }))}
          ${raw(field({ label: 'Piso', control: select({ id: 'e-surface', options: SURFACES, value: match.surface }) }))}
          ${raw(field({ label: 'Condições', control: select({ id: 'e-venue', options: VENUES, value: match.venue }) }))}
        </div>
      </div>
      <div class="dialog__foot">
        <button class="btn btn--ghost" type="button" data-close>Cancelar</button>
        <button class="btn" value="ok">Guardar</button>
      </div>
    </form>
  `;
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close(''));
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'ok') {
      const value = (id) => dialog.querySelector(`#${id}`).value.trim();
      const next = {
        opponent: value('e-opponent'),
        competition: value('e-competition'),
        date: value('e-date'),
        time: value('e-time'),
        surface: value('e-surface'),
        venue: value('e-venue'),
      };
      if (!next.opponent || !next.competition) {
        toast('Adversário e competição são obrigatórios.', 'bad');
      } else {
        api.update((draft) => Object.assign(draft.active, next));
      }
    }
    dialog.remove();
  });
  document.body.append(dialog);
  dialog.showModal();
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
      };
      if (!context.competition || !context.opponent || !context.date || !context.time) {
        toast('Preenche competição, adversário, data e hora.', 'bad');
        return;
      }

      const state = api.state;
      const previous = state.matches.find((m) => nameKey(m.opponent) === nameKey(context.opponent));
      const profile = previous ? { ...previous.profile, checks: {} } : { ...state.draftProfile };
      delete profile.checks;

      api.update((draft) => {
        draft.active = createMatch(context, { profile, firstServer: Number(value('f-server')) });
        draft.draftProfile = { balls: [], notes: '', observed: '' };
      });
      api.toast(previous ? 'Encontro criado com o perfil anterior do adversário.' : 'Encontro criado.');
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
      api.update((draft) => {
        if (!draft.active) return;
        if (draft.settings.scoringMode === 'points') addPoint(draft.active, side, tag || undefined);
        else addGame(draft.active, side);
      });
      setUi({ pendingTag: null });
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
      const result = await promptManualSet();
      if (!result) return;
      let error = null;
      api.update((draft) => {
        if (!draft.active) return;
        const outcome = addManualSet(draft.active, result[0], result[1]);
        if (!outcome.ok) error = outcome.error;
      });
      if (error) toast(error, 'bad');
    },

    'match:finish': async (el, event, api) => {
      const state = api.state;
      const live = derive(state.active);
      let result = live.complete ? (live.winner === ME ? RESULTS.WIN : RESULTS.LOSS) : await promptResult();
      if (!result) return;
      api.update((draft) => {
        const match = draft.active;
        if (!match) return;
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
