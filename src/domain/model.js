/**
 * Modelo de dominio: vocabulario fechado, estado inicial e normalizacao.
 *
 * Todas as escalas sao ordinais de 3 niveis para que o motor tatico possa
 * compara-las numericamente sem ambiguidade. O indice 0 e sempre o nivel
 * mais fraco e o indice 2 o mais forte.
 */

export const SCHEMA_VERSION = 2;

export const SURFACES = ['Terra batida', 'Rápido', 'Relva', 'Sintético', 'Outro'];
export const VENUES = ['Outdoor', 'Coberto'];
export const HANDS = ['Destro', 'Canhoto'];
export const RESULTS = { WIN: 'V', LOSS: 'D', UNKNOWN: 'I' };

/** Formatos suportados pelo motor de marcador. */
export const FORMATS = {
  bo3: {
    id: 'bo3',
    label: 'Melhor de 3 sets',
    setsToWin: 2,
    gamesPerSet: 6,
    tiebreakAt: 6,
    tiebreakTo: 7,
    finalSet: 'tiebreak',
  },
  bo5: {
    id: 'bo5',
    label: 'Melhor de 5 sets',
    setsToWin: 3,
    gamesPerSet: 6,
    tiebreakAt: 6,
    tiebreakTo: 7,
    finalSet: 'tiebreak',
  },
  set1: {
    id: 'set1',
    label: '1 set',
    setsToWin: 1,
    gamesPerSet: 6,
    tiebreakAt: 6,
    tiebreakTo: 7,
    finalSet: 'tiebreak',
  },
  pro9: {
    id: 'pro9',
    label: 'Pro set (até 9 jogos)',
    setsToWin: 1,
    // Ganha quem chegar a 9 jogos com dois de diferença. A 8-8 decide-se por
    // tie-break até 10 pontos e o set termina 9-8: nunca passa dos 9 jogos.
    gamesPerSet: 9,
    tiebreakAt: 8,
    tiebreakTo: 10,
    finalSet: 'tiebreak',
  },
  training: {
    id: 'training',
    label: 'Treino / tempo livre',
    setsToWin: 0,
    gamesPerSet: 6,
    tiebreakAt: 6,
    tiebreakTo: 7,
    finalSet: 'none',
  },
};

export const DEFAULT_FORMAT = 'bo3';

/**
 * Como se decide o último set de um encontro a mais de um set.
 *
 * `set`   — set normal, com tie-break a 6-6 como em qualquer outro.
 * `super` — em vez de um set joga-se um super tie-break a 10 pontos, que
 *           fica registado como 1-0 em jogos.
 */
export const DECIDERS = [
  { key: 'set', label: 'Set normal (tie-break a 6-6)' },
  { key: 'super', label: 'Super tie-break a 10 pontos' },
];
export const DECIDER_KEYS = DECIDERS.map((d) => d.key);

/** O último set admite escolha? Só em encontros a mais de um set. */
export function hasDecider(format) {
  return (FORMATS[format]?.setsToWin || 0) >= 2;
}

/**
 * Caracteristicas observaveis do adversario.
 * `key`   - chave guardada
 * `scale` - rotulos ordinais (fraco -> forte)
 * `icon`  - icone do conjunto em src/core/icons.js
 */
export const OPPONENT_TRAITS = [
  { key: 'fh', label: 'Direita', icon: 'racket', scale: ['Fraca', 'Média', 'Forte'] },
  { key: 'bh', label: 'Esquerda', icon: 'racket', scale: ['Fraca', 'Média', 'Forte'] },
  { key: 'serve', label: 'Serviço', icon: 'serve', scale: ['Fraco', 'Médio', 'Forte'] },
  { key: 'ret', label: 'Resposta', icon: 'refresh', scale: ['Fraca', 'Média', 'Forte'] },
  { key: 'moveLat', label: 'Deslocação lateral', icon: 'run', scale: ['Limitada', 'Normal', 'Boa'] },
  { key: 'moveFwd', label: 'Entrada no campo', icon: 'run', scale: ['Limitada', 'Normal', 'Boa'] },
  { key: 'net', label: 'Rede', icon: 'net', scale: ['Pouca', 'Regular', 'Forte'] },
  { key: 'cons', label: 'Consistência', icon: 'refresh', scale: ['Baixa', 'Média', 'Alta'] },
  {
    key: 'style',
    label: 'Estilo',
    icon: 'strategy',
    scale: ['Defensivo', 'Equilibrado', 'Agressivo'],
    ordinal: false,
  },
];

/** Traços usados para medir a completude da avaliação (exclui estilo). */
export const CORE_TRAITS = OPPONENT_TRAITS.filter((t) => t.ordinal !== false).map((t) => t.key);

/**
 * Mobilidade global: o pior dos dois eixos conhecidos.
 * Usada pelas regras que não distinguem a direção do deslocamento.
 */
export function overallMove(profile) {
  const scale = ['Limitada', 'Normal', 'Boa'];
  const values = [profile?.moveLat, profile?.moveFwd].map((v) => scale.indexOf(v)).filter((i) => i >= 0);
  return values.length ? scale[Math.min(...values)] : '';
}

/**
 * Como terminou o encontro. Determina o resultado quando o formato não foi
 * cumprido, garantindo coerência entre marcador e resultado registado.
 */
export const ENDINGS = [
  { key: 'normal', label: 'Chegou ao fim', short: '' },
  { key: 'retired-opponent', label: 'Desistência do adversário', short: 'des. adv.' },
  { key: 'retired-me', label: 'Desistência minha', short: 'desisti' },
  { key: 'walkover-opponent', label: 'Falta de comparência dele (W.O.)', short: 'W.O.' },
  { key: 'walkover-me', label: 'Falta de comparência minha (W.O.)', short: 'W.O.' },
  { key: 'interrupted', label: 'Interrompido', short: 'interrompido' },
];
export const ENDING_KEYS = ENDINGS.map((e) => e.key);

/**
 * Resultado coerente com o marcador e o motivo de fim.
 *
 * Um encontro cujo formato foi cumprido tem o resultado determinado pelo
 * marcador — não é possível declarar outro. Um encontro que não chegou ao fim
 * só tem vencedor se alguém desistiu ou faltou; caso contrário é inconclusivo.
 *
 * @param {string} ending  chave de ENDINGS
 * @param {{complete: boolean, winner: 0|1|null}} live  leitura do marcador
 */
export function resultFor(ending, live) {
  if (live?.complete) return live.winner === 0 ? RESULTS.WIN : RESULTS.LOSS;
  switch (ending) {
    case 'retired-opponent':
    case 'walkover-opponent':
      return RESULTS.WIN;
    case 'retired-me':
    case 'walkover-me':
      return RESULTS.LOSS;
    default:
      return RESULTS.UNKNOWN;
  }
}

/** Bolas que incomodam o adversário — multiplas em simultaneo. */
export const UNCOMFORTABLE_BALLS = ['Alta', 'Baixa', 'Rápida', 'Lenta', 'Profunda', 'Curta', 'Com ângulo'];

/** Competencias proprias: condicionam a exequibilidade das taticas. */
export const OWN_SKILLS = [
  { key: 'fh', label: 'Direita' },
  { key: 'bh', label: 'Esquerda' },
  { key: 'serve', label: 'Serviço' },
  { key: 'ret', label: 'Resposta' },
  { key: 'topspin', label: 'Topspin' },
  { key: 'slice', label: 'Slice' },
  { key: 'volley', label: 'Vólei' },
  { key: 'drop', label: 'Amortie' },
  { key: 'move', label: 'Mobilidade' },
  { key: 'cons', label: 'Consistência' },
  { key: 'stamina', label: 'Resistência' },
];
export const OWN_SCALE = ['Baixa', 'Média', 'Alta'];

/** Causas possiveis numa revisao tatica durante o encontro. */
export const DIFFICULTY_CAUSES = [
  'Por identificar',
  'Erros próprios',
  'Movimentação',
  'Ataques do adversário',
  'Serviço ou resposta',
  'Trocas longas',
  'O adversário mudou',
  'Condições (vento, luz, piso)',
];

export const EFFICACY = ['Eficaz', 'Inconclusivo', 'Ineficaz'];

/** Etiquetas opcionais por ponto, no registo detalhado. */
export const POINT_TAGS = [
  { key: 'winner', label: 'Winner' },
  { key: 'forced', label: 'Erro forçado' },
  { key: 'unforced', label: 'Erro não forçado' },
  { key: 'ace', label: 'Ace' },
  { key: 'double', label: 'Dupla falta' },
];

export const DEFAULT_COMPETITIONS = [
  'X Edição All Around',
  'Masters X Edição All Around',
  'Torneio ENS288',
  'Amigável',
];

/** Converte um rotulo ordinal no respetivo indice 0..2, ou `null`. */
export function level(trait, value) {
  const def = OPPONENT_TRAITS.find((t) => t.key === trait);
  if (!def || !value) return null;
  const index = def.scale.indexOf(value);
  return index === -1 ? null : index;
}

/** Indice 0..2 de uma competencia propria, ou `null` se por avaliar. */
export function ownLevel(profile, key) {
  const index = OWN_SCALE.indexOf(profile?.[key]);
  return index === -1 ? null : index;
}

/** Estado inicial de uma instalacao nova. */
export function emptyState() {
  return {
    schema: SCHEMA_VERSION,
    matches: [],
    active: null,
    draftProfile: {},
    /** Registo permanente de adversários: { id, name, createdAt }. */
    opponents: [],
    own: {},
    competitions: DEFAULT_COMPETITIONS.map((name) => ({ name, archived: false })),
    settings: {
      theme: 'auto',
      scoringMode: 'games',
      detailedPoints: false,
      trackServe: false,
      playerName: 'Tu',
    },
  };
}

/** Perfil de adversario vazio. */
export function emptyOpponentProfile() {
  return { balls: [], hand: '', notes: '', observed: '', inheritedFrom: '', confirmedAt: '' };
}

/** Gera um identificador curto e estavel. */
export function newId(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Devolve o adversario com este nome, criando-o se ainda nao existir.
 * O identificador e permanente: renomear um adversario nao parte o historico.
 */
export function ensureOpponent(state, name) {
  const clean = String(name || '').normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!clean) return null;
  state.opponents ||= [];
  let entry = state.opponents.find((o) => nameKey(o.name) === nameKey(clean));
  if (!entry) {
    entry = {
      id: newId('o'),
      name: clean,
      createdAt: new Date().toISOString(),
      profile: emptyOpponentProfile(),
    };
    state.opponents.push(entry);
  }
  entry.profile ||= emptyOpponentProfile();
  return entry;
}

/** Nome atual de um adversario a partir do identificador. */
export function opponentName(state, id, fallback = '') {
  return state.opponents?.find((o) => o.id === id)?.name || fallback;
}

/**
 * Normaliza um estado carregado: preenche campos em falta, migra versoes
 * antigas e garante invariantes que o resto do codigo assume.
 */
export function normalizeState(input) {
  const base = emptyState();
  const state = { ...base, ...(input || {}) };

  state.settings = { ...base.settings, ...(input?.settings || {}) };
  state.own = { ...(input?.own || {}) };
  state.draftProfile = { ...emptyOpponentProfile(), ...(input?.draftProfile || input?.profile || {}) };
  state.matches = Array.isArray(input?.matches) ? input.matches.map(normalizeMatch) : [];
  state.active = input?.active ? normalizeMatch(input.active) : null;

  state.competitions = Array.isArray(input?.competitions) && input.competitions.length
    ? input.competitions.map((c) =>
        typeof c === 'string' ? { name: c, archived: false } : { name: c.name, archived: Boolean(c.archived) },
      )
    : base.competitions;

  // Qualquer competicao referida por um encontro tem de existir na lista.
  for (const match of [...state.matches, ...(state.active ? [state.active] : [])]) {
    if (match.competition && !state.competitions.some((c) => c.name === match.competition)) {
      state.competitions.push({ name: match.competition, archived: false });
    }
  }

  // Registo permanente de adversarios. Encontros antigos sao associados pelo
  // nome; a partir daqui passam a referir um identificador que nao muda.
  state.opponents = Array.isArray(input?.opponents)
    ? input.opponents
        .filter((o) => o && o.name)
        .map((o) => ({
          id: o.id || newId('o'),
          name: String(o.name),
          createdAt: o.createdAt || '',
          // Perfil guardado no adversário: serve de ponto de partida para um
          // encontro novo mesmo que nunca se tenha jogado com ele.
          profile: { ...emptyOpponentProfile(), ...(o.profile || {}) },
        }))
    : [];
  for (const match of [...state.matches, ...(state.active ? [state.active] : [])]) {
    const entry = ensureOpponent(state, match.opponent);
    if (entry) {
      match.opponentId = entry.id;
      match.opponent = entry.name;
    }
  }

  // Migracao da escala propria v1 (titulos por extenso -> chaves curtas).
  const legacyOwn = {
    Direita: 'fh',
    Esquerda: 'bh',
    'Serviço': 'serve',
    Resposta: 'ret',
    Topspin: 'topspin',
    Slice: 'slice',
    'Vólei': 'volley',
    Amortie: 'drop',
    Mobilidade: 'move',
    'Consistência': 'cons',
  };
  for (const [legacy, key] of Object.entries(legacyOwn)) {
    if (state.own[legacy] && !state.own[key]) state.own[key] = state.own[legacy];
    delete state.own[legacy];
  }

  state.schema = SCHEMA_VERSION;
  return state;
}

/** Normaliza um encontro, incluindo os formatos de v1. */
export function normalizeMatch(input) {
  const match = { ...input };

  match.id = match.id || `m${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  match.opponent = match.opponent || match.opp || '';
  delete match.opp;
  match.competition = match.competition || '';
  match.date = match.date || new Date().toISOString().slice(0, 10);
  match.time = match.time || '00:00';
  match.surface = SURFACES.includes(match.surface) ? match.surface : SURFACES[0];
  match.venue = VENUES.includes(match.venue) ? match.venue : VENUES[0];

  // v1 guardava o formato como numero de sets a ganhar.
  if (typeof match.format === 'number') {
    match.format = match.format === 2 ? 'bo3' : match.format === 1 ? 'set1' : 'training';
  }
  // O pro set passou a ser até 9 jogos; o identificador antigo é convertido.
  if (match.format === 'pro8') match.format = 'pro9';
  // O super tie-break deixou de ser um formato à parte e passou a ser uma
  // opção de set decisivo, aplicável tanto a melhor de 3 como a melhor de 5.
  if (match.format === 'bo3super') {
    match.format = 'bo3';
    match.decider = 'super';
  }
  if (!FORMATS[match.format]) match.format = DEFAULT_FORMAT;
  match.decider = DECIDER_KEYS.includes(match.decider) ? match.decider : 'set';

  match.profile = { ...emptyOpponentProfile(), ...(match.profile || {}) };
  if (match.profile.ball && !match.profile.balls?.length) {
    match.profile.balls = [match.profile.ball];
  }
  delete match.profile.ball;
  if (!Array.isArray(match.profile.balls)) match.profile.balls = [];
  // A mobilidade passou a distinguir deslocação lateral de entrada no campo.
  if (match.profile.move) {
    match.profile.moveLat ||= match.profile.move;
    match.profile.moveFwd ||= match.profile.move;
  }
  delete match.profile.move;
  if (!HANDS.includes(match.profile.hand)) match.profile.hand = '';

  match.score = normalizeScore(match);

  // A eficacia passou a guardar o momento em que foi declarada, para que o
  // motor possa medir o saldo de jogos desde a adocao da tatica.
  match.feedback = Object.fromEntries(
    Object.entries(match.feedback || {})
      .filter(([, entry]) => entry)
      .map(([id, entry]) => [
        id,
        typeof entry === 'string'
          ? { value: entry, atGame: 0 }
          : { value: entry.value || '', atGame: Number(entry.atGame) || 0 },
      ])
      .filter(([, entry]) => entry.value),
  );
  match.revisions = Array.isArray(match.revisions) ? match.revisions : [];
  match.checks = match.checks || {};
  match.notes = match.notes || '';
  match.used = match.used || '';
  match.plan = Array.isArray(match.plan) ? match.plan : [];
  match.ending = ENDING_KEYS.includes(match.ending) ? match.ending : 'normal';
  // Marca os encontros fictícios, para nunca se misturarem com os reais.
  match.demo = match.demo === true;
  if (!Object.values(RESULTS).includes(match.result)) {
    match.result = match.result === undefined ? undefined : RESULTS.UNKNOWN;
  }

  delete match.events;
  delete match.sets;
  delete match.games;
  return match;
}

/**
 * Reconstroi o objeto `score` na forma canonica `{ seed, log, firstServer }`.
 * Aceita tambem o formato v1 (`sets` + `games`), convertendo os sets fechados
 * em `seed` e os jogos do set em curso em eventos de jogo.
 */
function normalizeScore(match) {
  const pair = (value, fallback = 0) => [Number(value?.[0]) || fallback, Number(value?.[1]) || fallback];

  if (match.score && (Array.isArray(match.score.log) || Array.isArray(match.score.seed))) {
    return {
      seed: (match.score.seed || []).map((s) => ({
        games: pair(s.games),
        tiebreak: s.tiebreak ? pair(s.tiebreak) : null,
      })),
      log: (match.score.log || []).filter((e) => e && typeof e.k === 'string'),
      firstServer: match.score.firstServer === 1 ? 1 : 0,
    };
  }

  const seed = [];
  const log = [];

  // v2 intermedio: score.sets como lista de sets fechados.
  if (Array.isArray(match.score?.sets)) {
    for (const s of match.score.sets) {
      seed.push({ games: pair(s.games), tiebreak: s.tiebreak ? pair(s.tiebreak) : null });
    }
  }

  // v1: sets como pares de numeros, games como set em curso.
  if (Array.isArray(match.sets)) {
    for (const s of match.sets) seed.push({ games: pair(s), tiebreak: null });
  }
  if (Array.isArray(match.games)) {
    const [a, b] = pair(match.games);
    for (let i = 0; i < a; i += 1) log.push({ k: 'g', s: 0 });
    for (let i = 0; i < b; i += 1) log.push({ k: 'g', s: 1 });
  }

  return { seed, log, firstServer: 0 };
}

/** Cria um encontro novo a partir do contexto do formulario. */
export function createMatch(context, { profile = emptyOpponentProfile(), firstServer = 0, opponentId = '' } = {}) {
  return normalizeMatch({
    id: newId('m'),
    opponentId,
    opponent: context.opponent,
    competition: context.competition,
    date: context.date,
    time: context.time,
    surface: context.surface,
    venue: context.venue,
    format: context.format,
    decider: context.decider,
    profile: { ...emptyOpponentProfile(), ...profile },
    score: { seed: [], log: [], firstServer: firstServer === 1 ? 1 : 0 },
    feedback: {},
    revisions: [],
    checks: {},
    plan: [],
    notes: '',
    used: '',
  });
}

/**
 * Valida uma cópia JSON antes de a aceitar.
 *
 * A validação é deliberadamente detalhada: restaurar substitui tudo, e um
 * ficheiro mal formado só deve ser descoberto antes, nunca depois. Devolve os
 * problemas encontrados e um resumo do que seria importado.
 *
 * @returns {{ ok: boolean, errors: string[], warnings: string[], summary: object|null }}
 */
export function validateBackup(data) {
  const errors = [];
  const warnings = [];

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, errors: ['O ficheiro não contém um objeto de dados.'], warnings, summary: null };
  }
  if (!Array.isArray(data.matches)) {
    return { ok: false, errors: ['O ficheiro não tem uma lista de encontros.'], warnings, summary: null };
  }
  if (data.schema !== undefined && Number(data.schema) > SCHEMA_VERSION) {
    warnings.push(
      `A cópia foi criada por uma versão mais recente (esquema ${data.schema}). Alguns campos podem ser ignorados.`,
    );
  }

  const seenIds = new Set();
  let demo = 0;
  let undated = 0;

  data.matches.forEach((match, index) => {
    const where = `Encontro ${index + 1}`;
    if (!match || typeof match !== 'object') {
      errors.push(`${where}: não é um registo válido.`);
      return;
    }
    const name = match.opponent ?? match.opp;
    if (typeof name !== 'string' || !name.trim()) errors.push(`${where}: sem nome de adversário.`);
    if (match.id !== undefined) {
      const id = String(match.id);
      if (seenIds.has(id)) errors.push(`${where}: identificador repetido (${id}).`);
      seenIds.add(id);
    }
    if (match.date && !/^\d{4}-\d{2}-\d{2}$/.test(match.date)) {
      errors.push(`${where}: data em formato inesperado (${match.date}).`);
    }
    if (!match.date) undated += 1;
    if (match.result !== undefined && !Object.values(RESULTS).includes(match.result)) {
      errors.push(`${where}: resultado desconhecido (${match.result}).`);
    }
    const score = match.score;
    if (score && typeof score === 'object' && score.log !== undefined && !Array.isArray(score.log)) {
      errors.push(`${where}: registo de pontos corrompido.`);
    }
    if (match.demo === true) demo += 1;
  });

  if (data.competitions !== undefined && !Array.isArray(data.competitions)) {
    errors.push('A lista de competições está corrompida.');
  }
  if (data.opponents !== undefined && !Array.isArray(data.opponents)) {
    errors.push('A lista de adversários está corrompida.');
  }
  if (undated) warnings.push(`${undated} encontro(s) sem data; ficarão com a data de hoje.`);
  if (demo) warnings.push(`${demo} encontro(s) marcados como demonstração.`);

  return {
    ok: errors.length === 0,
    errors: errors.slice(0, 8),
    warnings,
    summary: {
      matches: data.matches.length,
      demo,
      competitions: Array.isArray(data.competitions) ? data.competitions.length : 0,
      exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
    },
  };
}

/** Chave de comparacao de nomes (acentos e maiusculas ignorados). */
export function nameKey(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Junta o estado deste dispositivo com o que está na conta.
 *
 * Substitui a pergunta «que dados ficam?»: nada se descarta. Os encontros são
 * unidos pelo identificador, pelo que um encontro gravado sem rede num
 * dispositivo sobrevive a uma sessão iniciada noutro. Quando o mesmo
 * encontro existe dos dois lados, fica o da conta — é o que já foi
 * sincronizado e visto pelos outros dispositivos.
 *
 * Preferências e perfil próprio seguem a conta quando lá existem, porque
 * são do jogador e não do aparelho.
 */
export function mergeStates(local, remote) {
  const a = normalizeState(local);
  const b = normalizeState(remote);

  const byId = new Map();
  for (const match of a.matches) byId.set(match.id, match);
  for (const match of b.matches) byId.set(match.id, match);
  const matches = [...byId.values()].sort((x, y) =>
    `${y.date}${y.time}`.localeCompare(`${x.date}${x.time}`),
  );

  const opponents = [...b.opponents];
  for (const entry of a.opponents) {
    if (!opponents.some((o) => o.id === entry.id || nameKey(o.name) === nameKey(entry.name))) {
      opponents.push(entry);
    }
  }

  const competitions = [...b.competitions];
  for (const entry of a.competitions) {
    if (!competitions.some((c) => nameKey(c.name) === nameKey(entry.name))) competitions.push(entry);
  }

  const hasOwn = Object.values(b.own).some(Boolean);

  return normalizeState({
    ...b,
    matches,
    opponents,
    competitions,
    own: hasOwn ? b.own : a.own,
    // Um encontro em curso vive no aparelho onde está a ser jogado.
    active: a.active || b.active,
    settings: { ...b.settings, ...a.settings },
  });
}
