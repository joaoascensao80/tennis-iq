/**
 * Componentes de apresentacao partilhados.
 *
 * Cada funcao devolve uma string de HTML. Nao ha estado aqui: o que varia
 * entra por argumento. As interacoes sao declaradas com `data-action`, que o
 * despachante em app.js encaminha para a vista ativa.
 */

import { html, raw, esc, formatDate } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { RESULTS, ENDINGS } from '../domain/model.js';
import { compactScore } from '../domain/scoring.js';

/** Cartao com cabecalho opcional. */
export function card({ title, iconName, hint, body, variant = '', id = '' }) {
  return html`
    <section class="card ${variant}" ${raw(id ? `id="${esc(id)}"` : '')}>
      ${title
        ? raw(html`
            <header class="card__head">
              ${iconName ? raw(icon(iconName)) : ''}
              <h2 class="card__title">${title}</h2>
              ${hint ? raw(`<span class="card__hint">${esc(hint)}</span>`) : ''}
            </header>
          `)
        : ''}
      ${raw(body)}
    </section>
  `;
}

/** Titulo de seccao fora de cartao. */
export function sectionTitle(text, iconName) {
  return html`<h2 class="section-title">${iconName ? raw(icon(iconName)) : ''}${text}</h2>`;
}

/** Indicador numerico. */
export function kpi({ label, value, foot }) {
  return html`
    <div class="kpi">
      <span class="kpi__label">${label}</span>
      <b class="kpi__value">${value}</b>
      ${foot ? raw(`<span class="kpi__foot">${esc(foot)}</span>`) : ''}
    </div>
  `;
}

/** Barra de proporcao com rotulo. */
export function meter({ label, note, value, variant = '' }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0));
  return html`
    <div class="meter ${variant}">
      <div class="meter__head">
        <span>${label}${note ? raw(` <span class="muted small">· ${esc(note)}</span>`) : ''}</span>
        <b>${value === null ? '—' : `${width}%`}</b>
      </div>
      <div class="meter__track"><i class="meter__fill" style="width:${width}%"></i></div>
    </div>
  `;
}

/**
 * Controlo segmentado.
 * @param {{name:string, action:string, options:string[], value:string, extra?:object, variant?:string}} spec
 */
export function segmented({ name, action, options, value, extra = {}, variant = '' }) {
  const attrs = Object.entries(extra)
    .map(([k, v]) => `data-${k}="${esc(v)}"`)
    .join(' ');
  return html`
    <div class="segmented ${variant}" role="group" aria-label="${name}">
      ${raw(
        options
          .map(
            (option) => `<button type="button" class="segmented__btn" data-action="${esc(action)}" ` +
              `data-field="${esc(name)}" data-value="${esc(option)}" ${attrs} ` +
              `aria-pressed="${option === value}">${esc(option)}</button>`,
          )
          .join(''),
      )}
    </div>
  `;
}

/** Linha de avaliacao: rotulo com icone + controlo segmentado. */
export function ratingRow({ label, iconName, name, action, options, value, extra }) {
  // Escalas ou rotulos longos passam a ocupar a largura toda, em vez de
  // ficarem truncados ou partidos a meio da palavra.
  const stack = options.some((option) => option.length > 9) || label.length > 12;
  return html`
    <div class="rating-row ${stack ? 'rating-row--stack' : ''}">
      <span class="rating-row__label">${iconName ? raw(icon(iconName)) : ''}${label}</span>
      ${raw(segmented({ name, action, options, value, extra }))}
    </div>
  `;
}

/** Grupo de etiquetas selecionaveis (seleção múltipla). */
export function chipGroup({ action, options, selected = [], field = '' }) {
  // Seleção múltipla muda de linha em vez de desaparecer para fora do ecrã.
  return html`
    <div class="filterbar chip-wrap" role="group">
      ${raw(
        options
          .map(
            (option) =>
              `<button type="button" class="filterbar__btn" data-action="${esc(action)}" ` +
              `data-field="${esc(field)}" data-value="${esc(option)}" ` +
              `aria-pressed="${selected.includes(option)}">${esc(option)}</button>`,
          )
          .join(''),
      )}
    </div>
  `;
}

/** Barra de filtros exclusivos. */
export function filterBar({ action, options, value }) {
  return html`
    <div class="filterbar" role="group">
      ${raw(
        options
          .map(
            (option) =>
              `<button type="button" class="filterbar__btn" data-action="${esc(action)}" ` +
              `data-value="${esc(option.value)}" aria-pressed="${option.value === value}">` +
              `${option.icon ? icon(option.icon) : ''}${esc(option.label)}</button>`,
          )
          .join(''),
      )}
    </div>
  `;
}

/** Alternador de dois ou mais modos. */
export function switcher({ action, options, value }) {
  return html`
    <div class="switcher" role="group">
      ${raw(
        options
          .map(
            (option) =>
              `<button type="button" class="switcher__btn" data-action="${esc(action)}" ` +
              `data-value="${esc(option.value)}" aria-pressed="${option.value === value}">` +
              `${option.icon ? icon(option.icon) : ''}${esc(option.label)}</button>`,
          )
          .join(''),
      )}
    </div>
  `;
}

/** Campo de formulario generico. */
export function field({ label, control, hint, error }) {
  return html`
    <div class="field">
      ${label ? raw(`<span class="field__label">${esc(label)}</span>`) : ''}
      ${raw(control)}
      ${hint ? raw(`<span class="field__hint">${esc(hint)}</span>`) : ''}
      ${error ? raw(`<span class="field__error">${esc(error)}</span>`) : ''}
    </div>
  `;
}

export function select({ id, options, value, action, placeholder }) {
  return html`
    <select id="${id}" ${raw(action ? `data-action="${esc(action)}"` : '')}>
      ${placeholder ? raw(`<option value="">${esc(placeholder)}</option>`) : ''}
      ${raw(
        options
          .map((option) => {
            const v = typeof option === 'string' ? option : option.value;
            const l = typeof option === 'string' ? option : option.label;
            return `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`;
          })
          .join(''),
      )}
    </select>
  `;
}

/** Estado vazio com icone. */
export function empty(message, iconName = 'info') {
  return html`<div class="empty">${raw(icon(iconName))}<p>${message}</p></div>`;
}

/** Aviso ou nota contextual. */
export function advice(text, tone = '') {
  const variant = tone === 'warn' ? 'advice--warn' : tone === 'danger' ? 'advice--danger' : '';
  return html`<div class="advice ${variant}">${text}</div>`;
}

/** Linha de encontro para listas. */
export function matchRow(match, { action = 'history:open' } = {}) {
  const resultClass =
    match.result === RESULTS.WIN ? '' : match.result === RESULTS.LOSS ? 'list__row--loss' : 'list__row--draw';
  const pillClass =
    match.result === RESULTS.WIN ? 'pill--good' : match.result === RESULTS.LOSS ? 'pill--bad' : '';
  const label =
    match.result === RESULTS.WIN ? 'Vitória' : match.result === RESULTS.LOSS ? 'Derrota' : 'Inconclusivo';
  const ending = ENDINGS.find((e) => e.key === match.ending);
  const marks = [
    ending && ending.short ? `<span class="pill pill--warn">${esc(ending.short)}</span>` : '',
    match.demo ? '<span class="pill pill--warn">demo</span>' : '',
  ].join('');

  return html`
    <button type="button" class="list__row ${resultClass}" data-action="${action}" data-id="${match.id}">
      <span class="list__flag"></span>
      <span class="list__body">
        <span class="list__title">${match.opponent || 'Sem nome'}</span>
        <span class="list__sub">
          <span
            >${formatDate(match.date)} · ${match.surface}${match.venue === 'Coberto' ? ' · coberto' : ''}</span
          >
          ${raw(marks)}
        </span>
      </span>
      <span class="list__end">
        <span class="pill ${pillClass}">${label}</span>
        <span class="list__score">${compactScore(match)}</span>
        ${raw(icon('chevron', { className: 'list__chevron' }))}
      </span>
    </button>
  `;
}

/** Cartao do plano tatico. */
export function planCard(plan, { showEvidence = true } = {}) {
  if (!plan.length) {
    return card({
      title: 'Plano de jogo recomendado',
      iconName: 'target',
      body: empty('Avalia pelo menos uma característica do adversário para gerar o plano.', 'target'),
    });
  }

  const items = plan
    .map(
      (tactic, index) => html`
        <div class="plan__item">
          <span class="plan__rank">${index + 1}</span>
          <div>
            <div class="plan__title">${tactic.title}</div>
            <div class="plan__detail">${tactic.summary}</div>
            <ul class="plan__cues">
              ${raw(tactic.cues.map((cue) => `<li>${esc(cue)}</li>`).join(''))}
            </ul>
            <div class="plan__meta">
              <span class="pill">${tactic.phase}</span>
              ${tactic.memory?.n
                ? raw(
                    `<span class="pill ${tactic.memory.effective >= tactic.memory.ineffective ? 'pill--good' : 'pill--bad'}">` +
                      `${tactic.memory.effective} eficaz / ${tactic.memory.ineffective} ineficaz</span>`,
                  )
                : ''}
              ${tactic.evidence && tactic.evidence.kind !== 'none'
                ? raw(
                    `<span class="pill ${tactic.evidence.kind === 'trend' ? 'pill--neutral' : 'pill--warn'}">` +
                      `${esc(tactic.evidence.label)}</span>`,
                  )
                : ''}
              ${tactic.live === 'Eficaz' ? raw('<span class="pill pill--good">confirmada hoje</span>') : ''}
            </div>
            ${tactic.against?.length
              ? raw(
                  `<details class="plan__against"><summary>Quando não usar</summary><ul class="plan__cues">` +
                    tactic.against.map((item) => `<li>${esc(item)}</li>`).join('') +
                    `</ul></details>`,
                )
              : ''}
            ${showEvidence && tactic.trigger ? raw(`<p class="plan__why">${esc(tactic.trigger)}</p>`) : ''}
          </div>
        </div>
      `,
    )
    .join('');

  return html`
    <div class="plan">
      <div class="plan__head">${raw(icon('target'))} Plano de jogo recomendado</div>
      ${raw(items)}
    </div>
  `;
}

/** Item de lista de verificacao. */
export function checkItem({ id, text, checked, action }) {
  return html`
    <button type="button" class="checklist__item" role="checkbox" aria-checked="${Boolean(checked)}"
            data-action="${action}" data-id="${id}">
      <span class="checklist__box">${raw(icon('check'))}</span>
      <span class="checklist__text">${text}</span>
    </button>
  `;
}

/**
 * Grafico de linha da taxa de vitoria.
 *
 * Mostra a serie acumulada e, quando fornecida, a media movel por cima: a
 * primeira diz onde se chegou, a segunda diz como se esta agora.
 */
export function lineChart(series, { label = '', moving = null } = {}) {
  if (series.length < 2) return empty('Precisas de pelo menos dois encontros concluídos.', 'trend');

  const width = 600;
  const height = 170;
  const padX = 34;
  const padY = 18;
  const project = (values) =>
    values.map((point, index) => {
      const x = padX + (index / (values.length - 1)) * (width - padX - 12);
      const y = padY + (1 - point.value / 100) * (height - padY * 2);
      return [Math.round(x), Math.round(y)];
    });

  const points = project(series);
  const line = points.map((p) => p.join(',')).join(' ');
  const area = `${padX},${height - padY} ${line} ${points.at(-1)[0]},${height - padY}`;
  const movingPoints = moving && moving.length === series.length ? project(moving) : null;

  return html`
    <svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label || 'Evolução da taxa de vitória'}">
      <g stroke="var(--border)" stroke-width="1">
        <path d="M${padX} ${padY}H${width - 12}" />
        <path d="M${padX} ${height / 2}H${width - 12}" />
        <path d="M${padX} ${height - padY}H${width - 12}" />
      </g>
      <g fill="var(--text-muted)" font-size="10">
        <text x="0" y="${padY + 4}">100%</text>
        <text x="4" y="${height / 2 + 4}">50%</text>
        <text x="10" y="${height - padY + 4}">0%</text>
      </g>
      <polygon points="${area}" fill="var(--accent-soft)" opacity="0.55" />
      <polyline points="${line}" fill="none" stroke="var(--green-600)" stroke-width="3"
                stroke-linejoin="round" stroke-linecap="round" />
      ${movingPoints
        ? raw(
            `<polyline points="${movingPoints.map((p) => p.join(',')).join(' ')}" fill="none" ` +
              `stroke="var(--clay-500)" stroke-width="2.5" stroke-dasharray="6 4" ` +
              `stroke-linejoin="round" stroke-linecap="round" />`,
          )
        : ''}
      ${raw(points.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="3.2" fill="var(--green-600)" />`).join(''))}
    </svg>
    <div class="chart__legend">
      <span><i class="chart__swatch" style="background:var(--green-600)"></i> Acumulada</span>
      ${movingPoints
        ? raw('<span><i class="chart__swatch" style="background:var(--clay-500)"></i> Média móvel (5 encontros)</span>')
        : ''}
    </div>
    <p class="xsmall muted">Do encontro mais antigo para o mais recente.</p>
  `;
}

/** Lista de barras a partir de agrupamentos de estatisticas. */
export function groupMeters(groups, { emptyMessage = 'Sem dados suficientes.' } = {}) {
  if (!groups.length) return empty(emptyMessage, 'chart');
  return groups
    .map((group) =>
      meter({
        label: group.key,
        note: `${group.total} ${group.total === 1 ? 'encontro' : 'encontros'}`,
        value: group.rate,
        variant: group.rate !== null && group.rate < 40 ? 'meter--clay' : '',
      }),
    )
    .join('');
}
