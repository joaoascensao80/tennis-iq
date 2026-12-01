/**
 * Estado efemero da interface.
 *
 * Separa-se do estado de dominio porque nao deve ser persistido nem
 * sincronizado: filtros, separadores internos e paineis abertos sao
 * preferencias do momento, nao dados do jogador.
 */

export const ui = {
  /** Histórico: 'matches' | 'opponents' */
  historyTab: 'matches',
  /** Histórico: 'all' | nome de piso | 'wins' | 'losses' */
  historyFilter: 'all',
  historyQuery: '',
  historyCompetition: '',
  /** Desempenho: filtros globais */
  dashboardCompetition: '',
  dashboardSurface: '',
  dashboardPeriod: 'all',
  includeDemo: true,
  /** Histórico: encontro aberto em detalhe */
  openMatchId: null,
  /** Histórico: encontro em edição */
  editingId: null,
  /** Histórico: adversário em avaliação na lista de adversários */
  editingOpponentId: null,
  /** Encontro: nome a pré-preencher no formulário de novo encontro */
  prefillOpponent: '',
  /** Tática: ficha de adversário a avaliar quando não há encontro ('' = rascunho) */
  assessingOpponentId: '',
  /** Tática: mostrar regras não aplicáveis */
  showExcluded: false,
  /** Encontro: etiqueta pendente para o próximo ponto */
  pendingTag: null,
  /** Encontro: o próximo ponto é jogado com 1.º ou 2.º serviço */
  pendingServe: 1,
};

export function setUi(patch) {
  Object.assign(ui, patch);
  return ui;
}
