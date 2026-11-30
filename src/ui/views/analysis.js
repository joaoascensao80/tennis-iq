/**
 * Painel de análise do jogo disputado.
 *
 * Usa-se no painel de desempenho, somando os encontros filtrados, e no
 * detalhe de um encontro. É o mesmo cálculo nos dois casos.
 *
 * A leitura principal é de **jogos**, porque é esse o registo normal:
 * serviços mantidos, breaks conseguidos e breaks sofridos. Tudo isto deriva
 * apenas de quem servia e de quem ganhou cada jogo.
 *
 * A secção de pontos só aparece para quem tiver ligado o registo ponto a
 * ponto. Nada é mostrado sem amostra que o sustente, e cada percentagem traz
 * os números absolutos ao lado.
 */

import { html, raw, esc } from '../../core/dom.js';
import { playStats } from '../../domain/stats.js';
import { card, kpi, meter, empty } from '../components.js';

const pct = (value) => (value === null || value === undefined ? '—' : `${value}%`);

/** Barra comparativa: os meus números à esquerda, os dele à direita. */
function versus(label, mine, theirs) {
  const total = mine + theirs;
  const share = total > 0 ? Math.round((mine / total) * 100) : 0;
  return html`
    <div class="versus">
      <div class="versus__head">
        <b>${mine}</b><span>${label}</span><b>${theirs}</b>
      </div>
      <div class="versus__track"><i class="versus__mine" style="width:${share}%"></i></div>
    </div>
  `;
}

/** Jogos: serviço mantido e breaks. É o que o registo ao jogo dá. */
function gamesSection(stats) {
  const me = stats.me;
  const them = stats.opponent;

  return html`
    <div class="grid grid-auto">
      ${raw(
        kpi({
          label: 'Serviço mantido',
          value: pct(me.holdRate),
          foot: `${me.holds} de ${me.serviceGames} jogos`,
        }),
      )}
      ${raw(
        kpi({
          label: 'Breaks conseguidos',
          value: me.breaks,
          foot: me.breakRate === null ? '—' : `${me.breakRate}% dos jogos dele`,
        }),
      )}
      ${raw(
        kpi({
          label: 'Breaks sofridos',
          value: them.breaks,
          foot: `${me.serviceGames - me.holds} jogos de serviço perdidos`,
        }),
      )}
      ${raw(
        kpi({
          label: 'Jogos ganhos',
          value: pct(stats.gameRate),
          foot: `${me.gamesWon}–${them.gamesWon}`,
        }),
      )}
    </div>

    <div style="margin-top:var(--space-4)">
      ${raw(versus('Serviços mantidos', me.holds, them.holds))}
      ${raw(versus('Breaks', me.breaks, them.breaks))}
    </div>

    ${me.holdRate !== null && them.holdRate !== null
      ? raw(
          `<p class="field__hint">${
            me.holdRate >= them.holdRate
              ? `Seguras o teu serviço mais vezes do que ele (${me.holdRate}% contra ${them.holdRate}%).`
              : `Ele segura o serviço mais vezes do que tu (${them.holdRate}% contra ${me.holdRate}%): é aí que o encontro se decide.`
          }</p>`,
        )
      : ''}
  `;
}

/** Pontos: só com registo ponto a ponto. */
function pointsSection(stats) {
  const me = stats.me;
  const them = stats.opponent;
  const ratioLabel = (value) => (value === null ? '—' : value.toFixed(2));

  const serve = stats.hasServeDetail
    ? html`
        <div class="grid grid-auto">
          ${raw(
            kpi({
              label: '1.º serviço dentro',
              value: pct(me.firstServe.inRate),
              foot: `${me.firstServe.in} de ${me.firstServe.tracked}`,
            }),
          )}
          ${raw(
            kpi({
              label: 'Pontos no 1.º',
              value: pct(me.firstServe.wonRate),
              foot: `${me.firstServe.won} de ${me.firstServe.in}`,
            }),
          )}
          ${raw(
            kpi({
              label: 'Pontos no 2.º',
              value: pct(me.secondServe.wonRate),
              foot: `${me.secondServe.won} de ${me.secondServe.played}`,
            }),
          )}
        </div>
        ${me.firstServe.tracked < 30
          ? raw(
              `<p class="field__hint">Amostra pequena: ${me.firstServe.tracked} pontos de serviço registados.</p>`,
            )
          : ''}
      `
    : '';

  const endings = stats.hasTags
    ? html`
        <div class="grid grid-2" style="margin-top:var(--space-4)">
          ${raw(
            kpi({
              label: 'Winners por erro meu',
              value: ratioLabel(me.ratio),
              foot: `${me.winners} winners / ${me.unforced} erros`,
            }),
          )}
          ${raw(
            kpi({
              label: 'O mesmo, do lado dele',
              value: ratioLabel(them.ratio),
              foot: `${them.winners} winners / ${them.unforced} erros`,
            }),
          )}
        </div>
        <div style="margin-top:var(--space-4)">
          ${raw(versus('Winners', me.winners, them.winners))}
          ${raw(versus('Erros não forçados', me.unforced, them.unforced))}
          ${raw(versus('Aces', me.aces, them.aces))}
          ${raw(versus('Duplas faltas', me.doubles, them.doubles))}
        </div>
      `
    : '';

  return html`
    ${raw(
      meter({
        label: 'Pontos ganhos',
        note: `${me.points} de ${stats.totalPoints}`,
        value: stats.pointRate,
      }),
    )}
    ${raw(
      meter({
        label: 'Pontos ao meu serviço',
        note: `${me.servePoints.won} de ${me.servePoints.played}`,
        value: me.servePoints.rate,
      }),
    )}
    ${raw(
      meter({
        label: 'Pontos na resposta',
        note: `${stats.returnPoints.won} de ${stats.returnPoints.played}`,
        value: stats.returnPoints.rate,
      }),
    )}
    ${raw(serve)}
    ${raw(endings)}
  `;
}

/**
 * Cartão de análise.
 * @param {object[]} matches encontros já filtrados
 * @param {{title?: string}} [options]
 */
export function analysisCard(matches, options = {}) {
  const stats = playStats(matches);

  if (!stats.hasGames) {
    return card({
      title: options.title || 'Análise de jogos',
      iconName: 'chart',
      body: empty(
        'Ainda não há encontros registados jogo a jogo. Resultados introduzidos só pelo marcador final não dizem quem servia, por isso não permitem contar serviços mantidos nem breaks.',
        'chart',
      ),
    });
  }

  return card({
    title: options.title || 'Análise de jogos',
    iconName: 'chart',
    hint: `${stats.matchesWithGames} ${stats.matchesWithGames === 1 ? 'encontro' : 'encontros'} · ${stats.totalGames} jogos`,
    body: html`
      ${raw(gamesSection(stats))}
      ${stats.hasPoints
        ? raw(`<h3 style="margin-top:var(--space-5)">Pontos</h3>${pointsSection(stats)}`)
        : raw(
            `<p class="field__hint" style="margin-top:var(--space-4)">` +
              `O registo ponto a ponto é opcional e está desligado. Com ele ligado na Configuração, esta secção ` +
              `acrescenta pontos ganhos ao serviço e na resposta.</p>`,
          )}
    `,
  });
}

/** Resumo de uma linha, para o detalhe de um encontro. */
export function analysisSummaryLine(match) {
  const stats = playStats([match]);
  if (!stats.hasGames) return '';
  const parts = [
    `${stats.me.gamesWon}–${stats.opponent.gamesWon} em jogos`,
    stats.me.holdRate !== null ? `${stats.me.holds}/${stats.me.serviceGames} serviços mantidos` : '',
    `${stats.me.breaks} breaks, ${stats.opponent.breaks} sofridos`,
    stats.hasTags ? `${stats.me.winners} winners / ${stats.me.unforced} erros` : '',
  ].filter(Boolean);
  return `<p class="small muted">${esc(parts.join(' · '))}</p>`;
}
