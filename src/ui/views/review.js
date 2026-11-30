/**
 * Revisão tática durante o encontro.
 *
 * Vive num módulo próprio porque é usada em dois sítios: no ecrã do encontro,
 * junto ao marcador (como pede a auditoria: marcador, evolução, estratégia
 * atual, próximo servidor e revisão no mesmo ecrã), e no ecrã da Tática,
 * para quem está a preparar fora de campo.
 */

import { html, raw, esc } from '../../core/dom.js';
import { icon } from '../../core/icons.js';
import { DIFFICULTY_CAUSES, EFFICACY } from '../../domain/model.js';
import { derive, scoreline } from '../../domain/scoring.js';
import { buildContext, buildPlan, liveReading, decideRevision, efficacySignal } from '../../tactics/engine.js';
import { card, advice, empty } from '../components.js';

/** Hipóteses em teste: uma linha por tática do plano. */
function hypotheses(state, plan) {
  const match = state.active;
  return plan
    .map((tactic) => {
      const current = match.feedback[tactic.id]?.value || '';
      const signal = efficacySignal(match, tactic.id);
      return html`
        <div class="field">
          <span class="field__label">${tactic.title}</span>
          <select data-action="review:feedback" data-id="${tactic.id}">
            <option value="">Por testar</option>
            ${raw(
              EFFICACY.map(
                (value) => `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(value)}</option>`,
              ).join(''),
            )}
          </select>
          ${signal
            ? raw(
                `<span class="field__hint">Desde que foi adotada: ${signal.won}–${signal.lost} em jogos. ` +
                  `Sinal automático: ${esc(signal.suggestion.toLowerCase())}.</span>`,
              )
            : ''}
        </div>
      `;
    })
    .join('');
}

/**
 * Cartão de revisão.
 * @param {object} state
 * @param {{compact?: boolean}} [options] compact omite o marcador, já visível no ecrã do encontro
 */
export function reviewCard(state, options = {}) {
  const match = state.active;
  if (!match) {
    return card({
      title: 'Revisão durante o encontro',
      iconName: 'refresh',
      body: empty('Cria um encontro para validar hipóteses e registar decisões em campo.', 'clipboard'),
    });
  }

  const ctx = buildContext(state, match);
  const { plan } = buildPlan(ctx, 3);
  const notes = liveReading(ctx);
  const last = match.revisions.at(-1);

  return card({
    title: 'Revisão tática',
    iconName: 'refresh',
    hint: options.compact ? '' : scoreline(match),
    body: html`
      ${options.compact ? '' : raw(`<p class="small muted">${esc(match.competition || 'Sem competição')}</p>`)}
      ${raw(notes.map((note) => advice(note.text, note.tone === 'warn' ? 'warn' : '')).join(''))}
      <h3 style="margin-top:var(--space-4)">Validar hipóteses</h3>
      ${raw(hypotheses(state, plan))}
      <form data-action="review:revise" class="stack-sm" style="margin-top:var(--space-4)">
        <div class="field">
          <span class="field__label">O plano está a funcionar?</span>
          <select name="efficacy">
            <option>Sim</option>
            <option>Parcialmente</option>
            <option>Não</option>
          </select>
        </div>
        <div class="field">
          <span class="field__label">Principal dificuldade</span>
          <select name="cause">
            ${raw(DIFFICULTY_CAUSES.map((value) => `<option>${esc(value)}</option>`).join(''))}
          </select>
        </div>
        <button class="btn btn--block" type="submit">${raw(icon('check'))} Registar decisão</button>
      </form>
      ${last
        ? raw(
            `<div class="advice" style="margin-top:var(--space-3)"><b>${esc(last.decision)}</b> · ${esc(last.score)}<br>${esc(last.detail)}</div>`,
          )
        : ''}
      ${match.revisions.length > 1
        ? raw(
            `<details><summary>Histórico de decisões (${match.revisions.length})</summary>` +
              match.revisions
                .map((r) => `<p class="small">${esc(r.score)} · <b>${esc(r.decision)}</b> — ${esc(r.cause)}</p>`)
                .join('') +
              '</details>',
          )
        : ''}
    `,
  });
}

/** Estratégia em curso, em forma compacta, para o ecrã do encontro. */
export function currentStrategyCard(state) {
  const ctx = buildContext(state, state.active);
  const { plan } = buildPlan(ctx, 3);
  if (!plan.length) return card({ title: 'Estratégia atual', iconName: 'target', body: empty('Avalia o adversário na vista Tática.', 'target') });

  const confirmed = plan.filter((t) => t.live === 'Eficaz');
  const lead = confirmed[0] || plan[0];

  return card({
    title: 'Estratégia atual',
    iconName: 'target',
    hint: confirmed.length ? 'confirmada em campo' : 'por validar',
    body: html`
      <p style="margin-bottom:var(--space-2)"><b>${lead.title}</b><br />
        <span class="small muted">${lead.summary}</span>
      </p>
      <ul style="padding-left:1.1rem;margin:0 0 var(--space-3)">
        ${raw(plan.slice(1).map((t) => `<li class="small">${esc(t.title)}</li>`).join(''))}
      </ul>
      <button type="button" class="btn btn--ghost btn--sm btn--block" data-action="review:toTactics">
        Abrir plano completo
      </button>
    `,
  });
}

/** Ações partilhadas pelas duas vistas que mostram a revisão. */
export const reviewActions = {
  'review:feedback': (el, event, api) => {
    const { id } = el.dataset;
    const value = el.value;
    api.update((draft) => {
      if (!draft.active) return;
      if (!value) {
        delete draft.active.feedback[id];
        return;
      }
      const played = derive(draft.active).history.length;
      draft.active.feedback[id] = { value, atGame: draft.active.feedback[id]?.atGame ?? played };
    });
  },

  'review:revise': (form, event, api) => {
    const data = new FormData(form);
    const state = api.state;
    if (!state.active) return;
    const { plan } = buildPlan(buildContext(state, state.active), 3);
    const outcome = decideRevision({ cause: data.get('cause'), efficacy: data.get('efficacy') }, plan);
    api.update((draft) => {
      draft.active.revisions.push({
        at: new Date().toISOString(),
        score: scoreline(draft.active),
        games: derive(draft.active).history.length,
        cause: data.get('cause'),
        efficacy: data.get('efficacy'),
        decision: outcome.decision,
        detail: outcome.detail,
      });
    });
    api.toast(`Decisão registada: ${outcome.decision.toLowerCase()}`);
  },

  'review:toTactics': (el, event, api) => api.go('tactics'),
};
