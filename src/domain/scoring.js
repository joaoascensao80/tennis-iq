/**
 * Motor de marcador.
 *
 * O estado de um encontro e guardado como um registo de eventos (`score.log`)
 * mais, quando existam, sets herdados de importacoes antigas (`score.seed`).
 * Tudo o que a interface mostra e derivado por reproducao do registo. Isto
 * garante tres propriedades uteis:
 *
 *  - desfazer e sempre exato: remove-se o ultimo evento e reproduz-se;
 *  - nunca existe um marcador impossivel em memoria;
 *  - a cronologia do encontro sai de graca da reproducao.
 *
 * Eventos suportados:
 *   { k: 'g',  s: 0|1 }              jogo ganho pelo lado s (registo ao jogo,
 *                                    que é o modo predefinido)
 *   { k: 'p',  s: 0|1, g?, sv? }     ponto ganho pelo lado s, no registo ponto
 *                                    a ponto. `g` é a etiqueta (winner, erro,
 *                                    ace…) e `sv` o serviço em que foi jogado
 *   { k: 'm',  a: n, b: n, tb?: [] } set introduzido manualmente
 *   { k: 'srv', s: 0|1 }             correcao de quem serve a seguir
 *
 * O lado 0 e sempre o jogador; o lado 1 e sempre o adversario.
 */

import { FORMATS } from './model.js';

export const ME = 0;
export const OPP = 1;

const POINT_LABELS = ['0', '15', '30', '40'];

/** Configuracao de formato de um encontro, com recurso ao predefinido. */
export function formatOf(match) {
  return FORMATS[match?.format] || FORMATS.bo3;
}

/** Estado de marcador vazio. */
export function emptyScore(firstServer = ME) {
  return { seed: [], log: [], firstServer: firstServer === OPP ? OPP : ME };
}

/* -------------------------------------------------------------------------
   Reproducao
   ------------------------------------------------------------------------- */

function newSet() {
  return { games: [0, 0], tiebreak: null, closed: false, winner: null };
}

/**
 * Um set esta terminado e o resultado e possivel?
 *
 * A verificacao e estrita, e nao apenas "seis jogos com dois de diferenca".
 * Com `gamesPerSet` = 6, os unicos resultados possiveis sao 6:0 a 6:4, 7:5 e
 * 7:6. Resultados como 7:0, 8:3 ou 6:5 sao impossiveis num set de ténis e
 * passam a ser recusados — era este o erro apontado na auditoria, visivel na
 * introducao manual de sets e na edicao de encontros.
 *
 * Em pro set de 8 jogos a regra e a mesma deslocada: 8:0 a 8:6, 9:7 e 9:8.
 */
export function setIsWon(games, cfg, options = {}) {
  const [a, b] = games;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return false;
  if (cfg.finalSet === 'none') return false;

  // Um super tie-break a decidir o encontro vale um set e regista-se 1-0.
  if (options.super) return (a === 1 && b === 0) || (a === 0 && b === 1);

  const target = cfg.gamesPerSet;
  const tb = cfg.tiebreakAt;
  const [high, low] = a > b ? [a, b] : [b, a];

  // Chegou ao alvo com dois ou mais jogos de diferenca: 6:0 a 6:4, 9:0 a 9:7.
  if (high === target && low <= target - 2) return true;
  // Mais um jogo quando o tie-break so chega ao alvo: 7:5 no set normal.
  if (tb === target && high === target + 1 && low === target - 1) return true;
  // Decidido no tie-break: 7:6 no set normal, 9:8 no pro set que joga o
  // tie-break a 8-8.
  if (high === tb + 1 && low === tb) return true;
  return false;
}

/** O marcador de um set e um estado possivel, terminado ou ainda em curso? */
export function isPlausibleSetScore(games, cfg) {
  const [a, b] = games;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return false;
  if (setIsWon(games, cfg)) return true;
  // Set por terminar: nenhum dos jogadores passou do limiar do tie-break.
  return Math.max(a, b) <= cfg.tiebreakAt;
}

/** Indice (base 0) do set decisivo de um formato, ou -1 se nao existir. */
export function decidingSetIndex(cfg) {
  return cfg.setsToWin >= 2 ? cfg.setsToWin * 2 - 2 : -1;
}

/** O set em curso e um super tie-break em vez de um set? */
function isSuperDecider(setIndex, cfg, decider) {
  return decider === 'super' && setIndex === decidingSetIndex(cfg);
}

function tiebreakTargetFor(setIndex, cfg, decider) {
  if (isSuperDecider(setIndex, cfg, decider)) return 10;
  return cfg.tiebreakTo;
}

function tiebreakWon(points, target) {
  const [a, b] = points;
  return Math.max(a, b) >= target && Math.abs(a - b) >= 2;
}

/**
 * Reproduz o registo e devolve a leitura completa do encontro.
 * @param {object} match
 */
export function derive(match) {
  const cfg = formatOf(match);
  const score = match?.score || emptyScore();
  const sets = [];
  const history = [];
  const pointsWon = [0, 0];

  // Analise do encontro. Os indices sao sempre [eu, adversario].
  const pair = () => [0, 0];
  const analysis = {
    // --- Jogos. Derivam-se do registo ao jogo, sem precisar de pontos. ---
    /** Jogos servidos por cada lado (exclui tie-breaks). */
    serviceGames: pair(),
    /** Jogos de serviço ganhos. */
    holds: pair(),
    /** Jogos ganhos à resposta: breaks conseguidos. */
    breaks: pair(),
    /** Jogos ganhos no total, incluindo tie-breaks. */
    gamesWon: pair(),

    // --- Pontos. Só existem com registo ponto a ponto. ---
    // Como terminaram os pontos. Um winner credita quem ganhou o ponto;
    // um erro credita quem o cometeu, que é quem perdeu o ponto.
    winners: pair(),
    unforced: pair(),
    forced: pair(),
    aces: pair(),
    doubles: pair(),
    tagged: 0,
    // Pontos ao serviço e na resposta, por lado.
    servePlayed: pair(),
    serveWon: pair(),
    // Primeiro serviço: `total` são os pontos servidos por esse lado com
    // informação de serviço registada; `first` os que foram jogados com o
    // primeiro serviço dentro.
    serveTracked: pair(),
    firstIn: pair(),
    firstWon: pair(),
    secondWon: pair(),
  };

  for (const seeded of score.seed || []) {
    sets.push({
      games: [...seeded.games],
      tiebreak: seeded.tiebreak ? [...seeded.tiebreak] : null,
      closed: true,
      winner: seeded.games[0] > seeded.games[1] ? ME : OPP,
    });
  }

  const decider = match?.decider === 'super' ? 'super' : 'set';

  let current = newSet();
  let points = [0, 0];
  // Quando o set decisivo e um super tie-break, comeca ja em tie-break: nao
  // se jogam jogos nenhuns, joga-se um tie-break a 10 que vale o set.
  let tiebreak = isSuperDecider(sets.length, cfg, decider) ? [0, 0] : null;
  let serverOverride = null;
  let gamesPlayed = 0;

  const setsWon = () => [
    sets.filter((s) => s.winner === ME).length,
    sets.filter((s) => s.winner === OPP).length,
  ];

  const matchOver = () => cfg.setsToWin > 0 && Math.max(...setsWon()) >= cfg.setsToWin;

  const serverNow = () => {
    if (serverOverride !== null) return serverOverride;
    if (tiebreak) {
      const played = tiebreak[0] + tiebreak[1];
      // O primeiro ponto e servido por quem recebia; depois alterna de 2 em 2.
      const base = (score.firstServer + gamesPlayed) % 2;
      const shift = played === 0 ? 0 : Math.floor((played + 1) / 2) % 2;
      return (base + shift) % 2;
    }
    return (score.firstServer + gamesPlayed) % 2;
  };

  const closeSet = () => {
    current.closed = true;
    current.winner = current.games[0] > current.games[1] ? ME : OPP;
    current.super = Boolean(current.tiebreak) && current.games[0] + current.games[1] === 1;
    sets.push(current);
    current = newSet();
    points = [0, 0];
    tiebreak = isSuperDecider(sets.length, cfg, decider) ? [0, 0] : null;
  };

  const winGame = (side) => {
    const server = serverNow();
    analysis.serviceGames[server] += 1;
    analysis.gamesWon[side] += 1;
    if (server === side) analysis.holds[server] += 1;
    else analysis.breaks[side] += 1;
    current.games[side] += 1;
    gamesPlayed += 1;
    points = [0, 0];
    history.push({
      set: sets.length + 1,
      games: [...current.games],
      winner: side,
    });
    const setIndex = sets.length;
    if (current.games[0] === cfg.tiebreakAt && current.games[1] === cfg.tiebreakAt && cfg.finalSet !== 'none') {
      tiebreak = [0, 0];
      return;
    }
    if (setIsWon(current.games, cfg)) closeSet();
  };

  for (const event of score.log || []) {
    if (matchOver()) break;

    if (event.k === 'srv') {
      serverOverride = event.s === OPP ? OPP : ME;
      continue;
    }

    if (event.k === 'm') {
      // Set manual: fecha o set em curso com o resultado indicado.
      current.games = [Number(event.a) || 0, Number(event.b) || 0];
      current.tiebreak = Array.isArray(event.tb) ? [Number(event.tb[0]) || 0, Number(event.tb[1]) || 0] : null;
      gamesPlayed += current.games[0] + current.games[1];
      closeSet();
      continue;
    }

    if (event.k === 'g') {
      // Num tie-break contam-se pontos, nao jogos. Registos antigos feitos
      // ao jogo durante um tie-break fecham o set a favor desse lado, sem
      // inventar uma contagem de pontos que ninguem registou.
      if (tiebreak) {
        current.games[event.s] += 1;
        gamesPlayed += 1;
        history.push({ set: sets.length + 1, games: [...current.games], winner: event.s });
        closeSet();
      } else {
        winGame(event.s);
      }
      continue;
    }

    if (event.k === 'p') {
      const side = event.s === OPP ? OPP : ME;
      const loser = 1 - side;
      const server = serverNow();
      pointsWon[side] += 1;

      analysis.servePlayed[server] += 1;
      if (server === side) analysis.serveWon[server] += 1;

      // `sv` só existe quando o jogador registou o serviço: 1 ou 2.
      if (event.sv === 1 || event.sv === 2) {
        analysis.serveTracked[server] += 1;
        if (event.sv === 1) {
          analysis.firstIn[server] += 1;
          if (server === side) analysis.firstWon[server] += 1;
        } else if (server === side) {
          analysis.secondWon[server] += 1;
        }
      }

      if (event.g) {
        analysis.tagged += 1;
        if (event.g === 'winner') analysis.winners[side] += 1;
        else if (event.g === 'unforced') analysis.unforced[loser] += 1;
        else if (event.g === 'forced') analysis.forced[loser] += 1;
        else if (event.g === 'ace') analysis.aces[side] += 1;
        else if (event.g === 'double') analysis.doubles[loser] += 1;
      }

      serverOverride = null;

      if (tiebreak) {
        tiebreak[side] += 1;
        const target = tiebreakTargetFor(sets.length, cfg, decider);
        if (tiebreakWon(tiebreak, target)) {
          current.tiebreak = [...tiebreak];
          current.games[side] += 1;
          gamesPlayed += 1;
          history.push({ set: sets.length + 1, games: [...current.games], winner: side, tiebreak: [...tiebreak] });
          closeSet();
        }
        continue;
      }

      points[side] += 1;
      const [a, b] = points;
      if (Math.max(a, b) >= 4 && Math.abs(a - b) >= 2) winGame(side);
      continue;
    }
  }

  const won = setsWon();
  const complete = cfg.setsToWin > 0 && Math.max(...won) >= cfg.setsToWin;
  const winner = complete ? (won[0] > won[1] ? ME : OPP) : null;

  return {
    cfg,
    sets,
    current: complete ? null : current,
    points: complete ? [0, 0] : points,
    tiebreak: complete ? null : tiebreak,
    superDecider: !complete && isSuperDecider(sets.length, cfg, decider),
    tiebreakTarget: tiebreakTargetFor(sets.length, cfg, decider),
    setsWon: won,
    complete,
    winner,
    server: complete ? null : serverNow(),
    gamesPlayed,
    history,
    pointsWon,
    analysis,
    canUndo: (score.log || []).length > 0,
  };
}

/* -------------------------------------------------------------------------
   Mutacoes
   ------------------------------------------------------------------------- */

/**
 * Acrescenta um ponto.
 *
 * @param {object} match
 * @param {0|1} side quem ganhou o ponto
 * @param {string} [tag] como terminou: winner, unforced, forced, ace, double
 * @param {1|2} [serve] se o ponto foi jogado com primeiro ou segundo serviço
 * @returns {boolean} `true` se o evento foi aceite
 */
export function addPoint(match, side, tag, serve) {
  const state = derive(match);
  if (state.complete) return false;
  const event = { k: 'p', s: side };
  if (tag) event.g = tag;
  if (serve === 1 || serve === 2) event.sv = serve;
  match.score.log.push(event);
  return true;
}

/** Acrescenta um jogo inteiro (modo de registo ao jogo). */
export function addGame(match, side) {
  const state = derive(match);
  if (state.complete) return false;
  // Durante um tie-break a interface tem de registar pontos.
  if (state.tiebreak) return false;
  match.score.log.push({ k: 'g', s: side });
  return true;
}

/**
 * Introduz um set ja terminado.
 * @returns {{ ok: boolean, error?: string }}
 */
export function addManualSet(match, a, b, tiebreak) {
  const cfg = formatOf(match);
  const state = derive(match);
  if (state.complete) return { ok: false, error: 'O encontro já está concluído.' };
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
    return { ok: false, error: 'Introduz dois números de jogos.' };
  }
  const superSet = state.superDecider;
  if (!setIsWon([a, b], cfg, { super: superSet })) {
    return {
      ok: false,
      error: superSet
        ? 'O set decisivo é um super tie-break: regista-o como 1-0 ou 0-1.'
        : `Resultado de set inválido para o formato ${cfg.label.toLowerCase()}.`,
    };
  }
  match.score.log.push({ k: 'm', a, b, ...(tiebreak ? { tb: tiebreak } : {}) });
  return { ok: true };
}

/** Remove o ultimo evento registado. */
export function undo(match) {
  if (!match.score.log.length) return false;
  match.score.log.pop();
  return true;
}

/** Forca quem serve o proximo jogo. */
export function setServer(match, side) {
  match.score.log.push({ k: 'srv', s: side });
}

/* -------------------------------------------------------------------------
   Apresentacao
   ------------------------------------------------------------------------- */

/** Rotulo do jogo em curso: "40 - 30", "Iguais", "Vantagem" ou o tie-break. */
export function gameLabel(state, playerName = 'Tu', opponentName = 'Adversário') {
  if (state.complete) return { me: '—', opp: '—', note: 'Encontro concluído' };
  if (state.tiebreak) {
    return {
      me: String(state.tiebreak[0]),
      opp: String(state.tiebreak[1]),
      note: `Tie-break até ${state.tiebreakTarget}`,
    };
  }
  const [a, b] = state.points;
  if (a >= 3 && b >= 3) {
    if (a === b) return { me: '40', opp: '40', note: 'Iguais' };
    const leader = a > b ? playerName : opponentName;
    return {
      me: a > b ? 'AD' : '40',
      opp: b > a ? 'AD' : '40',
      note: `Vantagem ${leader}`,
    };
  }
  return { me: POINT_LABELS[a] ?? '40', opp: POINT_LABELS[b] ?? '40', note: '' };
}

/**
 * Situacoes de pressao no ponto seguinte: break point, set point, match point.
 * Devolve uma lista de descricoes curtas.
 */
export function pressure(state, playerName = 'Tu', opponentName = 'Adversário') {
  if (state.complete || !state.current) return [];
  const out = [];
  const names = [playerName, opponentName];

  const onePointFromGame = (side) => {
    if (state.tiebreak) {
      const target = state.tiebreakTarget;
      const mine = state.tiebreak[side];
      const theirs = state.tiebreak[1 - side];
      return mine + 1 >= target && mine + 1 - theirs >= 2;
    }
    const mine = state.points[side];
    const theirs = state.points[1 - side];
    return mine >= 3 && mine + 1 - theirs >= 2;
  };

  for (const side of [ME, OPP]) {
    if (!onePointFromGame(side)) continue;

    const games = [...state.current.games];
    games[side] += 1;
    const setWouldClose = state.tiebreak || setIsWon(games, state.cfg);
    const setsAfter = [...state.setsWon];
    if (setWouldClose) setsAfter[side] += 1;
    const matchWouldClose = state.cfg.setsToWin > 0 && setsAfter[side] >= state.cfg.setsToWin;

    if (matchWouldClose) out.push({ kind: 'match', side, text: `Match point ${names[side]}` });
    else if (setWouldClose) out.push({ kind: 'set', side, text: `Set point ${names[side]}` });
    else if (state.server !== null && state.server !== side) {
      out.push({ kind: 'break', side, text: `Break point ${names[side]}` });
    }
  }
  return out;
}

/**
 * Situacao do jogo em curso, ao nivel do jogo.
 *
 * Com registo ao jogo nao ha pontos, por isso break point e set point nao se
 * aplicam. O que se pode dizer — e importa dizer — e quando alguem esta a
 * servir para o set ou para o encontro.
 */
export function gameSituation(state, playerName = 'Tu', opponentName = 'Adversário') {
  if (state.complete || !state.current) return '';
  if (state.tiebreak) return `Tie-break até ${state.tiebreakTarget}`;

  const names = [playerName, opponentName];
  const server = state.server;
  if (server === null) return '';

  const games = [...state.current.games];
  games[server] += 1;
  if (!setIsWon(games, state.cfg)) {
    const [a, b] = state.current.games;
    if (a === state.cfg.tiebreakAt && b === state.cfg.tiebreakAt) return 'Tie-break a seguir';
    return '';
  }

  const setsAfter = [...state.setsWon];
  setsAfter[server] += 1;
  const closesMatch = state.cfg.setsToWin > 0 && setsAfter[server] >= state.cfg.setsToWin;
  return `${names[server]} serve para ${closesMatch ? 'o encontro' : 'o set'}`;
}

/** Um set ganho por super tie-break regista-se como um unico jogo. */
export function isSuperSet(set) {
  return Boolean(set?.tiebreak) && set.games[0] + set.games[1] === 1;
}

/** Marcador em texto: "6:4 · 3:2" (com tie-breaks em expoente). */
export function scoreline(match, { withCurrent = true } = {}) {
  const state = derive(match);
  const parts = state.sets.map((s) => {
    // Um super tie-break vale o set: mostra-se a contagem de pontos entre
    // parêntesis retos, como é convenção, em vez de um enganador 1:0.
    if (isSuperSet(s)) return `[${s.tiebreak[0]}:${s.tiebreak[1]}]`;
    const base = `${s.games[0]}:${s.games[1]}`;
    return s.tiebreak ? `${base}(${Math.min(...s.tiebreak)})` : base;
  });
  if (withCurrent && state.current && (state.current.games[0] || state.current.games[1] || state.tiebreak)) {
    parts.push(`${state.current.games[0]}:${state.current.games[1]}`);
  }
  return parts.join(' · ') || '0:0';
}

/** Marcador compacto para listas: "6–4, 6–2". */
export function compactScore(match) {
  const state = derive(match);
  const parts = state.sets.map((s) =>
    isSuperSet(s) ? `[${s.tiebreak[0]}–${s.tiebreak[1]}]` : `${s.games[0]}–${s.games[1]}`,
  );
  if (state.current && (state.current.games[0] || state.current.games[1])) {
    parts.push(`${state.current.games[0]}–${state.current.games[1]}`);
  }
  return parts.join(', ') || '—';
}

/**
 * Sequencia dos ultimos jogos do ponto de vista do jogador: "MMAM".
 * M = jogo meu, A = jogo do adversario.
 */
export function momentum(state, count = 4) {
  return state.history
    .slice(-count)
    .map((h) => (h.winner === ME ? 'M' : 'A'))
    .join('');
}

/* -------------------------------------------------------------------------
   Marcadores escritos a mao
   ------------------------------------------------------------------------- */

/**
 * Le um set escrito a mao.
 *
 * Aceita as tres formas em que um resultado se escreve:
 *   "6:4"      jogos
 *   "7:6(5)"   jogos, com os pontos do perdedor do tie-break entre parentesis
 *   "4:10"     num set decidido por super tie-break, os proprios pontos
 *
 * @param {string} text
 * @param {object} cfg formato do encontro
 * @param {{ super?: boolean }} [options] o set e um super tie-break decisivo
 * @returns {{ ok: boolean, games?: number[], tiebreak?: number[]|null, error?: string }}
 */
export function parseSetText(text, cfg, options = {}) {
  const clean = String(text || '').trim().replace(/^\[|\]$/g, '');
  const match = clean.match(/^(\d+)\s*[:–-]\s*(\d+)\s*(?:\((\d+)\))?$/);
  if (!match) return { ok: false, error: `"${clean}" não é um resultado de set.` };

  const a = Number(match[1]);
  const b = Number(match[2]);

  // Set decisivo jogado como super tie-break: os numeros sao pontos.
  if (options.super) {
    const target = 10;
    if (Math.max(a, b) < target || Math.abs(a - b) < 2) {
      return { ok: false, error: `O super tie-break vai a ${target} pontos com dois de diferença: ${a}:${b} não fecha.` };
    }
    return { ok: true, games: a > b ? [1, 0] : [0, 1], tiebreak: [a, b] };
  }

  if (!setIsWon([a, b], cfg)) {
    return { ok: false, error: `${a}:${b} não é um resultado de set possível neste formato.` };
  }

  // 7:6(5) — o numero entre parentesis sao os pontos de quem perdeu o tie-break.
  const decidedByTiebreak = Math.min(a, b) === cfg.tiebreakAt && Math.max(a, b) === cfg.tiebreakAt + 1;
  if (match[3] !== undefined) {
    if (!decidedByTiebreak) {
      return { ok: false, error: `${a}:${b} não foi decidido por tie-break, por isso não leva pontos entre parêntesis.` };
    }
    const loser = Number(match[3]);
    const winner = Math.max(cfg.tiebreakTo, loser + 2);
    return { ok: true, games: [a, b], tiebreak: a > b ? [winner, loser] : [loser, winner] };
  }

  return { ok: true, games: [a, b], tiebreak: null };
}

/**
 * Valida uma sequencia de sets introduzida a mao: nenhum set pode vir depois
 * do encontro ja estar decidido. Sem isto aceitava-se 6:3, 7:6, 4:10 num
 * melhor de 3 — e um encontro que ja tinha acabado dois sets antes.
 */
export function validateSetSequence(sets, cfg, decider = 'set') {
  if (!cfg.setsToWin || cfg.setsToWin <= 0) return { ok: true };
  const won = [0, 0];
  for (let index = 0; index < sets.length; index += 1) {
    if (Math.max(...won) >= cfg.setsToWin) {
      const lider = won[0] > won[1] ? 'Ganhaste' : 'Perdeste';
      return {
        ok: false,
        error:
          `${lider} os primeiros ${cfg.setsToWin} sets: o encontro acabou aí e o set ${index + 1} ` +
          'não pode existir. Confirma de quem são os jogos de cada set.',
      };
    }
    const set = sets[index];
    won[set.games[0] > set.games[1] ? ME : OPP] += 1;
  }
  const esperado = decidingSetIndex(cfg);
  if (decider === 'super' && sets.length > esperado + 1) {
    return { ok: false, error: `Sets a mais: o ${esperado + 1}.º é o decisivo.` };
  }
  return { ok: true };
}

/**
 * Escreve um set na mesma notacao que `parseSetText` le, para preencher
 * o campo de edicao com aquilo que o utilizador reconhece.
 */
export function formatSetText(set) {
  if (!set) return '';
  if (isSuperSet(set)) return `${set.tiebreak[0]}:${set.tiebreak[1]}`;
  const base = `${set.games[0]}:${set.games[1]}`;
  return set.tiebreak ? `${base}(${Math.min(...set.tiebreak)})` : base;
}
