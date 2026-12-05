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
import { OWN_SKILLS, OWN_SCALE, ensureOpponent } from '../../domain/model.js';
import { demoMatches, demoOwnProfile } from '../../domain/demo.js';
import { isOnlineMode, syncStatus, logout, hasSession, configure, forget, isLocallyConfigured } from '../../core/sync.js';
import { card, ratingRow, field, select, advice } from '../components.js';
import { competitionList, openCompetitionDialog, openRenameDialog, toggleCompetition } from './competitions.js';

const APP_VERSION = '2.10.0';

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
              { value: 'games', label: 'Jogo a jogo' },
              { value: 'points', label: 'Ponto a ponto (0, 15, 30, 40)' },
            ],
            value: s.scoringMode,
            action: 'settings:scoring',
          }),
          hint: 'Jogo a jogo basta para contar serviços mantidos, breaks e tie-breaks. O registo ponto a ponto acrescenta o marcador do jogo em curso e estatísticas de pontos, à custa de um toque por ponto.',
        }),
      )}
      ${raw(
        field({
          label: 'Registo do serviço',
          control: select({
            id: 'set-serve',
            options: [
              { value: 'on', label: 'Ligado (1.º / 2.º serviço)' },
              { value: 'off', label: 'Desligado' },
            ],
            value: s.trackServe ? 'on' : 'off',
            action: 'settings:trackServe',
          }),
          hint: 'Um toque apenas quando o primeiro serviço falha. Desbloqueia a percentagem de primeiro serviço e os pontos ganhos em cada um.',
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
      title: 'Sincronizar entre dispositivos',
      iconName: 'refresh',
      body: html`
        ${raw(
          advice(
            'Modo local: os encontros ficam só neste navegador. O telemóvel e o computador são arquivos separados.',
          ),
        )}
        <p class="small muted" style="margin:var(--space-3) 0">
          Para os ter nos dois lados, cria um projeto gratuito em supabase.com e cola aqui o URL e a chave pública.
          O passo a passo está em DEPLOYMENT.md, secção 4. Nada disto vai para o código: fica guardado neste
          dispositivo, e repete-se uma vez em cada um.
        </p>
        <form data-action="settings:connect" class="stack-sm">
          ${raw(
            field({
              label: 'URL do projeto',
              control: '<input id="sync-url" type="url" placeholder="https://xxxxxxxx.supabase.co" required>',
            }),
          )}
          ${raw(
            field({
              label: 'Chave pública (publishable ou anon)',
              control: '<input id="sync-key" type="text" placeholder="sb_publishable_… ou eyJ…" required>',
              hint: 'Nunca a service_role nem uma chave secreta. Esta é pública por desenho e está protegida pelas políticas RLS.',
            }),
          )}
          <p class="field__error" id="sync-error" role="alert"></p>
          <button class="btn btn--block" type="submit">${raw(icon('refresh'))} Ligar sincronização</button>
        </form>
      `,
    });
  }

  return card({
    title: 'Sincronização',
    iconName: 'refresh',
    body: html`
      ${raw(advice(syncStatus.text, syncStatus.ok ? '' : 'warn'))}
      <p class="small muted" style="margin-top:var(--space-3)">
        Espera pela indicação <b>Guardado online</b> antes de fechar ou mudar de dispositivo. Não uses os dois
        dispositivos ao mesmo tempo no mesmo encontro.
      </p>
      <div class="row" style="margin-top:var(--space-3)">
        ${hasSession()
          ? raw('<button class="btn btn--ghost grow" data-action="settings:logout">Terminar sessão</button>')
          : ''}
        ${isLocallyConfigured()
          ? raw('<button class="btn btn--danger grow" data-action="settings:disconnect">Desligar neste dispositivo</button>')
          : ''}
      </div>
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
    const demoCount = state.matches.filter((m) => m.demo).length;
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
              Uma temporada fictícia com 24 encontros e seis adversários, para experimentar os painéis e o motor
              tático. Os encontros de demonstração ficam marcados como tal em toda a aplicação e podem ser removidos
              sozinhos, sem tocar nos reais.
            </p>
            ${demoCount
              ? raw(
                  `<p class="pill pill--warn" style="margin-bottom:var(--space-3)">${demoCount} encontro(s) de demonstração no histórico</p>`,
                )
              : ''}
            <div class="row" style="margin-top:var(--space-3)">
              <button class="btn btn--ghost grow" data-action="settings:demo">${raw(icon('flask'))} Carregar demonstração</button>
              ${demoCount
                ? raw(
                    `<button class="btn btn--danger grow" data-action="settings:removeDemo">${icon('trash')} Remover só a demonstração</button>`,
                  )
                : ''}
            </div>
            <button class="btn btn--danger btn--block" style="margin-top:var(--space-2)" data-action="settings:clear">
              ${raw(icon('trash'))} Apagar todos os encontros
            </button>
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
    'settings:trackServe': (el, event, api) => {
      api.update((draft) => {
        draft.settings.trackServe = el.value === 'on';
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
      const real = api.state.matches.filter((m) => !m.demo).length;
      const ok = await confirmDialog(
        real
          ? `Acrescentar 24 encontros de demonstração? Os teus ${real} encontros reais ficam intactos e os fictícios ficam marcados.`
          : 'Carregar a temporada de demonstração (24 encontros fictícios)?',
        { confirmLabel: 'Carregar' },
      );
      if (!ok) return;
      api.update((draft) => {
        // Os dados reais nunca sao tocados: so se substituem os ficticios.
        draft.matches = [...draft.matches.filter((m) => !m.demo), ...demoMatches()].sort((a, b) =>
          `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`),
        );
        for (const match of draft.matches) {
          const opponent = ensureOpponent(draft, match.opponent);
          if (opponent) match.opponentId = opponent.id;
        }
        if (!Object.values(draft.own).some(Boolean)) draft.own = demoOwnProfile();
      });
      api.toast('Temporada de demonstração carregada.');
      api.go('dashboard');
    },
    'settings:removeDemo': async (el, event, api) => {
      const count = api.state.matches.filter((m) => m.demo).length;
      const ok = await confirmDialog(`Remover os ${count} encontros de demonstração? Os reais ficam intactos.`, {
        confirmLabel: 'Remover',
        danger: true,
      });
      if (!ok) return;
      api.update((draft) => {
        draft.matches = draft.matches.filter((m) => !m.demo);
      });
      api.toast('Dados de demonstração removidos.');
    },
    'settings:clear': async (el, event, api) => {
      const ok = await confirmDialog(
        'Eliminar todos os encontros, reais e fictícios, e começar um histórico vazio? A ação não pode ser anulada.',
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
    'settings:connect': async (form, event, api) => {
      const url = form.querySelector('#sync-url').value;
      const key = form.querySelector('#sync-key').value;
      const result = configure(url, key);
      if (!result.ok) {
        form.querySelector('#sync-error').textContent = result.error;
        return;
      }
      await api.flush();
      api.toast('Ligação guardada. A aplicação vai recarregar para pedir a tua conta.');
      setTimeout(() => location.reload(), 900);
    },

    'settings:disconnect': async (el, event, api) => {
      const ok = await confirmDialog(
        'Desligar a sincronização neste dispositivo? Os encontros que já estão na tua conta mantêm-se lá, e este dispositivo volta ao modo local.',
        { confirmLabel: 'Desligar', danger: true },
      );
      if (!ok) return;
      forget();
      location.reload();
    },

    'settings:logout': async (el, event, api) => {
      const ok = await confirmDialog('Terminar sessão? Confirma que a indicação diz "Guardado online".');
      if (!ok) return;
      const done = await logout();
      if (done) location.reload();
      else api.toast('Há alterações por sincronizar. Exporta uma cópia JSON antes de sair.', 'bad');
    },
  },
};
