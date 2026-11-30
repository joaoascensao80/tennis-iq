/**
 * Vista "Configuração": competicoes, perfil proprio, preferencias de registo
 * e estado da sincronizacao.
 *
 * O perfil proprio nao e decorativo: condiciona a exequibilidade das taticas
 * no motor. Uma competencia avaliada como baixa retira do plano as regras que
 * dependem dela.
 */

import { html, raw, esc, confirmDialog } from '../../core/dom.js';
import { icon } from '../../core/icons.js';
import { OWN_SKILLS, OWN_SCALE } from '../../domain/model.js';
import { demoMatches, demoOwnProfile } from '../../domain/demo.js';
import { isOnlineMode, syncStatus, logout, hasSession } from '../../core/sync.js';
import { card, ratingRow, field, select, advice } from '../components.js';
import { competitionList, openCompetitionDialog, openRenameDialog, toggleCompetition } from './competitions.js';

const APP_VERSION = '2.0.0';

function ownProfileCard(state) {
  return card({
    title: 'O meu perfil',
    iconName: 'racket',
    hint: 'condiciona o plano',
    body: html`
      <p class="small muted">
        As competências avaliadas como baixas retiram do plano as táticas que dependem delas.
        Por exemplo, sem slice médio o motor não recomenda o slice baixo e profundo.
      </p>
      ${raw(
        OWN_SKILLS.map((skill) =>
          ratingRow({
            label: skill.label,
            iconName: 'racket',
            name: skill.key,
            action: 'settings:own',
            options: OWN_SCALE,
            value: state.own[skill.key] || '',
          }),
        ).join(''),
      )}
    `,
  });
}

function preferencesCard(state) {
  const s = state.settings;
  return card({
    title: 'Preferências',
    iconName: 'gear',
    body: html`
      ${raw(
        field({
          label: 'Como quero ser identificado no marcador',
          control: `<input id="set-name" value="${esc(s.playerName || 'Tu')}" data-input="settings:playerName" maxlength="24">`,
        }),
      )}
      ${raw(
        field({
          label: 'Registo do marcador',
          control: select({
            id: 'set-scoring',
            options: [
              { value: 'points', label: 'Ponto a ponto (0, 15, 30, 40)' },
              { value: 'games', label: 'Jogo a jogo' },
            ],
            value: s.scoringMode,
            action: 'settings:scoring',
          }),
          hint: 'O registo ponto a ponto permite break points, tie-breaks e estatísticas de pontos.',
        }),
      )}
      ${raw(
        field({
          label: 'Etiquetas por ponto',
          control: select({
            id: 'set-detailed',
            options: [
              { value: 'off', label: 'Desligadas' },
              { value: 'on', label: 'Ligadas (winner, erro, ace…)' },
            ],
            value: s.detailedPoints ? 'on' : 'off',
            action: 'settings:detailed',
          }),
          hint: 'Com as etiquetas ligadas, cada ponto pode ser classificado antes de ser registado.',
        }),
      )}
      ${raw(
        field({
          label: 'Tema',
          control: select({
            id: 'set-theme',
            options: [
              { value: 'auto', label: 'Automático (segue o sistema)' },
              { value: 'light', label: 'Claro' },
              { value: 'dark', label: 'Escuro' },
            ],
            value: s.theme,
            action: 'settings:theme',
          }),
        }),
      )}
    `,
  });
}

function syncCard() {
  if (!isOnlineMode) {
    return card({
      title: 'Armazenamento',
      iconName: 'info',
      body: html`
        ${raw(advice('Modo local: os dados ficam apenas neste navegador. Exporta uma cópia JSON com regularidade.'))}
        <p class="small muted" style="margin-top:var(--space-3)">
          Para sincronizar entre dispositivos, preenche <code>config.js</code> com o URL e a chave pública do projeto
          Supabase. As instruções completas estão em DEPLOYMENT.md.
        </p>
      `,
    });
  }

  return card({
    title: 'Sincronização',
    iconName: 'refresh',
    body: html`
      ${raw(advice(syncStatus.text, syncStatus.ok ? '' : 'warn'))}
      ${hasSession()
        ? raw(
            `<button class="btn btn--ghost btn--block" style="margin-top:var(--space-3)" data-action="settings:logout">Terminar sessão</button>`,
          )
        : ''}
    `,
  });
}

export default {
  id: 'settings',
  tab: 'Configuração',
  icon: 'gear',
  title: 'Configuração',
  subtitle: 'Competições, perfil e preferências',

  header() {
    return { titleHtml: '<em>Configuração</em>', subtitle: 'Competições, perfil e preferências' };
  },

  render(state) {
    return html`
      ${raw(
        card({
          title: 'Competições',
          iconName: 'trophy',
          body: html`
            ${raw(competitionList(state))}
            <button class="btn btn--block" style="margin-top:var(--space-3)" data-action="settings:addComp">
              ${raw(icon('plus'))} Nova competição
            </button>
          `,
        }),
      )}
      ${raw(ownProfileCard(state))}
      ${raw(preferencesCard(state))}
      ${raw(syncCard())}
      ${raw(
        card({
          title: 'Dados de demonstração',
          iconName: 'flask',
          body: html`
            <p class="small muted">
              Carrega uma temporada fictícia com 24 encontros e seis adversários para experimentar os painéis e o
              motor tático. Substitui os dados atuais, por isso exporta uma cópia antes se já tiveres registos reais.
            </p>
            <div class="row" style="margin-top:var(--space-3)">
              <button class="btn btn--ghost grow" data-action="settings:demo">${raw(icon('flask'))} Carregar demonstração</button>
              <button class="btn btn--danger grow" data-action="settings:clear">${raw(icon('trash'))} Começar do zero</button>
            </div>
          `,
        }),
      )}
      ${raw(
        card({
          title: 'Sobre',
          iconName: 'info',
          body: html`
            <p class="small">Tennis IQ ${APP_VERSION} · registo pessoal de encontros e apoio à decisão tática.</p>
            <p class="small muted">
              As recomendações são heurísticas construídas a partir das tuas próprias observações e do teu histórico.
              Não substituem a avaliação de um treinador.
            </p>
          `,
        }),
      )}
    `;
  },

  actions: {
    'settings:own': (el, event, api) => {
      const { field: key, value } = el.dataset;
      api.update((draft) => {
        draft.own[key] = draft.own[key] === value ? '' : value;
      });
    },
    'settings:playerName': (el, event, api) => {
      api.update((draft) => {
        draft.settings.playerName = el.value.trim() || 'Tu';
      }, { silent: true });
    },
    'settings:scoring': (el, event, api) => {
      api.update((draft) => {
        draft.settings.scoringMode = el.value;
      });
    },
    'settings:detailed': (el, event, api) => {
      api.update((draft) => {
        draft.settings.detailedPoints = el.value === 'on';
      });
    },
    'settings:theme': (el, event, api) => {
      api.update((draft) => {
        draft.settings.theme = el.value;
      });
      document.documentElement.dataset.theme = el.value;
    },
    'settings:demo': async (el, event, api) => {
      const ok = await confirmDialog(
        'Substituir os dados atuais pela temporada de demonstração (24 encontros)?',
        { confirmLabel: 'Carregar', danger: true },
      );
      if (!ok) return;
      api.update((draft) => {
        draft.matches = demoMatches();
        draft.active = null;
        draft.own = demoOwnProfile();
        draft.draftProfile = { balls: [], notes: '', observed: '' };
      });
      api.toast('Temporada de demonstração carregada.');
      api.go('dashboard');
    },
    'settings:clear': async (el, event, api) => {
      const ok = await confirmDialog(
        'Eliminar todos os encontros e começar um histórico vazio? A ação não pode ser anulada.',
        { confirmLabel: 'Eliminar tudo', danger: true },
      );
      if (!ok) return;
      api.update((draft) => {
        draft.matches = [];
        draft.active = null;
      });
      api.toast('Histórico vazio.');
    },
    'settings:addComp': (el, event, api) => openCompetitionDialog(api),
    'settings:renameComp': (el, event, api) => openRenameDialog(api, Number(el.dataset.index)),
    'settings:toggleComp': (el, event, api) => toggleCompetition(api, Number(el.dataset.index)),
    'settings:logout': async (el, event, api) => {
      const ok = await confirmDialog('Terminar sessão? Confirma que a indicação diz "Guardado online".');
      if (!ok) return;
      const done = await logout();
      if (done) location.reload();
      else api.toast('Há alterações por sincronizar. Exporta uma cópia JSON antes de sair.', 'bad');
    },
  },
};
