/**
 * Vista "Tática": avaliacao do adversario, plano recomendado, testes a fazer
 * nos primeiros jogos e revisao durante o encontro.
 *
 * E a vista de entrada da aplicacao, porque e a que se usa no aquecimento.
 */

import { html, raw, esc, formatDate } from '../../core/dom.js';
import { icon } from '../../core/icons.js';
import { OPPONENT_TRAITS, UNCOMFORTABLE_BALLS, HANDS } from '../../domain/model.js';
import { scoreline } from '../../domain/scoring.js';
import { buildContext, buildPlan } from '../../tactics/engine.js';
import { GROUND_RULES } from '../../tactics/rules.js';
import { ui, setUi } from '../uistate.js';
import { openOpponentDialog } from './history.js';
import { reviewCard, reviewActions } from './review.js';
import { card, ratingRow, chipGroup, planCard, advice, checkItem, field, select } from '../components.js';

/** Perfil ativo: o do encontro em curso, ou o rascunho de avaliacao avulsa. */
/**
 * De quem é o perfil que está a ser avaliado.
 *
 * Com um encontro em curso é sempre o desse encontro. Sem encontro, pode ser
 * a ficha de um adversário guardado — é assim que se avalia alguém com quem
 * ainda não há jogo marcado — ou o rascunho avulso.
 */
function assessmentTarget(state) {
  if (state.active) {
    return { profile: state.active.profile, name: state.active.opponent, id: state.active.opponentId, kind: 'match' };
  }
  const entry = ui.assessingOpponentId
    ? state.opponents.find((o) => o.id === ui.assessingOpponentId)
    : null;
  if (entry) {
    entry.profile ||= {};
    return { profile: entry.profile, name: entry.name, id: entry.id, kind: 'opponent' };
  }
  return { profile: state.draftProfile, name: '', id: '', kind: 'draft' };
}

function activeProfile(state) {
  return assessmentTarget(state).profile;
}

/** Já foi avaliada alguma coisa neste perfil? */
function hasAssessment(profile) {
  if (!profile) return false;
  if (profile.balls?.length) return true;
  return OPPONENT_TRAITS.some((t) => profile[t.key]) || Boolean(profile.hand) || Boolean(profile.notes);
}

/** Seletor de quem se está a avaliar, quando não há encontro em curso. */
function targetPicker(state) {
  if (state.active) return '';
  const target = assessmentTarget(state);
  const options = [
    { value: '', label: 'Avaliação avulsa (não guardada)' },
    ...state.opponents.map((o) => ({ value: o.id, label: o.name })),
  ];

  return card({
    title: 'Quem estás a avaliar',
    iconName: 'users',
    body: html`
      ${raw(
        field({
          control: select({
            id: 'assess-target',
            options,
            value: ui.assessingOpponentId,
            action: 'tactics:target',
          }),
          hint:
            target.kind === 'opponent'
              ? `A avaliação fica guardada na ficha de ${target.name} e serve de ponto de partida quando marcares o encontro.`
              : 'Escolhe um adversário para a avaliação ficar guardada, ou cria um novo.',
        }),
      )}
      <button class="btn btn--ghost btn--sm btn--block" data-action="tactics:newOpponent">
        ${raw(icon('plus'))} Novo adversário
      </button>
    `,
  });
}

/**
 * Os dois caminhos depois de avaliar.
 *
 * Numa avaliação avulsa pede-se primeiro o nome; com um adversário escolhido
 * a avaliação já está na ficha dele e os botões apenas confirmam e seguem.
 */
function saveActions(state) {
  if (state.active) return '';
  const target = assessmentTarget(state);
  const pronto = hasAssessment(target.profile);

  return card({
    title: 'Guardar a avaliação',
    iconName: 'check',
    body: html`
      <div class="row">
        <button class="btn grow" data-action="tactics:saveAndMatch" ${pronto ? '' : 'disabled'}>
          ${raw(icon('ball'))} Gravar e avançar para encontro
        </button>
        <button class="btn btn--ghost grow" data-action="tactics:saveOnly" ${pronto ? '' : 'disabled'}>
          ${raw(icon('check'))} Gravar sem encontro
        </button>
      </div>
      <span class="field__hint">
        ${pronto
          ? target.kind === 'opponent'
            ? `A avaliação está a ser guardada na ficha de ${target.name} à medida que avalias. Os botões servem para confirmar e seguir.`
            : 'Vais escolher o nome do adversário a seguir; a avaliação fica guardada na ficha dele.'
          : 'Avalia pelo menos uma característica para poder gravar.'}
      </span>
    `,
  });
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

/**
 * Banner de confirmação quando o perfil veio de um encontro anterior.
 * A auditoria pede que as avaliações sejam guardadas e depois confirmadas ou
 * atualizadas em campo, em vez de serem assumidas como válidas.
 */
function inheritedBanner(state) {
  const profile = activeProfile(state);
  if (!state.active || !profile.inheritedFrom || profile.confirmedAt) return '';
  return html`
    <div class="card" style="border-left:4px solid var(--clay-500)">
      <p class="small" style="margin-bottom:var(--space-3)">
        Este perfil foi carregado
        ${profile.inheritedFrom === 'ficha'
          ? 'da ficha do adversário'
          : raw(`do encontro de <b>${esc(formatDate(profile.inheritedFrom))}</b>`)}.
        Confirma-o no aquecimento ou corrige o que estiver diferente.
      </p>
      <div class="row">
        <button class="btn btn--sm grow" data-action="tactics:confirmProfile">
          ${raw(icon('check'))} Confirmar avaliação
        </button>
      </div>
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
    hint: profile.confirmedAt ? 'confirmado' : 'toca para alternar',
    body: html`
      ${raw(
        ratingRow({
          label: 'Mão dominante',
          iconName: 'racket',
          name: 'hand',
          action: 'tactics:rate',
          options: HANDS,
          value: profile.hand || '',
        }),
      )}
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

/**
 * Grava a avaliação e, se pedido, segue para o formulário do encontro.
 * Numa avaliação avulsa pede primeiro o nome do adversário.
 */
function saveAssessment(api, goToMatch) {
  const target = assessmentTarget(api.state);

  const finish = (name) => {
    if (goToMatch) {
      setUi({ prefillOpponent: name });
      api.go('match');
      api.toast(`Avaliação de ${name} guardada. Preenche o contexto do encontro.`);
    } else {
      api.render();
      api.toast(`Avaliação de ${name} guardada na ficha dele.`);
    }
  };

  if (target.kind === 'opponent') {
    finish(target.name);
    return;
  }

  openOpponentDialog(api, (id, name) => {
    api.update((draft) => {
      const entry = draft.opponents.find((o) => o.id === id);
      if (!entry) return;
      // A avaliação avulsa passa a ser a ficha dele, e o rascunho limpa-se.
      entry.profile = { ...draft.draftProfile };
      draft.draftProfile = { balls: [], notes: '', observed: '', inheritedFrom: '', confirmedAt: '' };
    });
    setUi({ assessingOpponentId: id });
    finish(name);
  });
}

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
    const target = assessmentTarget(state);
    const ctx = buildContext(state, state.active, {
      profile: target.profile,
      opponentId: target.id,
      opponentName: target.name,
    });
    const plan = buildPlan(ctx, 3);

    return html`
      ${raw(opponentStrip(state))}
      ${raw(targetPicker(state))}
      ${raw(inheritedBanner(state))}
      ${raw(assessmentCard(state))}
      ${raw(saveActions(state))}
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
      ${raw(reviewCard(state))}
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
    ...reviewActions,
    'tactics:rate': (el, event, api) => {
      const { field: key, value } = el.dataset;
      api.update((state) => {
        const profile = assessmentTarget(state).profile;
        profile[key] = profile[key] === value ? '' : value;
      });
    },

    'tactics:ball': (el, event, api) => {
      const { value } = el.dataset;
      api.update((state) => {
        const profile = assessmentTarget(state).profile;
        profile.balls = Array.isArray(profile.balls) ? profile.balls : [];
        const index = profile.balls.indexOf(value);
        if (index === -1) profile.balls.push(value);
        else profile.balls.splice(index, 1);
      });
    },

    'tactics:notes': (el, event, api) => {
      api.update(
        (state) => {
          const profile = assessmentTarget(state).profile;
          profile.notes = el.value;
        },
        { silent: true },
      );
    },

    'tactics:observed': (el, event, api) => {
      api.update(
        (state) => {
          const profile = assessmentTarget(state).profile;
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

    'tactics:toggleExcluded': (el, event, api) => {
      setUi({ showExcluded: !ui.showExcluded });
      api.render();
    },

    'tactics:confirmProfile': (el, event, api) => {
      api.update((draft) => {
        if (draft.active) draft.active.profile.confirmedAt = new Date().toISOString();
      });
      api.toast('Avaliação confirmada.');
    },

    'tactics:target': (el, event, api) => {
      setUi({ assessingOpponentId: el.value });
      api.render();
    },

    'tactics:saveOnly': (el, event, api) => saveAssessment(api, false),
    'tactics:saveAndMatch': (el, event, api) => saveAssessment(api, true),

    'tactics:newOpponent': (el, event, api) => {
      openOpponentDialog(api, (id, name) => {
        setUi({ assessingOpponentId: id });
        api.render();
        api.toast(`${name} criado. A avaliação fica guardada na ficha dele.`);
      });
    },

    'tactics:matchWith': (el, event, api) => {
      const entry = api.state.opponents.find((o) => o.id === ui.assessingOpponentId);
      setUi({ prefillOpponent: entry?.name || '' });
      api.go('match');
    },

    'tactics:toMatch': (el, event, api) => api.go('match'),
    'tactics:newMatch': (el, event, api) => api.go('match'),
  },
};
