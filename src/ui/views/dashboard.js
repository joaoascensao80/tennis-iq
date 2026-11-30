/**
 * Vista "Desempenho": leitura agregada do historico.
 *
 * Mostra apenas indicadores que o registo suporta. Quando nao ha dados
 * suficientes, o cartao diz isso em vez de apresentar um zero enganador.
 */

import { html, raw, esc } from '../../core/dom.js';
import { icon } from '../../core/icons.js';
import {
  record,
  groupBy,
  timeBand,
  competitiveIndicators,
  gameBalance,
  winRateSeries,
  patterns,
  tacticEffectiveness,
} from '../../domain/stats.js';
import { TACTIC_BY_ID } from '../../tactics/rules.js';
import { card, kpi, lineChart, groupMeters, matchRow, empty, select, field } from '../components.js';
import { ui, setUi } from '../uistate.js';

function filtered(state) {
  if (!ui.dashboardCompetition) return state.matches;
  return state.matches.filter((m) => m.competition === ui.dashboardCompetition);
}

function headlineKpis(matches) {
  const base = record(matches);
  const games = gameBalance(matches);
  return html`
    <div class="grid grid-auto">
      ${raw(kpi({ label: 'Encontros', value: base.total }))}
      ${raw(kpi({ label: 'Vitórias', value: base.wins }))}
      ${raw(kpi({ label: 'Derrotas', value: base.losses }))}
      ${raw(kpi({ label: 'Taxa de vitória', value: base.rate === null ? '—' : `${base.rate}%`, foot: `${base.decided} decididos` }))}
      ${raw(kpi({ label: 'Jogos ganhos', value: games.rate === null ? '—' : `${games.rate}%`, foot: `${games.won}–${games.lost}` }))}
    </div>
  `;
}

function indicatorCard(matches) {
  const indicators = competitiveIndicators(matches);
  const streakLabel = indicators.streak
    ? `${indicators.streak.count} ${indicators.streak.kind === 'V' ? 'V' : 'D'}`
    : '—';

  return card({
    title: 'Indicadores competitivos',
    iconName: 'spark',
    body: html`
      <div class="grid grid-auto">
        ${raw(kpi({ label: 'Últimos 10', value: indicators.last10.rate === null ? '—' : `${indicators.last10.rate}%` }))}
        ${raw(kpi({ label: 'Série atual', value: streakLabel }))}
        ${raw(kpi({ label: 'Reviravoltas', value: indicators.comebacks, foot: 'após perder o 1.º set' }))}
        ${raw(kpi({ label: 'Quebras', value: indicators.collapses, foot: 'derrotas após ganhar o 1.º set' }))}
        ${raw(
          kpi({
            label: 'Tie-breaks',
            value: indicators.tiebreaks.played ? `${indicators.tiebreaks.won}/${indicators.tiebreaks.played}` : '—',
          }),
        )}
        ${raw(
          kpi({
            label: 'Sets decisivos',
            value: indicators.decidingSets.played ? `${indicators.decidingSets.won}/${indicators.decidingSets.played}` : '—',
          }),
        )}
      </div>
    `,
  });
}

function tacticsCard(matches) {
  const rows = tacticEffectiveness(matches);
  if (!rows.length) {
    return card({
      title: 'Táticas mais eficazes',
      iconName: 'brain',
      body: empty('Avalia a eficácia das táticas durante os encontros para construir esta leitura.', 'brain'),
    });
  }
  return card({
    title: 'Táticas mais eficazes',
    iconName: 'brain',
    body: rows
      .map((row) => {
        const tactic = TACTIC_BY_ID[row.id];
        return html`
          <div class="meter ${row.rate < 50 ? 'meter--clay' : ''}">
            <div class="meter__head">
              <span>${tactic ? tactic.title : row.id}<span class="muted small"> · ${row.total} avaliações</span></span>
              <b>${row.rate}%</b>
            </div>
            <div class="meter__track"><i class="meter__fill" style="width:${row.rate}%"></i></div>
          </div>
        `;
      })
      .join(''),
  });
}

export default {
  id: 'dashboard',
  tab: 'Dashboard',
  icon: 'home',
  title: 'Performance',
  subtitle: 'A evolução do teu jogo',

  header() {
    return { titleHtml: '<em>Performance</em>', subtitle: 'A evolução do teu jogo, encontro a encontro' };
  },

  render(state) {
    const matches = filtered(state);

    if (!state.matches.length) {
      return html`
        ${raw(
          card({
            title: 'Ainda sem encontros',
            iconName: 'ball',
            body: html`
              <p>Regista o primeiro encontro para começares a ver a tua evolução, o desempenho por piso e o que funciona contra cada tipo de adversário.</p>
              <button class="btn btn--block" data-action="dashboard:new">${raw(icon('plus'))} Criar encontro</button>
            `,
          }),
        )}
      `;
    }

    const insights = patterns(matches);

    return html`
      ${raw(
        field({
          label: 'Competição',
          control: select({
            id: 'dash-competition',
            options: state.competitions.map((c) => c.name),
            value: ui.dashboardCompetition,
            placeholder: 'Todas as competições',
            action: 'dashboard:competition',
          }),
        }),
      )}

      ${raw(headlineKpis(matches))}
      ${raw(indicatorCard(matches))}

      ${insights.length
        ? raw(
            card({
              title: 'Padrões detetados',
              iconName: 'chart',
              body: `<ul style="padding-left:1.1rem;margin:0">${insights.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`,
            }),
          )
        : ''}

      ${raw(card({ title: 'Evolução de resultados', iconName: 'trend', body: lineChart(winRateSeries(matches)) }))}
      ${raw(card({ title: 'Desempenho por piso', iconName: 'court', body: groupMeters(groupBy(matches, (m) => m.surface)) }))}
      ${raw(
        card({
          title: 'Por estilo de adversário',
          iconName: 'strategy',
          body: groupMeters(groupBy(matches, (m) => m.profile?.style), {
            emptyMessage: 'Avalia o estilo dos adversários para ver esta leitura.',
          }),
        }),
      )}
      ${raw(
        card({
          title: 'Condições de jogo',
          iconName: 'sun',
          body:
            groupMeters(groupBy(matches, (m) => m.venue)) +
            '<h3 style="margin-top:var(--space-4)">Horário</h3>' +
            groupMeters(groupBy(matches, timeBand)),
        }),
      )}
      ${raw(
        card({
          title: 'Por competição',
          iconName: 'trophy',
          body: groupMeters(groupBy(state.matches, (m) => m.competition || 'Por classificar')),
        }),
      )}
      ${raw(tacticsCard(matches))}

      ${raw(
        card({
          variant: 'card--flush',
          body:
            '<header class="card__head" style="padding:var(--space-4) var(--space-4) var(--space-2)">' +
            icon('list') +
            '<h2 class="card__title">Últimos encontros</h2></header>' +
            '<div class="list">' +
            (matches.slice(0, 5).map((m) => matchRow(m, { action: 'dashboard:open' })).join('') ||
              empty('Sem encontros nesta competição.', 'ball')) +
            '</div>',
        }),
      )}

      <button class="btn btn--block btn--lg" data-action="dashboard:new" style="margin-top:var(--space-4)">
        ${raw(icon('plus'))} Novo encontro
      </button>
    `;
  },

  actions: {
    'dashboard:competition': (el, event, api) => {
      setUi({ dashboardCompetition: el.value });
      api.render();
    },
    'dashboard:new': (el, event, api) => api.go('match'),
    'dashboard:open': (el, event, api) => {
      setUi({ historyTab: 'matches', openMatchId: el.dataset.id });
      api.go('history');
    },
  },
};
