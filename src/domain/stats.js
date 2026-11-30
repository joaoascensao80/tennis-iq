/**
 * Agregacoes estatisticas sobre o historico de encontros.
 *
 * Nenhuma funcao aqui escreve estado. Todas recebem uma lista de encontros
 * ja filtrada e devolvem numeros prontos a apresentar.
 */

import { RESULTS, nameKey, OPPONENT_TRAITS } from './model.js';
import { derive, compactScore, ME, OPP } from './scoring.js';

/** Vitorias, derrotas e taxa de vitoria de um conjunto de encontros. */
export function record(matches) {
  const wins = matches.filter((m) => m.result === RESULTS.WIN).length;
  const losses = matches.filter((m) => m.result === RESULTS.LOSS).length;
  const decided = wins + losses;
  return { wins, losses, decided, total: matches.length, rate: decided ? Math.round((wins / decided) * 100) : null };
}

/** Agrupa encontros por uma chave e devolve o registo de cada grupo. */
export function groupBy(matches, keyFn) {
  const groups = new Map();
  for (const match of matches) {
    const key = keyFn(match);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(match);
  }
  return [...groups.entries()]
    .map(([key, items]) => ({ key, items, ...record(items) }))
    .sort((a, b) => b.total - a.total);
}

/** Periodo do dia a partir da hora do encontro. */
export function timeBand(match) {
  const hour = Number(String(match.time || '').slice(0, 2));
  if (!Number.isFinite(hour)) return null;
  if (hour < 12) return 'Manhã';
  if (hour < 18) return 'Tarde';
  return 'Final do dia';
}

/** Sequencia atual de vitorias ou derrotas (do encontro mais recente para tras). */
export function streak(matches) {
  const decided = matches.filter((m) => m.result === RESULTS.WIN || m.result === RESULTS.LOSS);
  if (!decided.length) return null;
  const kind = decided[0].result;
  let count = 0;
  for (const match of decided) {
    if (match.result !== kind) break;
    count += 1;
  }
  return { kind, count };
}

/** Indicadores competitivos usados no painel de desempenho. */
export function competitiveIndicators(matches) {
  const last10 = record(matches.slice(0, 10));
  const current = streak(matches);

  let comebacks = 0;
  let collapses = 0;
  let tiebreaksWon = 0;
  let tiebreaksPlayed = 0;
  let decidingSets = 0;
  let decidingSetsWon = 0;

  for (const match of matches) {
    const state = derive(match);
    const first = state.sets[0];
    if (first && match.result === RESULTS.WIN && first.winner !== ME) comebacks += 1;
    if (first && match.result === RESULTS.LOSS && first.winner === ME) collapses += 1;

    for (const set of state.sets) {
      if (!set.tiebreak) continue;
      tiebreaksPlayed += 1;
      if (set.winner === ME) tiebreaksWon += 1;
    }

    if (state.sets.length >= 3) {
      decidingSets += 1;
      if (state.sets.at(-1).winner === ME) decidingSetsWon += 1;
    }
  }

  return {
    last10,
    streak: current,
    comebacks,
    collapses,
    tiebreaks: { won: tiebreaksWon, played: tiebreaksPlayed },
    decidingSets: { won: decidingSetsWon, played: decidingSets },
  };
}

/** Totais de jogos ganhos e perdidos em todos os encontros do conjunto. */
export function gameBalance(matches) {
  let won = 0;
  let lost = 0;
  for (const match of matches) {
    const state = derive(match);
    for (const set of state.sets) {
      won += set.games[0];
      lost += set.games[1];
    }
    if (state.current) {
      won += state.current.games[0];
      lost += state.current.games[1];
    }
  }
  return { won, lost, rate: won + lost ? Math.round((won / (won + lost)) * 100) : null };
}

/** Serie da taxa de vitoria acumulada, do encontro mais antigo para o mais recente. */
export function winRateSeries(matches) {
  const chronological = [...matches]
    .filter((m) => m.result === RESULTS.WIN || m.result === RESULTS.LOSS)
    .reverse();
  let wins = 0;
  return chronological.map((match, index) => {
    if (match.result === RESULTS.WIN) wins += 1;
    return { index, value: Math.round((wins / (index + 1)) * 100), match };
  });
}

/**
 * Média móvel da taxa de vitória.
 *
 * A série acumulada achata-se com o tempo e esconde a forma recente; a média
 * móvel mostra o estado atual. Devolve as duas, para o gráfico poder
 * sobrepô-las.
 */
export function movingWinRate(matches, window = 5) {
  const chronological = [...matches]
    .filter((m) => m.result === RESULTS.WIN || m.result === RESULTS.LOSS)
    .reverse();

  return chronological.map((match, index) => {
    const from = Math.max(0, index - window + 1);
    const slice = chronological.slice(from, index + 1);
    const wins = slice.filter((m) => m.result === RESULTS.WIN).length;
    return { index, value: Math.round((wins / slice.length) * 100), size: slice.length, match };
  });
}

/**
 * Recuperação de desvantagens e gestão de vantagens.
 *
 * Separa os encontros pelo que aconteceu no primeiro set e mede o que o
 * jogador fez a seguir — a diferença entre as duas taxas é mais informativa
 * do que qualquer das duas isoladamente.
 */
export function firstSetSplit(matches) {
  const afterLosing = [];
  const afterWinning = [];

  for (const match of matches) {
    if (match.result !== RESULTS.WIN && match.result !== RESULTS.LOSS) continue;
    const state = derive(match);
    if (state.sets.length < 2) continue;
    (state.sets[0].winner === ME ? afterWinning : afterLosing).push(match);
  }

  return {
    afterLosing: { ...record(afterLosing), matches: afterLosing },
    afterWinning: { ...record(afterWinning), matches: afterWinning },
  };
}

/**
 * Análise do jogo disputado.
 *
 * O registo normal é ao jogo, por isso a leitura principal é de jogos:
 * serviços mantidos, breaks conseguidos e sofridos. Isto deriva apenas de
 * quem servia cada jogo e de quem o ganhou — não precisa de pontos.
 *
 * A secção de pontos só existe para os encontros registados ponto a ponto,
 * que é um modo opcional. As percentagens vêm sempre com os números
 * absolutos ao lado: uma percentagem sem amostra engana mais do que informa.
 */
export function playStats(matches) {
  const zero = () => [0, 0];
  const total = {
    matches: 0,
    withGames: 0,
    withPoints: 0,
    serviceGames: zero(),
    holds: zero(),
    breaks: zero(),
    gamesWon: zero(),
    points: zero(),
    winners: zero(),
    unforced: zero(),
    forced: zero(),
    aces: zero(),
    doubles: zero(),
    servePlayed: zero(),
    serveWon: zero(),
    serveTracked: zero(),
    firstIn: zero(),
    firstWon: zero(),
    secondWon: zero(),
    tagged: 0,
  };

  for (const match of matches) {
    const state = derive(match);
    const a = state.analysis;
    total.matches += 1;

    const playedGames = a.serviceGames[0] + a.serviceGames[1];
    if (playedGames > 0) total.withGames += 1;
    if (state.pointsWon[0] || state.pointsWon[1]) total.withPoints += 1;
    total.tagged += a.tagged;

    for (let side = 0; side < 2; side += 1) {
      total.points[side] += state.pointsWon[side];
      for (const key of [
        'serviceGames', 'holds', 'breaks', 'gamesWon',
        'winners', 'unforced', 'forced', 'aces', 'doubles',
        'servePlayed', 'serveWon', 'serveTracked', 'firstIn', 'firstWon', 'secondWon',
      ]) {
        total[key][side] += a[key][side];
      }
    }
  }

  const rate = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : null);
  const secondPlayed = (side) => total.serveTracked[side] - total.firstIn[side];

  const perSide = (side) => ({
    // Jogos
    gamesWon: total.gamesWon[side],
    serviceGames: total.serviceGames[side],
    holds: total.holds[side],
    holdRate: rate(total.holds[side], total.serviceGames[side]),
    breaks: total.breaks[side],
    // Oportunidades de break são os jogos de serviço do outro lado.
    breakChances: total.serviceGames[1 - side],
    breakRate: rate(total.breaks[side], total.serviceGames[1 - side]),
    // Pontos (só com registo ponto a ponto)
    points: total.points[side],
    winners: total.winners[side],
    unforced: total.unforced[side],
    forced: total.forced[side],
    aces: total.aces[side],
    doubles: total.doubles[side],
    ratio: total.unforced[side] > 0 ? total.winners[side] / total.unforced[side] : null,
    servePoints: {
      played: total.servePlayed[side],
      won: total.serveWon[side],
      rate: rate(total.serveWon[side], total.servePlayed[side]),
    },
    firstServe: {
      tracked: total.serveTracked[side],
      in: total.firstIn[side],
      inRate: rate(total.firstIn[side], total.serveTracked[side]),
      won: total.firstWon[side],
      wonRate: rate(total.firstWon[side], total.firstIn[side]),
    },
    secondServe: {
      played: secondPlayed(side),
      won: total.secondWon[side],
      wonRate: rate(total.secondWon[side], secondPlayed(side)),
    },
  });

  const totalGames = total.gamesWon[0] + total.gamesWon[1];
  const totalPoints = total.points[0] + total.points[1];

  return {
    matches: total.matches,
    hasGames: total.withGames > 0,
    hasPoints: total.withPoints > 0,
    hasTags: total.tagged > 0,
    hasServeDetail: total.serveTracked[ME] > 0 || total.serveTracked[OPP] > 0,
    matchesWithGames: total.withGames,
    matchesWithPoints: total.withPoints,
    tagged: total.tagged,
    totalGames,
    totalPoints,
    gameRate: rate(total.gamesWon[ME], totalGames),
    pointRate: rate(total.points[ME], totalPoints),
    me: perSide(ME),
    opponent: perSide(OPP),
    returnPoints: {
      played: total.servePlayed[OPP],
      won: total.servePlayed[OPP] - total.serveWon[OPP],
      rate: rate(total.servePlayed[OPP] - total.serveWon[OPP], total.servePlayed[OPP]),
    },
  };
}

/** Lista de adversarios com o respetivo confronto direto e perfil mais recente. */
export function opponents(matches) {
  const map = new Map();
  for (const match of matches) {
    // O identificador permanente tem precedência: renomear um adversário não
    // parte o historico em dois.
    const key = match.opponentId || nameKey(match.opponent);
    if (!key) continue;
    if (!map.has(key)) map.set(key, { id: match.opponentId || '', name: match.opponent, matches: [] });
    map.get(key).matches.push(match);
  }
  return [...map.values()]
    .map((entry) => {
      const sorted = [...entry.matches].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
      return {
        id: entry.id,
        name: sorted[0]?.opponent || entry.name,
        key: nameKey(entry.name),
        matches: sorted,
        last: sorted[0],
        profile: sorted.find((m) => Object.keys(m.profile || {}).some((k) => m.profile[k]))?.profile || {},
        ...record(sorted),
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt'));
}

/**
 * Padroes detetados automaticamente, apresentados no historico.
 * Cada padrao so e emitido quando ha dados suficientes para o sustentar.
 */
export function patterns(matches) {
  const out = [];
  const base = record(matches);
  if (base.decided < 4) return out;

  const bySurface = groupBy(matches, (m) => m.surface).filter((g) => g.decided >= 3);
  if (bySurface.length >= 2) {
    const ranked = [...bySurface].sort((a, b) => b.rate - a.rate);
    const best = ranked[0];
    const worst = ranked.at(-1);
    if (best.rate - worst.rate >= 20) {
      out.push(`Melhor desempenho em ${best.key.toLowerCase()} (${best.rate}%) do que em ${worst.key.toLowerCase()} (${worst.rate}%).`);
    }
  }

  const byStyle = groupBy(matches, (m) => m.profile?.style).filter((g) => g.decided >= 3);
  for (const group of byStyle) {
    if (group.rate !== null && group.rate <= 40) {
      out.push(`Dificuldade contra adversários de estilo ${group.key.toLowerCase()} (${group.rate}% em ${group.decided}).`);
    }
  }

  const consistent = matches.filter((m) => m.profile?.cons === 'Alta');
  const consistentRecord = record(consistent);
  if (consistentRecord.decided >= 3 && consistentRecord.rate <= 40) {
    out.push(`Contra jogadores muito consistentes: ${consistentRecord.wins}V / ${consistentRecord.losses}D.`);
  }

  const indicators = competitiveIndicators(matches);
  if (indicators.tiebreaks.played >= 3) {
    out.push(`Tie-breaks: ${indicators.tiebreaks.won} de ${indicators.tiebreaks.played}.`);
  }
  if (indicators.decidingSets.played >= 3) {
    out.push(`Sets decisivos: ${indicators.decidingSets.won} de ${indicators.decidingSets.played}.`);
  }
  if (indicators.collapses >= 2) {
    out.push(`${indicators.collapses} derrotas depois de ganhar o primeiro set.`);
  }

  const last5 = record(matches.slice(0, 5));
  if (last5.decided >= 3) out.push(`Últimos ${last5.decided}: ${last5.wins}V / ${last5.losses}D.`);

  return out.slice(0, 5);
}

/** Taticas mais eficazes no historico, para o painel de desempenho. */
export function tacticEffectiveness(matches) {
  const out = {};
  for (const match of matches) {
    for (const [id, entry] of Object.entries(match.feedback || {})) {
      const value = typeof entry === 'string' ? entry : entry?.value;
      if (value !== 'Eficaz' && value !== 'Ineficaz') continue;
      const bucket = (out[id] ||= { id, effective: 0, ineffective: 0 });
      bucket[value === 'Eficaz' ? 'effective' : 'ineffective'] += 1;
    }
  }
  return Object.values(out)
    .map((b) => ({ ...b, total: b.effective + b.ineffective, rate: Math.round((b.effective / (b.effective + b.ineffective)) * 100) }))
    .filter((b) => b.total >= 2)
    .sort((a, b) => b.rate - a.rate || b.total - a.total);
}

/** Resumo textual de um encontro, usado em listas e exportacoes. */
export function summarize(match) {
  const traits = OPPONENT_TRAITS.filter((t) => match.profile?.[t.key])
    .map((t) => `${t.label}: ${match.profile[t.key]}`)
    .join(' · ');
  return { score: compactScore(match), traits };
}
