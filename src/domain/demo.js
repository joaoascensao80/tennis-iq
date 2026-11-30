/**
 * Dados de demonstracao.
 *
 * Servem para experimentar a aplicacao antes de registar encontros reais:
 * uma temporada fictícia com seis adversarios, perfis distintos, resultados
 * variados e avaliacoes de eficacia que alimentam a memoria do motor tatico.
 *
 * Nao sao usados em nenhum caminho de producao: so entram no estado quando o
 * utilizador os pede explicitamente na Configuração.
 */

import { normalizeMatch, DEFAULT_COMPETITIONS } from './model.js';

const OPPONENTS = [
  {
    name: 'Pedro Martins',
    profile: { fh: 'Forte', bh: 'Fraca', serve: 'Médio', ret: 'Média', moveLat: 'Boa', moveFwd: 'Normal', net: 'Regular', cons: 'Média', style: 'Agressivo', balls: ['Alta'], hand: 'Destro' },
    tactics: { 'press-bh': 'Eficaz', 'high-heavy': 'Eficaz', 'come-to-net': 'Ineficaz' },
  },
  {
    name: 'Miguel Santos',
    profile: { fh: 'Média', bh: 'Média', serve: 'Médio', ret: 'Forte', moveLat: 'Boa', moveFwd: 'Limitada', net: 'Pouca', cons: 'Alta', style: 'Defensivo', balls: ['Curta'], hand: 'Destro' },
    tactics: { 'vary-depth': 'Eficaz', 'draw-to-net': 'Eficaz', 'extend-rallies': 'Ineficaz' },
  },
  {
    name: 'Ricardo Costa',
    profile: { fh: 'Forte', bh: 'Média', serve: 'Forte', ret: 'Média', moveLat: 'Normal', moveFwd: 'Boa', net: 'Forte', cons: 'Média', style: 'Agressivo', balls: ['Baixa'], hand: 'Canhoto' },
    tactics: { 'return-deep-center': 'Eficaz', 'slice-low': 'Eficaz', 'wide-angles': 'Inconclusivo' },
  },
  {
    name: 'André Silva',
    profile: { fh: 'Média', bh: 'Fraca', serve: 'Fraco', ret: 'Fraca', moveLat: 'Limitada', moveFwd: 'Limitada', net: 'Regular', cons: 'Baixa', style: 'Equilibrado', balls: ['Profunda'], hand: 'Destro' },
    tactics: { 'attack-second': 'Eficaz', 'press-bh': 'Eficaz', 'wide-angles': 'Eficaz' },
  },
  {
    name: 'Tiago Lopes',
    profile: { fh: 'Média', bh: 'Forte', serve: 'Médio', ret: 'Média', moveLat: 'Boa', moveFwd: 'Normal', net: 'Pouca', cons: 'Alta', style: 'Defensivo', balls: ['Lenta'], hand: 'Destro' },
    tactics: { 'take-pace': 'Eficaz', 'press-bh': 'Ineficaz', 'attack-short': 'Eficaz' },
  },
  {
    name: 'Francisco Reis',
    profile: { fh: 'Forte', bh: 'Média', serve: 'Forte', ret: 'Forte', moveLat: 'Normal', moveFwd: 'Normal', net: 'Regular', cons: 'Média', style: 'Equilibrado', balls: ['Alta', 'Com ângulo'], hand: 'Destro' },
    tactics: { 'first-serve-pct': 'Eficaz', 'high-heavy': 'Inconclusivo', 'center-neutral': 'Eficaz' },
  },
];

/** Padroes de sets por tipo de resultado. */
const WIN_PATTERNS = [
  [[6, 4], [6, 3]],
  [[6, 2], [6, 4]],
  [[3, 6], [6, 4], [7, 5]],
  [[7, 6], [6, 4]],
];
const LOSS_PATTERNS = [
  [[4, 6], [3, 6]],
  [[6, 4], [4, 6], [4, 6]],
  [[2, 6], [5, 7]],
  [[6, 7], [4, 6]],
];

const NOTES_WIN = [
  'Boa disciplina tática. Mantive o padrão até ao fim.',
  'Resposta mais agressiva fez diferença nos jogos decisivos.',
  'Ganhei os pontos longos. Margem sobre a rede foi suficiente.',
  'Servi com percentagem alta e isso tirou-lhe a iniciativa.',
];
const NOTES_LOSS = [
  'Demasiadas bolas curtas. Preciso de preparar mais cedo.',
  'Perdi a paciência nas trocas longas e forcei winners.',
  'Falhei a resposta ao segundo serviço em momentos importantes.',
  'Não ajustei o plano quando ele mudou de ritmo.',
];

const USED = [
  'Pressão sobre a esquerda',
  'Profundidade e ataque à bola curta',
  'Resposta compacta e slice baixo',
  'Alternar direções e profundidade',
  'Variar ritmo sem perder profundidade',
  'Cruzados profundos com margem',
];

/** Sequencia determinista de resultados, para a demonstracao ser estavel. */
const OUTCOMES = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1];

/** Quantos dos encontros mais recentes trazem registo jogo a jogo. */
const DETAILED_RECENT = 8;

/* ---------------------------------------------------------------------------
   Geracao do registo jogo a jogo
   --------------------------------------------------------------------------- */

/** Gerador pseudoaleatorio determinista, para a demonstracao ser reproduzivel. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Converte uma lista de sets num registo de eventos jogo a jogo.
 *
 * Os jogos sao distribuidos de forma plausivel em vez de virem todos
 * seguidos, para que os serviços mantidos e os breaks tenham significado. Um
 * set a 7-6 e construido como 6-6 mais o jogo do tie-break, exatamente como
 * o motor o fecharia em campo.
 */
function buildGameLog(sets, firstServer, seed) {
  const rand = seeded(seed);
  const log = [];
  let played = 0;

  for (const [a, b] of sets) {
    const viaTiebreak = Math.max(a, b) === 7 && Math.min(a, b) === 6;
    const winner = a > b ? 0 : 1;
    const counts = viaTiebreak ? [6, 6] : [a, b];

    const order = [...Array(counts[0]).fill(0), ...Array(counts[1]).fill(1)];
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    // Sem tie-break, o último jogo do set é de quem o ganhou.
    const fixedLast = !viaTiebreak;
    if (fixedLast) {
      const index = order.lastIndexOf(winner);
      if (index !== -1) {
        order.splice(index, 1);
        order.push(winner);
      }
    }

    // Uma ordem puramente aleatória daria cerca de metade dos jogos ao
    // servidor, o que não se parece com ténis. Trocam-se pares de jogos de
    // vencedor diferente sempre que a troca aumenta o número de serviços
    // mantidos: o total de jogos de cada lado fica igual, só muda a ordem.
    const serverAt = (position) => (firstServer + played + position) % 2;
    const held = (position) => (order[position] === serverAt(position) ? 1 : 0);
    const movable = order.length - (fixedLast ? 1 : 0);
    const target = Math.round(movable * 0.68);

    for (let pass = 0; pass < 60; pass += 1) {
      let holds = 0;
      for (let i = 0; i < movable; i += 1) holds += held(i);
      if (holds >= target) break;
      const i = Math.floor(rand() * movable);
      const j = Math.floor(rand() * movable);
      if (i === j || order[i] === order[j]) continue;
      const before = held(i) + held(j);
      [order[i], order[j]] = [order[j], order[i]];
      if (held(i) + held(j) <= before) [order[i], order[j]] = [order[j], order[i]];
    }

    for (const side of order) {
      log.push({ k: 'g', s: side });
      played += 1;
    }
    if (viaTiebreak) {
      log.push({ k: 'g', s: winner });
      played += 1;
    }
  }

  return log;
}

/**
 * Constroi a lista de encontros de demonstracao.
 * @param {Date} [reference] data a partir da qual se recua no tempo
 */
export function demoMatches(reference = new Date()) {
  return OUTCOMES.map((won, index) => {
    const opponent = OPPONENTS[index % OPPONENTS.length];
    const date = new Date(reference);
    date.setDate(date.getDate() - (OUTCOMES.length - index) * 5);

    const sets = (won ? WIN_PATTERNS : LOSS_PATTERNS)[index % 4];
    const detailed = index >= OUTCOMES.length - DETAILED_RECENT;
    const feedback = Object.fromEntries(
      Object.entries(opponent.tactics).map(([id, value]) => [id, { value, atGame: 0 }]),
    );

    return normalizeMatch({
      id: `demo-${index}`,
      opponent: opponent.name,
      competition: DEFAULT_COMPETITIONS[index % DEFAULT_COMPETITIONS.length],
      date: date.toISOString().slice(0, 10),
      time: ['08:30', '10:00', '18:30', '20:00'][index % 4],
      surface: index % 5 === 0 ? 'Rápido' : index % 7 === 0 ? 'Sintético' : 'Terra batida',
      venue: index % 4 === 0 ? 'Coberto' : 'Outdoor',
      format: 'bo3',
      profile: { ...opponent.profile, notes: '', observed: '', confirmedAt: '2026-01-01T00:00:00.000Z' },
      // Os encontros mais recentes trazem registo jogo a jogo, para a
      // análise de serviços e breaks ter dados; os mais antigos ficam só com
      // o marcador final, como aconteceria com um registo feito à pressa.
      score: detailed
        ? { seed: [], log: buildGameLog(sets, index % 2, 1000 + index), firstServer: index % 2 }
        : {
            seed: sets.map(([a, b]) => ({
              games: [a, b],
              // Um set a 7-6 implica tie-break; guarda-se o resultado para as
              // estatisticas de pontos decisivos ficarem completas.
              tiebreak: a === 7 && b === 6 ? [7, 5] : a === 6 && b === 7 ? [5, 7] : null,
            })),
            log: [],
            firstServer: index % 2,
          },
      feedback,
      revisions: [],
      checks: {},
      demo: true,
      ending: 'normal',
      notes: (won ? NOTES_WIN : NOTES_LOSS)[index % 4],
      used: USED[index % USED.length],
      result: won ? 'V' : 'D',
    });
  }).reverse();
}

/** Perfil proprio plausivel, para o motor ter restricoes reais com que trabalhar. */
export function demoOwnProfile() {
  return {
    fh: 'Alta',
    bh: 'Média',
    serve: 'Média',
    ret: 'Média',
    topspin: 'Alta',
    slice: 'Média',
    volley: 'Baixa',
    drop: 'Média',
    move: 'Média',
    cons: 'Alta',
    stamina: 'Média',
  };
}
