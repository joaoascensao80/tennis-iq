/**
 * Agregacoes estatisticas sobre o historico de encontros.
 *
 * Nenhuma funcao aqui escreve estado. Todas recebem uma lista de encontros
 * ja filtrada e devolvem numeros prontos a apresentar.
 */

import { RESULTS, nameKey, OPPONENT_TRAITS } from './model.js';
import { derive, compactScore, ME } from './scoring.js';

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

/** Lista de adversarios com o respetivo confronto direto e perfil mais recente. */
export function opponents(matches) {
  const map = new Map();
  for (const match of matches) {
    const key = nameKey(match.opponent);
    if (!key) continue;
    if (!map.has(key)) map.set(key, { name: match.opponent, matches: [] });
    map.get(key).matches.push(match);
  }
  return [...map.values()]
    .map((entry) => {
      const sorted = [...entry.matches].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
      return {
        name: entry.name,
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
