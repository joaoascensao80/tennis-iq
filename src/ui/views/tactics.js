/**
 * Vista "Tática": avaliacao do adversario, plano recomendado, testes a fazer
 * nos primeiros jogos e revisao durante o encontro.
 *
 * E a vista de entrada da aplicacao, porque e a que se usa no aquecimento.
 */

import { html, raw, esc } from '../../core/dom.js';
import { icon } from '../../core/icons.js';
import {
  OPPONENT_TRAITS,
  UNCOMFORTABLE_BALLS,
  DIFFICULTY_CAUSES,
  EFFICACY,
} from '../../domain/model.js';
import { derive, scoreline } from '../../domain/scoring.js';
import { buildContext, buildPlan, liveReading, decideRevision, efficacySignal } from '../../tactics/engine.js';
import { GROUND_RULES } from '../../tactics/rules.js';
import { ui, setUi } from '../uistate.js';
import {
  card,
  ratingRow,
  chipGroup,
  planCard,
  advice,
  checkItem,
  empty,
  field,
} from '../components.js';

/** Perfil ativo: o do encontro em curso, ou o rascunho de avaliacao avulsa. */
function activeProfile(state) {
  return state.active ? state.active.profile : state.draftProfile;
}

function activeChecks(state) {
  if (state.active) return (state.active.checks ||= {});
  return (state.draftProfile.checks ||= {});
}

/* --- Blocos --------------------------------------------------------------- */

function opponentStrip(state) {
  const match = state.active;
  if (!match) return '';
  const traits = OPPONENT_TRAITS.filter((t) => match.profile[t.key])
    .slice(0, 4)
    .map((t) => {
      const index = t.scale.indexOf(match.profile[t.key]);
      const tone = t.ordinal === false ? '' : index === 0 ? 'pill--bad' : index === 2 ? 'pill--good' : '';
      return `<span class="pill ${tone}">${esc(t.label)}: ${esc(match.profile[t.key])}</span>`;
    })
    .join('');

  return html`
    <div class="card row" style="gap:var(--space-3)">
      <span class="scoreboard__flag" style="min-height:38px"></span>
      <div class="grow">
        <div class="list__title">${match.opponent}</div>
        <div class="list__sub">${match.competition || 'Sem competição'} · ${scoreline(match)}</div>
      </div>
      <div class="pill-group">${raw(traits || '<span class="pill">Por avaliar</span>')}</div>
    </div>
  `;
}

function assessmentCard(state) {
  const profile = activeProfile(state);
  const rows = OPPONENT_TRAITS.map((trait) =>
    ratingRow({
      label: trait.label,
      iconName: trait.icon,
      name: trait.key,
      action: 'tactics:rate',
      options: trait.scale,
      value: profile[trait.key] || '',
    }),
  ).join('');

  return card({
    title: 'Avaliar adversário',
    iconName: 'target',
    hint: 'toca para alternar',
    body: html`
      ${raw(rows)}
      <div class="field" style="margin-top:var(--space-4)">
        <span class="field__label">Bolas que o incomodam</span>
        ${raw(chipGroup({ action: 'tactics:ball', options: UNCOMFORTABLE_BALLS, selected: profile.balls || [] }))}
        <span class="field__hint">Seleciona as que confirmares em campo. Cada uma aciona regras específicas.</span>
      </div>
      ${raw(
        field({
          label: 'Observações',
          control: `<textarea data-input="tactics:notes" placeholder="Ex.: fuga sistemática para bater de direita; recua muito na resposta.">${esc(profile.notes || '')}</textarea>`,
        }),
      )}
    `,
  });
}

function testsCard(state, plan) {
  const checks = activeChecks(state);
  const items = plan.plan.map((tactic) =>
    checkItem({ id: tactic.id, text: tactic.test, checked: checks[tactic.id], action: 'tactics:check' }),
  );

  items.push(
    checkItem({
      id: 'serve-sides',
      text: 'Testar o serviço ao corpo e aos dois lados.',
      checked: checks['serve-sides'],
      action: 'tactics:check',
    }),
    checkItem({
      id: 'point-sources',
      text: 'Identificar como ganho e como perco pontos.',
      checked: checks['point-sources'],
      action: 'tactics:check',
    }),
  );

  const profile = activeProfile(state);

  return card({
    title: 'Testar nos primeiros 3 jogos',
    iconName: 'flask',
    body: html`
      <div class="checklist">${raw(items.join(''))}</div>
      ${raw(
        field({
          label: 'Como ganho e perco pontos?',
          control: `<textarea data-input="tactics:observed" placeholder="Ex.: ganha pontos com a direita cruzada; falha bolas altas na esquerda.">${esc(profile.observed || '')}</textarea>`,
        }),
      )}
    `,
  });
}

function reviewCard(state, plan) {
  const match = state.active;
  if (!match) {
    return card({
      title: 'Revisão durante o encontro',
      iconName: 'refresh',
      body: empty('Cria um encontro para validar hipóteses e registar decisões em campo.', 'clipboard'),
    });
  }

  const ctx = buildContext(state, match);
  const notes = liveReading(ctx);
  const last = match.revisions.at(-1);

  const hypotheses = plan.plan
    .map((tactic) => {
      const current = match.feedback[tactic.id]?.value || '';
      const signal = efficacySignal(match, tactic.id);
      return html`
        <div class="field">
          <span class="field__label">${tactic.title}</span>
          <select data-action="tactics:feedback" data-id="${tactic.id}">
            <option value="">Por testar</option>
            ${raw(
              EFFICACY.map((value) => `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(value)}</option>`).join(''),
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

  return card({
    title: 'Revisão durante o encontro',
    iconName: 'refresh',
    body: html`
      <p class="small muted">${scoreline(match)} · ${match.competition || 'Sem competição'}</p>
      ${raw(notes.map((note) => advice(note.text, note.tone === 'warn' ? 'warn' : '')).join(''))}
      <h3 style="margin-top:var(--space-4)">Validar hipóteses</h3>
      ${raw(hypotheses)}
      <form data-action="tactics:revise" class="stack-sm" style="margin-top:var(--space-4)">
        <div class="field">
          <label class="field__label" for="eff">O plano está a funcionar?</label>
          <select id="eff" name="efficacy">
            <option>Sim</option>
            <option>Parcialmente</option>
            <option>Não</option>
          </select>
        </div>
        <div class="field">
          <label class="field__label" for="cause">Principal dificuldade</label>
          <select id="cause" name="cause">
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

function reasoningCard(plan, showExcluded) {
  const dropped = plan.dropped.length
    ? `<p class="small muted">Excluídas por incompatibilidade: ${plan.dropped
        .map((d) => `${esc(d.id)} (conflito com ${esc(d.because)})`)
        .join(', ')}.</p>`
    : '';

  const alternatives = plan.alternatives.length
    ? `<h3>Alternativas em espera</h3>` +
      plan.alternatives
        .map(
          (t) =>
            `<p class="small"><b>${esc(t.title)}</b> — ${esc(t.summary)} <span class="muted">(prioridade ${t.score.toFixed(1)})</span></p>`,
        )
        .join('')
    : '';

  const excluded = showExcluded && plan.excluded.length
    ? `<h3>Não aplicáveis agora</h3>` +
      plan.excluded.map((t) => `<p class="small"><b>${esc(t.title)}</b> — ${esc(t.reason)}</p>`).join('')
    : '';

  return card({
    title: 'Porquê este plano',
    iconName: 'brain',
    body: html`
      <p class="small muted">
        ${plan.completeness.rated}/${plan.completeness.total} características avaliadas ·
        ${plan.completeness.label}
      </p>
      ${raw(dropped)}
      ${raw(alternatives)}
      ${raw(excluded)}
      <button type="button" class="btn btn--ghost btn--sm" data-action="tactics:toggleExcluded">
        ${showExcluded ? 'Ocultar' : 'Ver'} regras não aplicáveis
      </button>
    `,
  });
}

/* --- Vista ---------------------------------------------------------------- */

export default {
  id: 'tactics',
  tab: 'Tática',
  icon: 'clipboard',
  title: 'Modo Tático',
  subtitle: 'Aquecimento e primeiros jogos',

  header(state) {
    return {
      titleHtml: 'Modo <em>Tático</em>',
      subtitle: state.active ? `vs. ${state.active.opponent}` : 'Aquecimento e primeiros jogos',
    };
  },

  render(state) {
    const ctx = buildContext(state, state.active);
    const plan = buildPlan(ctx, 3);

    return html`
      ${raw(opponentStrip(state))}
      ${raw(assessmentCard(state))}
      ${raw(planCard(plan.plan))}
      ${plan.cautions.length
        ? raw(
            card({
              title: 'A evitar',
              iconName: 'warning',
              body: plan.cautions.map((c) => advice(c.text, 'warn')).join(''),
            }),
          )
        : ''}
      ${raw(
        card({
          title: 'Posicionamento',
          iconName: 'court',
          body: `<p>${esc(plan.positioning)}</p>`,
        }),
      )}
      ${raw(testsCard(state, plan))}
      ${raw(reviewCard(state, plan))}
      ${raw(reasoningCard(plan, ui.showExcluded))}
      ${raw(
        card({
          title: 'As minhas regras de base',
          iconName: 'list',
          body: GROUND_RULES.map((rule) => advice(rule)).join(''),
        }),
      )}
      ${state.active
        ? raw(
            `<button class="btn btn--block btn--lg" data-action="tactics:toMatch" style="margin-top:var(--space-4)">${icon('ball')} Ir para o marcador</button>`,
          )
        : raw(
            `<button class="btn btn--block btn--lg" data-action="tactics:newMatch" style="margin-top:var(--space-4)">${icon('plus')} Criar encontro</button>`,
          )}
    `;
  },

  actions: {
    'tactics:rate': (el, event, api) => {
      const { field: key, value } = el.dataset;
      api.update((state) => {
        const profile = state.active ? state.active.profile : state.draftProfile;
        profile[key] = profile[key] === value ? '' : value;
      });
    },

    'tactics:ball': (el, event, api) => {
      const { value } = el.dataset;
      api.update((state) => {
        const profile = state.active ? state.active.profile : state.draftProfile;
        profile.balls = Array.isArray(profile.balls) ? profile.balls : [];
        const index = profile.balls.indexOf(value);
        if (index === -1) profile.balls.push(value);
        else profile.balls.splice(index, 1);
      });
    },

    'tactics:notes': (el, event, api) => {
      api.update(
        (state) => {
          const profile = state.active ? state.active.profile : state.draftProfile;
          profile.notes = el.value;
        },
        { silent: true },
      );
    },

    'tactics:observed': (el, event, api) => {
      api.update(
        (state) => {
          const profile = state.active ? state.active.profile : state.draftProfile;
          profile.observed = el.value;
        },
        { silent: true },
      );
    },

    'tactics:check': (el, event, api) => {
      const { id } = el.dataset;
      api.update((state) => {
        const checks = state.active ? (state.active.checks ||= {}) : (state.draftProfile.checks ||= {});
        checks[id] = !checks[id];
      });
    },

    'tactics:feedback': (el, event, api) => {
      const { id } = el.dataset;
      const value = el.value;
      api.update((state) => {
        if (!state.active) return;
        if (!value) delete state.active.feedback[id];
        else {
          const played = derive(state.active).history.length;
          state.active.feedback[id] = { value, atGame: state.active.feedback[id]?.atGame ?? played };
        }
      });
    },

    'tactics:revise': (form, event, api) => {
      const data = new FormData(form);
      const state = api.state;
      if (!state.active) return;
      const ctx = buildContext(state, state.active);
      const { plan } = buildPlan(ctx, 3);
      const outcome = decideRevision(
        { cause: data.get('cause'), efficacy: data.get('efficacy') },
        plan,
      );
      api.update((draft) => {
        draft.active.revisions.push({
          at: new Date().toISOString(),
          score: scoreline(draft.active),
          cause: data.get('cause'),
          efficacy: data.get('efficacy'),
          decision: outcome.decision,
          detail: outcome.detail,
        });
      });
      api.toast(`Decisão registada: ${outcome.decision.toLowerCase()}`);
    },

    'tactics:toggleExcluded': (el, event, api) => {
      setUi({ showExcluded: !ui.showExcluded });
      api.render();
    },

    'tactics:toMatch': (el, event, api) => api.go('match'),
    'tactics:newMatch': (el, event, api) => api.go('match'),
  },
};
