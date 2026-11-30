/**
 * Catalogo de regras taticas.
 *
 * Cada regra e um objeto declarativo. O motor (engine.js) nunca contem
 * conhecimento de tenis: todo o conhecimento vive aqui, para que possa ser
 * lido, discutido e alterado sem tocar na pontuacao.
 *
 * Anatomia de uma regra (os sete campos pedidos na auditoria)
 * -----------------------------------------------------------
 *  id          identificador estavel (usado na memoria de eficacia; nao mudar)
 *  summary     descricao: a intencao da tatica numa frase
 *  base(c)     condicoes de aplicacao, traduzidas em prioridade 0 a 10.
 *              Zero significa "nenhuma condicao acionada"
 *  against     contraindicacoes: quando NAO usar, mesmo que acionada
 *  requires(c) requisitos tecnicos proprios; `null` se exequivel, caso
 *              contrario a razao pela qual nao e
 *  test        teste de validacao a fazer nos primeiros jogos
 *  cues        recomendacoes de execucao
 *
 * Campos de apoio: `title`, `family` (diversidade e incompatibilidades),
 * `phase`, `why(c)` (justificacao mostrada), `surface`/`venue`
 * (modificadores), `hard`/`soft` (incompatibilidades).
 *
 * Convencoes das escalas: ver src/domain/model.js.
 */

import { level, ownLevel } from '../domain/model.js';

/* --- Auxiliares de leitura do contexto ----------------------------------- */

/** Indice ordinal de uma caracteristica do adversario (0 fraco .. 2 forte). */
const lv = (c, trait) => level(trait, c.opp?.[trait]);
/** Verdadeiro se a caracteristica foi avaliada com o rotulo indicado. */
const is = (c, trait, label) => c.opp?.[trait] === label;
/** O adversario esta incomodado com este tipo de bola? */
const ball = (c, kind) => Array.isArray(c.opp?.balls) && c.opp.balls.includes(kind);
/** Indice da competencia propria (0 Baixa .. 2 Alta), ou `null`. */
const own = (c, key) => ownLevel(c.own, key);
/** A competencia propria atinge pelo menos o nivel pedido? Por avaliar conta como sim. */
const can = (c, key, min = 1) => {
  const value = own(c, key);
  return value === null || value >= min;
};
/** Motivo de inexequibilidade quando uma competencia propria e baixa. */
const needs = (c, key, label, min = 1) =>
  can(c, key, min) ? null : `Requer ${label.toLowerCase()} pelo menos média; está avaliada como baixa.`;

/** O lado mais fraco conhecido do adversario ('esquerda' | 'direita' | null). */
export function weakWing(c) {
  const fh = lv(c, 'fh');
  const bh = lv(c, 'bh');
  if (bh !== null && (fh === null || bh < fh)) return 'esquerda';
  if (fh !== null && (bh === null || fh < bh)) return 'direita';
  return null;
}

/** O adversario e canhoto? */
export const lefty = (c) => c.opp?.hand === 'Canhoto';

/**
 * Onde servir para atingir o lado fraco, tendo em conta a mao dominante.
 *
 * Num destro a esquerda fica do lado da vantagem, pelo que o serviço aberto
 * nesse lado procura a esquerda. Num canhoto a geometria inverte-se.
 */
export function serveCue(c) {
  const wing = weakWing(c);
  if (!wing) return 'Alterna aberto e ao corpo e observa qual devolve pior.';
  const backhandSide = lefty(c) ? 'igualdade' : 'vantagem';
  const forehandSide = lefty(c) ? 'vantagem' : 'igualdade';
  return wing === 'esquerda'
    ? `Aberto no lado da ${backhandSide} e ao corpo no lado da ${forehandSide}: em ambos os casos procura a esquerda dele.`
    : `Aberto no lado da ${forehandSide}, onde a direita dele fica mais exposta.`;
}

/** A diagonal em que o lado fraco do adversario trabalha mais. */
export function diagonalCue(c) {
  const wing = weakWing(c);
  if (!wing) return 'Fixa-o numa diagonal e muda apenas com bola favorável.';
  if (wing === 'esquerda') {
    return lefty(c)
      ? 'Sendo canhoto, a esquerda dele cruza com a tua esquerda: é essa a diagonal a manter.'
      : 'A esquerda dele cruza com a tua direita: é essa a diagonal a manter.';
  }
  return lefty(c)
    ? 'Sendo canhoto, a direita dele cruza com a tua direita.'
    : 'A direita dele cruza com a tua esquerda.';
}

/* --- Catalogo ------------------------------------------------------------- */

export const TACTICS = [
  /* ----- Familia: alvo ---------------------------------------------------- */
  {
    id: 'press-bh',
    title: 'Pressionar a esquerda',
    family: 'alvo',
    phase: 'fundo',
    summary: 'Insistir no lado mais frágil até receber uma bola curta.',
    cues: [
      'Três a cinco bolas seguidas para a esquerda, profundas.',
      'Se ele fugir para bater de direita, ataca o espaço livre.',
      'Repete a direção enquanto a qualidade da devolução baixar.',
    ],
    test: 'Joga 3 a 5 bolas à esquerda e mede o que devolve: curta, média ou profunda.',
    base: (c) => {
      if (is(c, 'bh', 'Fraca')) return 10;
      if (is(c, 'bh', 'Média') && is(c, 'fh', 'Forte')) return 6;
      return 0;
    },
    why: (c) => (is(c, 'bh', 'Fraca')
      ? 'A esquerda foi avaliada como fraca.'
      : 'A direita é a arma dele; a esquerda é o lado menos perigoso.'),
    against: [
      'Se ele contornar sistematicamente para bater de direita, deixa de ser pressão: muda de alvo ou abre o campo.',
      'Não insistas se a devolução dele continuar profunda ao fim de cinco bolas.',
    ],
    requires: () => null,
    surface: { 'Terra batida': 1 },
    hard: ['press-fh'],
    soft: ['center-neutral'],
  },
  {
    id: 'press-fh',
    title: 'Pressionar a direita',
    family: 'alvo',
    phase: 'fundo',
    summary: 'Explorar a direita quando é esse o lado vulnerável.',
    cues: [
      'Profundidade antes de ângulo; não procures a linha.',
      'Repete a direção duas a três vezes antes de mudar.',
    ],
    test: 'Confirma se a direita dele devolve curto sob pressão de profundidade.',
    base: (c) => (is(c, 'fh', 'Fraca') ? 10 : is(c, 'fh', 'Média') && is(c, 'bh', 'Forte') ? 6 : 0),
    why: () => 'A direita é o lado mais frágil na avaliação feita.',
    against: [
      'Uma direita fraca em qualidade pode continuar perigosa em velocidade: não lhe dês bola curta nesse lado.',
    ],
    requires: () => null,
    surface: { 'Terra batida': 1 },
    hard: ['press-bh'],
    soft: ['center-neutral'],
  },

  /* ----- Familia: altura -------------------------------------------------- */
  {
    id: 'high-heavy',
    title: 'Alto e profundo',
    family: 'altura',
    phase: 'fundo',
    summary: 'Tirar-lhe a zona de conforto com bolas altas e pesadas.',
    cues: [
      'Margem alta sobre a rede, primeiro ressalto depois da linha de serviço.',
      'Altura preferencialmente sobre o lado mais fraco.',
      'Não aceleres: a altura faz o trabalho.',
    ],
    test: 'Joga 2 a 3 bolas altas por jogo e vê se recua ou falha o tempo de impacto.',
    base: (c) => {
      if (ball(c, 'Alta')) return 10;
      if (is(c, 'style', 'Agressivo')) return 5;
      if (is(c, 'moveFwd', 'Limitada')) return 4;
      return 0;
    },
    why: (c) => (ball(c, 'Alta')
      ? 'A bola alta foi marcada como desconfortável para ele.'
      : 'Contra um jogador agressivo, a altura rouba-lhe tempo de ataque.'),
    against: [
      'Em relva e em piso rápido a bola alta não sobe o suficiente: perde o efeito e dá-lhe tempo.',
      'Contra quem bate bem acima do ombro, a bola alta é um presente.',
      'Alto sem profundidade é bola para atacar. Se não conseguires o comprimento, não insistas.',
    ],
    requires: (c) => needs(c, 'topspin', 'topspin'),
    surface: { 'Terra batida': 2, Relva: -2, 'Rápido': -1 },
    venue: { Coberto: -1 },
    hard: ['slice-low'],
    soft: ['take-time'],
  },
  {
    id: 'slice-low',
    title: 'Slice baixo e profundo',
    family: 'altura',
    phase: 'fundo',
    summary: 'Manter o ponto de impacto dele abaixo da cintura.',
    cues: [
      'Slice longo e rasteiro, sobretudo para a esquerda.',
      'Evita o slice curto sem intenção: dá-lhe a bola que ele quer.',
    ],
    test: 'Dois slices profundos por jogo: repara se levanta a bola curta.',
    base: (c) => {
      if (ball(c, 'Baixa')) return 10;
      if (is(c, 'bh', 'Fraca') && is(c, 'moveFwd', 'Limitada')) return 6;
      return 0;
    },
    why: (c) => (ball(c, 'Baixa') ? 'A bola baixa foi marcada como desconfortável.' : 'A esquerda fraca sofre mais com o impacto baixo.'),
    against: [
      'Slice curto ou sem profundidade puxa-o para dentro do campo: é o contrário do que se pretende.',
      'Em terra batida a bola baixa perde efeito e dá-lhe tempo para se preparar.',
      'Não uses contra quem tem boa entrada no campo e gosta de bater em subida.',
    ],
    requires: (c) => needs(c, 'slice', 'slice'),
    surface: { Relva: 2, 'Rápido': 1, 'Terra batida': -1 },
    hard: ['high-heavy'],
    soft: [],
  },

  /* ----- Familia: ritmo --------------------------------------------------- */
  {
    id: 'take-time',
    title: 'Retirar tempo',
    family: 'ritmo',
    phase: 'fundo',
    summary: 'Antecipar o impacto e jogar cedo para o apressar.',
    cues: [
      'Bate a bola a subir, dentro da linha quando possível.',
      'Acelera apenas as bolas favoráveis; margem nas outras.',
    ],
    test: 'Duas bolas tomadas cedo por jogo. Mede os erros dele, não os winners teus.',
    base: (c) => {
      if (ball(c, 'Rápida')) return 9;
      if (is(c, 'moveLat', 'Limitada') && is(c, 'cons', 'Alta')) return 6;
      return 0;
    },
    why: (c) => (ball(c, 'Rápida') ? 'A bola rápida foi marcada como desconfortável.' : 'Tirar tempo a um jogador lento compensa a consistência dele.'),
    against: [
      'Tirar tempo também te tira margem: com o marcador apertado, volta ao padrão seguro.',
      'Em terra batida o ressalto alto torna o impacto em subida muito mais arriscado.',
      'Se os teus erros não forçados subirem dois jogos seguidos, abandona.',
    ],
    requires: (c) => needs(c, 'cons', 'consistência'),
    surface: { 'Rápido': 1, Relva: 1, 'Terra batida': -1 },
    venue: { Coberto: 1 },
    hard: ['take-pace'],
    soft: ['extend-rallies', 'high-heavy'],
  },
  {
    id: 'take-pace',
    title: 'Retirar ritmo',
    family: 'ritmo',
    phase: 'fundo',
    summary: 'Obrigá-lo a gerar a velocidade toda.',
    cues: [
      'Bola mais lenta mas igualmente profunda.',
      'Alterna com uma bola pesada para quebrar o padrão.',
    ],
    test: 'Um jogo inteiro sem acelerar: ele constrói o ponto ou precipita-se?',
    base: (c) => {
      if (ball(c, 'Lenta')) return 9;
      if (is(c, 'style', 'Agressivo') && is(c, 'cons', 'Baixa')) return 7;
      return 0;
    },
    why: (c) => (ball(c, 'Lenta') ? 'A bola lenta foi marcada como desconfortável.' : 'Um agressivo pouco consistente erra mais quando não lhe dão ritmo.'),
    against: [
      'Lento sem profundidade é bola para ele entrar no campo e decidir.',
      'Contra um construtor paciente, retirar ritmo entrega-lhe a iniciativa.',
    ],
    requires: () => null,
    surface: { 'Terra batida': 1, 'Rápido': -1 },
    hard: ['take-time'],
    soft: [],
  },
  {
    id: 'vary-rhythm',
    title: 'Alternar ritmos',
    family: 'ritmo',
    phase: 'fundo',
    summary: 'Nunca lhe dar duas bolas iguais seguidas.',
    cues: [
      'Alterna pesada e plana, alta e média, sem perder profundidade.',
      'Muda o padrão quando ele acerta duas bolas limpas seguidas.',
    ],
    test: 'Alterna conscientemente na troca e observa qual o ritmo que lhe gera erro.',
    base: (c) => {
      if (is(c, 'cons', 'Alta') && is(c, 'style', 'Defensivo')) return 7;
      if (is(c, 'cons', 'Alta')) return 5;
      return 0;
    },
    why: () => 'Contra alta consistência, a variação é mais rentável do que a força.',
    against: [
      'Variar por variar aumenta o teu erro. Cada mudança tem de ter uma intenção.',
      'Em pontos importantes, volta ao padrão que conheces melhor.',
    ],
    requires: () => null,
    surface: {},
    hard: [],
    soft: ['take-time', 'take-pace'],
  },

  /* ----- Familia: geometria ----------------------------------------------- */
  {
    id: 'cross-deep',
    title: 'Construir na diagonal',
    family: 'geometria',
    phase: 'fundo',
    summary: 'Cruzado profundo com margem: a troca neutra de referência.',
    cues: [
      'Rede com um metro de margem; alvo a dois metros das linhas.',
      'Muda paralelo apenas com bola favorável e posição equilibrada.',
      'Recupera a posição depois de cada pancada.',
    ],
    test: 'Começa cruzado profundo e observa qual a devolução que gera bola curta.',
    base: () => 4,
    why: () => 'Padrão de base: ganha terreno sem aumentar o risco.',
    against: [
      'Cruzado curto é a bola que mais ângulos lhe abre. Profundidade antes de tudo.',
    ],
    requires: () => null,
    surface: {},
    hard: [],
    soft: [],
  },
  {
    id: 'wide-angles',
    title: 'Abrir ângulos',
    family: 'geometria',
    phase: 'fundo',
    summary: 'Deslocá-lo lateralmente e explorar a recuperação.',
    cues: [
      'Primeiro abre, só depois muda de direção.',
      'Ângulo com rotação, não com velocidade.',
    ],
    test: 'Abre o campo duas vezes por jogo e mede o tempo de recuperação dele.',
    base: (c) => {
      if (is(c, 'moveLat', 'Limitada')) return 9;
      if (ball(c, 'Com ângulo')) return 8;
      return 0;
    },
    why: (c) => (is(c, 'moveLat', 'Limitada')
      ? 'A deslocação lateral limitada é a vulnerabilidade mais explorável.'
      : 'A bola com ângulo foi marcada como desconfortável.'),
    against: [
      'Abrir ângulo abre-o também para ti: se a bola não for profunda, ficas descoberto.',
      'Não abras a partir de posição defensiva.',
    ],
    requires: (c) => needs(c, 'topspin', 'topspin'),
    surface: { 'Terra batida': 1 },
    hard: ['center-neutral'],
    soft: [],
  },
  {
    id: 'change-line',
    title: 'Mudar paralelo na bola curta',
    family: 'geometria',
    phase: 'fundo',
    summary: 'Surpreender com mudança de direção na bola que te entra no campo.',
    cues: [
      'Só com bola acima da rede e pés equilibrados.',
      'Alvo largo: paralelo profundo, não a linha.',
    ],
    test: 'Uma ou duas mudanças paralelas por jogo; conta quantas acabam em ponto teu.',
    base: (c) => {
      if (is(c, 'moveLat', 'Limitada') && weakWing(c)) return 7;
      if (weakWing(c)) return 5;
      return 0;
    },
    why: (c) => `${diagonalCue(c)} O espaço abre do lado contrário depois de o fixares.`,
    against: [
      'Mudar paralelo de bola baixa ou em desequilíbrio é o erro mais caro do ténis amador.',
      'Mais do que duas por jogo e deixa de ser surpresa.',
    ],
    requires: (c) => needs(c, 'fh', 'direita'),
    surface: { 'Rápido': 1 },
    hard: [],
    soft: ['cross-deep'],
  },
  {
    id: 'center-neutral',
    title: 'Neutralizar pelo centro',
    family: 'geometria',
    phase: 'fundo',
    summary: 'Fechar-lhe os ângulos jogando profundo pelo meio.',
    cues: [
      'Alvo central e profundo, altura média.',
      'Usa-o quando estiveres em desequilíbrio ou ele estiver a atacar bem.',
    ],
    test: 'Em bolas difíceis, responde sempre pelo centro e vê se o ataque dele baixa.',
    base: (c) => {
      if (is(c, 'style', 'Agressivo') && is(c, 'moveLat', 'Boa')) return 7;
      if (is(c, 'style', 'Agressivo')) return 6;
      if (is(c, 'net', 'Forte')) return 5;
      return 0;
    },
    why: () => 'Sem ângulo para usar, um jogador agressivo tem de criar tudo do zero.',
    against: [
      'Pelo centro ele também não tem de se deslocar: não é padrão para ganhar pontos, é para não os perder.',
      'Contra quem domina a direita invertida, o centro é onde ele quer a bola.',
    ],
    requires: () => null,
    surface: {},
    hard: ['wide-angles'],
    soft: ['press-bh', 'press-fh'],
  },

  /* ----- Familia: profundidade -------------------------------------------- */
  {
    id: 'depth-push',
    title: 'Empurrar com profundidade',
    family: 'profundidade',
    phase: 'fundo',
    summary: 'Mantê-lo atrás da linha de fundo o tempo todo.',
    cues: [
      'Alvo no último metro e meio do campo.',
      'Se ele recuar, é a bola curta que decide o ponto a seguir.',
    ],
    test: 'Conta quantas bolas tuas caem depois da linha de serviço em dois jogos.',
    base: (c) => {
      if (ball(c, 'Profunda')) return 9;
      if (is(c, 'style', 'Agressivo')) return 6;
      if (is(c, 'ret', 'Forte')) return 5;
      return 0;
    },
    why: (c) => (ball(c, 'Profunda') ? 'A bola profunda foi marcada como desconfortável.' : 'A profundidade retira-lhe a posição de ataque.'),
    against: [
      'Procurar profundidade com pouca margem sobre a rede é a receita para o erro longo.',
      'Se ele joga bem de trás, só a profundidade não chega: tem de haver variação.',
    ],
    requires: () => null,
    surface: {},
    hard: [],
    soft: ['vary-depth'],
  },
  {
    id: 'vary-depth',
    title: 'Variar profundidade',
    family: 'profundidade',
    phase: 'fundo',
    summary: 'Puxá-lo para dentro do campo e voltar a empurrá-lo.',
    cues: [
      'Bola curta com controlo, não amortie de risco.',
      'Depois da curta, a bola seguinte é profunda e do lado contrário.',
    ],
    test: 'Uma bola curta controlada por jogo: ele entra bem no campo ou chega tarde?',
    base: (c) => {
      if (ball(c, 'Curta')) return 9;
      if (is(c, 'moveFwd', 'Limitada')) return 7;
      if (is(c, 'style', 'Defensivo') && is(c, 'cons', 'Alta')) return 6;
      return 0;
    },
    why: (c) => (ball(c, 'Curta')
      ? 'A bola curta foi marcada como desconfortável.'
      : is(c, 'moveFwd', 'Limitada')
        ? 'Entra mal no campo: a bola curta obriga-o a fazer exatamente isso.'
        : 'Quem joga longe da linha sofre com a mudança de profundidade.'),
    against: [
      'Bola curta com o adversário dentro do campo é ponto perdido. Só depois de o empurrares.',
      'Não uses com vento de frente nem em relva, onde o ressalto morre e a tua margem desaparece.',
      'Se ele chegar bem às duas primeiras, deixa de ser arma.',
    ],
    requires: (c) =>
      can(c, 'drop', 1) || can(c, 'slice', 1)
        ? null
        : 'Requer amortie ou slice pelo menos médio; ambos estão avaliados como baixos.',
    surface: { 'Terra batida': 1, Relva: -1 },
    hard: [],
    soft: ['depth-push'],
  },

  /* ----- Familia: rede ---------------------------------------------------- */
  {
    id: 'draw-to-net',
    title: 'Atraí-lo à rede',
    family: 'rede',
    phase: 'rede',
    summary: 'Obrigá-lo a jogar o golpe que menos domina.',
    cues: [
      'Bola curta controlada e baixa, de preferência com slice.',
      'Prepara passing baixo cruzado ou lob imediato.',
    ],
    test: 'Leva-o à rede duas vezes e observa o primeiro vólei.',
    base: (c) => {
      if (is(c, 'net', 'Pouca')) return 9;
      if (is(c, 'net', 'Regular') && is(c, 'moveFwd', 'Limitada')) return 6;
      return 0;
    },
    why: () => 'O jogo de rede é o ponto fraco declarado dele.',
    against: [
      'Se ele cobre bem a rede depois do primeiro vólei, estás a oferecer-lhe o ponto.',
      'Não o chames à rede sem teres o passing preparado: a bola curta sem plano é só uma bola curta.',
    ],
    requires: (c) => needs(c, 'slice', 'slice'),
    surface: { 'Terra batida': 1 },
    hard: [],
    soft: ['depth-push'],
  },
  {
    id: 'come-to-net',
    title: 'Subir atrás de bola profunda',
    family: 'rede',
    phase: 'rede',
    summary: 'Fechar o ponto cedo quando a bola o empurrar para trás.',
    cues: [
      'Sobe só atrás de bola profunda no lado fraco.',
      'Primeiro vólei profundo e cruzado; segundo fecha.',
    ],
    test: 'Duas subidas por set para medir a qualidade do passing dele.',
    base: (c) => {
      const passing = Math.min(lv(c, 'fh') ?? 2, lv(c, 'bh') ?? 2);
      if (passing === 0) return 8;
      if (is(c, 'moveLat', 'Limitada')) return 6;
      return 0;
    },
    why: () => 'O passing dele é o golpe mais frágil sob pressão de tempo.',
    against: [
      'Subir atrás de bola média é entregar o ponto. Só atrás de bola profunda.',
      'Em terra batida o tempo extra que ele ganha anula quase sempre a subida.',
      'Com o lob dele a funcionar, muda de plano em vez de insistir.',
    ],
    requires: (c) => needs(c, 'volley', 'vólei'),
    surface: { 'Rápido': 1, Relva: 2, 'Terra batida': -1 },
    venue: { Coberto: 1 },
    hard: [],
    soft: ['extend-rallies'],
  },

  /* ----- Familia: paciencia ----------------------------------------------- */
  {
    id: 'extend-rallies',
    title: 'Prolongar as trocas',
    family: 'paciência',
    phase: 'fundo',
    summary: 'Obrigá-lo a jogar sempre mais uma bola.',
    cues: [
      'Mais um metro de margem sobre a rede.',
      'A decisão de atacar só chega com bola curta.',
    ],
    test: 'Propõe-te ganhar dois pontos só com uma bola a mais do que ele.',
    base: (c) => {
      if (is(c, 'cons', 'Baixa')) return 9;
      if (is(c, 'style', 'Agressivo')) return 6;
      return 3;
    },
    why: (c) => (is(c, 'cons', 'Baixa') ? 'A consistência baixa é a fonte mais barata de pontos.' : 'Padrão de segurança: transfere o risco para ele.'),
    against: [
      'Contra quem é mais consistente e mais fresco do que tu, prolongar é jogar o jogo dele.',
      'Com a tua resistência em baixo, trocas longas custam-te o terceiro set.',
    ],
    requires: (c) => needs(c, 'stamina', 'resistência'),
    surface: { 'Terra batida': 2, 'Rápido': -1, Relva: -1 },
    hard: [],
    soft: ['take-time', 'come-to-net'],
  },
  {
    id: 'attack-short',
    title: 'Atacar a bola curta',
    family: 'paciência',
    phase: 'fundo',
    summary: 'Conquistar terreno sempre que ele devolver curto.',
    cues: [
      'Entra no campo em vez de bater mais forte do mesmo sítio.',
      'Alvo: o lado aberto, com margem.',
    ],
    test: 'Conta as bolas curtas que ele te dá e quantas atacas de facto.',
    base: (c) => {
      if (is(c, 'style', 'Defensivo')) return 8;
      if (is(c, 'cons', 'Alta')) return 6;
      return 0;
    },
    why: () => 'Um jogador que devolve muito acaba por oferecer bolas curtas; o ganho está em aproveitá-las.',
    against: [
      'Atacar com o pé atrás da linha não é atacar: é acelerar de posição defensiva.',
      'Contra bom passing, atacar sem ir à rede deixa-te no meio do campo, que é o pior sítio.',
    ],
    requires: (c) => needs(c, 'move', 'mobilidade'),
    surface: {},
    hard: [],
    soft: [],
  },

  /* ----- Familia: servico -------------------------------------------------- */
  {
    id: 'serve-weak-wing',
    title: 'Servir para o lado fraco',
    family: 'serviço',
    phase: 'serviço',
    summary: 'Começar o ponto já com vantagem de direção.',
    cues: [
      (c) => serveCue(c),
      'Primeira bola depois do serviço para o mesmo lado.',
    ],
    test: 'Serve três vezes para o lado fraco e mede a qualidade da resposta.',
    base: (c) => (weakWing(c) ? 8 : 0),
    why: (c) => `A ${weakWing(c)} dele é o lado menos seguro na devolução.${lefty(c) ? ' É canhoto: a geometria do serviço inverte-se.' : ''}`,
    against: [
      'Servir sempre para o mesmo lado torna-te previsível: uma vez em cada quatro, serve ao corpo.',
      'Com percentagem baixa de primeiro serviço, a direção é um luxo. Primeiro a bola em campo.',
    ],
    requires: () => null,
    surface: {},
    hard: [],
    soft: [],
  },
  {
    id: 'first-serve-pct',
    title: 'Garantir o primeiro serviço',
    family: 'serviço',
    phase: 'serviço',
    summary: 'Percentagem antes de potência.',
    cues: [
      'Tira dez por cento de força e acrescenta rotação.',
      'Mesma rotina antes de cada serviço.',
    ],
    test: 'Objetivo de 60% de primeiros serviços nos dois primeiros jogos.',
    base: (c) => {
      if (is(c, 'ret', 'Forte')) return 8;
      if (own(c, 'serve') === 0) return 7;
      return 0;
    },
    why: (c) => (is(c, 'ret', 'Forte') ? 'Ele responde bem: o segundo serviço é o teu maior risco.' : 'Com o serviço avaliado como baixo, a percentagem vale mais do que a velocidade.'),
    against: [
      'Percentagem com bola curta e lenta é pior do que um segundo serviço: tem de continuar a ser profunda.',
    ],
    requires: () => null,
    surface: {},
    hard: [],
    soft: [],
  },
  {
    id: 'serve-plus-one',
    title: 'Serviço mais primeira bola',
    family: 'serviço',
    phase: 'serviço',
    summary: 'Planear o ponto em duas pancadas.',
    cues: [
      'Serviço aberto, primeira bola no espaço contrário.',
      'Decide o padrão antes de servir, não depois.',
    ],
    test: 'Anuncia a ti próprio o padrão antes de cada serviço durante dois jogos.',
    base: (c) => {
      if (is(c, 'ret', 'Fraca') && (own(c, 'serve') ?? 1) >= 1) return 8;
      if ((own(c, 'serve') ?? 0) === 2) return 6;
      return 0;
    },
    why: () => 'Com a resposta dele frágil, o ponto resolve-se nas duas primeiras pancadas.',
    against: [
      'O padrão só é válido se o serviço tiver qualidade: com segundo serviço curto, joga a primeira bola com margem.',
    ],
    requires: (c) => needs(c, 'serve', 'serviço'),
    surface: { 'Rápido': 1, Relva: 1 },
    hard: [],
    soft: [],
  },

  /* ----- Familia: resposta ------------------------------------------------- */
  {
    id: 'attack-second',
    title: 'Atacar o segundo serviço',
    family: 'resposta',
    phase: 'resposta',
    summary: 'Entrar no campo e tirar-lhe o ponto de partida.',
    cues: [
      'Um passo à frente antes do segundo serviço.',
      'Resposta profunda, não winner.',
    ],
    test: 'Todos os segundos serviços dos dois primeiros jogos respondidos de dentro da linha.',
    base: (c) => {
      if (is(c, 'serve', 'Fraco')) return 9;
      if (is(c, 'serve', 'Médio')) return 5;
      return 0;
    },
    why: () => 'O segundo serviço dele é a bola mais atacável do encontro.',
    against: [
      'Atacar não é acelerar: duas respostas falhadas seguidas e voltas a profundidade com margem.',
      'Se ele tiver segundo serviço com muito efeito, entrar no campo pode tirar-te tempo em vez de lho tirar.',
    ],
    requires: (c) => needs(c, 'ret', 'resposta'),
    surface: {},
    hard: [],
    soft: [],
  },
  {
    id: 'return-deep-center',
    title: 'Resposta profunda pelo centro',
    family: 'resposta',
    phase: 'resposta',
    summary: 'Neutralizar o primeiro serviço sem procurar ângulo.',
    cues: [
      'Movimento compacto, preparação curta e cedo.',
      'Alvo central e profundo: zero ângulo para ele.',
    ],
    test: 'Nos primeiros jogos, mete todas as respostas ao primeiro serviço em campo.',
    base: (c) => (is(c, 'serve', 'Forte') ? 8 : 0),
    why: () => 'Contra um serviço forte, a prioridade é devolver em jogo com profundidade.',
    against: [
      'Pelo centro ele mantém a posição: serve para neutralizar, não para ganhar o ponto na resposta.',
    ],
    requires: () => null,
    surface: { 'Rápido': 1, Relva: 1 },
    hard: [],
    soft: [],
  },
];

/* --- Avisos (riscos gerais) ----------------------------------------------- */

/**
 * Avisos nao sao taticas: nao competem por prioridade nem entram na memoria
 * de eficacia. Sao restricoes gerais do encontro, ao contrario das
 * contraindicacoes, que pertencem a uma tatica concreta.
 */
export const CAUTIONS = [
  {
    id: 'no-short-to-fh',
    when: (c) => is(c, 'fh', 'Forte'),
    text: 'Evita bolas curtas à direita: é a arma com que ele decide pontos.',
  },
  {
    id: 'no-auto-bh',
    when: (c) => is(c, 'bh', 'Forte'),
    text: 'Não insistas automaticamente na esquerda. Aqui é um golpe sólido.',
  },
  {
    id: 'net-strong',
    when: (c) => is(c, 'net', 'Forte'),
    text: 'Bola curta previsível convida-o à rede. Se subir, passing baixo cruzado ou lob imediato.',
  },
  {
    id: 'serve-strong',
    when: (c) => is(c, 'serve', 'Forte'),
    text: 'Nos jogos de serviço dele, aceita trocas longas. Não ofereças pontos a tentar resolver na resposta.',
  },
  {
    id: 'retriever',
    when: (c) => is(c, 'moveLat', 'Boa') && is(c, 'cons', 'Alta'),
    text: 'Ele chega a tudo e devolve tudo. Winners forçados são a forma mais rápida de perder este encontro.',
  },
  {
    id: 'lefty',
    when: (c) => lefty(c),
    text: 'Canhoto: o serviço dele abre para a tua esquerda no lado da vantagem, e a diagonal natural da troca inverte-se. Confirma a geometria nos primeiros jogos.',
  },
  {
    id: 'own-stamina',
    when: (c) => own(c, 'stamina') === 0 && is(c, 'cons', 'Alta'),
    text: 'Com a tua resistência avaliada como baixa, trocas muito longas jogam contra ti. Procura decidir em 4 a 8 bolas.',
  },
  {
    id: 'own-cons',
    when: (c) => own(c, 'cons') === 0,
    text: 'Com consistência baixa, a margem sobre a rede é a tua melhor tática isolada.',
  },
];

/** Regras de base, sempre presentes, independentes do adversário. */
export const GROUND_RULES = [
  'Jogar cruzado e profundo nas trocas neutras. Não apontar às linhas.',
  'Recuperar a posição após cada pancada e fazer split step quando ele bate.',
  'Em defesa: alto e profundo. Em ataque: entrar no campo e usar o espaço.',
  'Nas mudanças de lado: como estou a ganhar pontos e como os estou a perder?',
];

/** Resolve as recomendacoes de execucao, que podem depender do contexto. */
export function cuesFor(tactic, ctx) {
  return tactic.cues.map((cue) => (typeof cue === 'function' ? cue(ctx) : cue));
}

export const TACTIC_BY_ID = Object.fromEntries(TACTICS.map((t) => [t.id, t]));
export const FAMILIES = [...new Set(TACTICS.map((t) => t.family))];
