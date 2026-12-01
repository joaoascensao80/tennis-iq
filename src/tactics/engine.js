/**
 * Motor de decisao tatica.
 *
 * Responsabilidades, por ordem de execucao:
 *   1. construir o contexto (adversario, perfil proprio, piso, marcador, memoria);
 *   2. filtrar regras inexequiveis ou rejeitadas neste encontro;
 *   3. pontuar cada regra elegivel;
 *   4. resolver incompatibilidades e garantir diversidade;
 *   5. devolver um plano ordenado, com a justificacao de cada escolha.
 *
 * O motor nao sabe tenis. O conhecimento esta em rules.js; aqui esta apenas
 * a aritmetica da decisao. Os pesos estao reunidos em `WEIGHTS` para que
 * possam ser afinados e documentados num unico sitio.
 *
 * A documentacao completa das regras esta em TACTICAL_ENGINE.md.
 */

import { TACTICS, CAUTIONS, TACTIC_BY_ID, cuesFor } from './rules.js';
import { CORE_TRAITS, nameKey } from '../domain/model.js';
import { derive, momentum, pressure, ME } from '../domain/scoring.js';

export const WEIGHTS = {
  /** Decaimento por antiguidade na memoria por adversario (meia-vida ~4 encontros). */
  recency: 0.85,
  /** Observacoes necessarias para a memoria pesar a 100%. */
  confidenceAt: 3,
  /** Amplitude maxima do ajuste de memoria especifica do adversario. */
  memorySpan: 6,
  /** Peso relativo da memoria global (outros adversarios). */
  globalShare: 0.4,
  /** Bonus de uma tatica ja confirmada como eficaz neste encontro. */
  liveConfirmed: 15,
  /** Penalizacao por incompatibilidade parcial com uma regra melhor classificada. */
  softConflict: 2.5,
  /** Ajuste em momentos de pressao (break/set/match point). */
  pressureSafe: 2,
  pressureRisk: -2,
  /** Ajuste quando se perdem tres jogos seguidos. */
  diagnoseUntested: 2,
  /** Ajuste por desgaste a partir do 16.º jogo. */
  fatigue: 2,
  /** Minimo de caracteristicas avaliadas para o plano deixar de ser provisorio. */
  provisionalBelow: 4,
};

/** Taticas de baixo risco, privilegiadas em pontos importantes. */
const SAFE_TACTICS = new Set(['cross-deep', 'first-serve-pct', 'extend-rallies', 'return-deep-center', 'center-neutral']);
/** Taticas de risco elevado, despromovidas em pontos importantes. */
const RISKY_TACTICS = new Set(['change-line', 'come-to-net', 'vary-depth', 'take-time']);

/* -------------------------------------------------------------------------
   Contexto
   ------------------------------------------------------------------------- */

/**
 * Reune tudo o que o motor precisa de saber.
 *
 * @param {object} state  estado completo da aplicacao
 * @param {object|null} match  encontro em curso, ou `null` para avaliacao avulsa
 * @param {object} [overrides] permite avaliar um cenario sem encontro criado
 */
export function buildContext(state, match, overrides = {}) {
  // Sem encontro em curso pode estar a avaliar-se a ficha de um adversário
  // guardado, em vez do rascunho avulso.
  const profile = match ? match.profile : overrides.profile || state.draftProfile;
  const live = match ? derive(match) : null;

  return {
    opp: profile || {},
    own: state.own || {},
    surface: overrides.surface || match?.surface || state.draftContext?.surface || 'Terra batida',
    venue: overrides.venue || match?.venue || 'Outdoor',
    format: match?.format || 'bo3',
    opponentName: match?.opponent || overrides.opponentName || '',
    opponentId: match?.opponentId || overrides.opponentId || '',
    playerName: state.settings?.playerName || 'Tu',
    feedback: match?.feedback || {},
    live,
    momentum: live ? momentum(live, 3) : '',
    pressure: live ? pressure(live, state.settings?.playerName || 'Tu', match?.opponent || 'Adversário') : [],
    memory: buildMemory(state.matches, {
      id: match?.opponentId || overrides.opponentId || '',
      name: match?.opponent || overrides.opponentName || '',
    }),
  };
}

/**
 * Memoria de eficacia.
 *
 * Para cada tatica recolhe as avaliacoes explicitas guardadas em encontros
 * anteriores, ponderadas por recencia. Devolve dois conjuntos: o especifico
 * deste adversario e o global.
 */
export function buildMemory(matches = [], opponent = '') {
  // Aceita o identificador permanente, o nome, ou ambos. O identificador tem
  // precedencia: renomear um adversario nao parte a memoria.
  const ref = typeof opponent === 'string' ? { id: '', name: opponent } : opponent || {};
  const key = nameKey(ref.name || '');
  const sameOpponent = (m) => (ref.id && m.opponentId ? m.opponentId === ref.id : key && nameKey(m.opponent) === key);
  const sorted = [...matches].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

  const collect = (subset) => {
    const out = {};
    subset.forEach((match, index) => {
      const weight = WEIGHTS.recency ** index;
      for (const [id, entry] of Object.entries(match.feedback || {})) {
        const value = typeof entry === 'string' ? entry : entry?.value;
        if (value !== 'Eficaz' && value !== 'Ineficaz') continue;
        const bucket = (out[id] ||= { effective: 0, ineffective: 0, weighted: 0, weight: 0, n: 0 });
        bucket.n += 1;
        bucket.weight += weight;
        bucket.weighted += weight * (value === 'Eficaz' ? 1 : -1);
        bucket[value === 'Eficaz' ? 'effective' : 'ineffective'] += 1;
      }
    });
    for (const bucket of Object.values(out)) {
      bucket.balance = bucket.weight ? bucket.weighted / bucket.weight : 0;
      bucket.confidence = Math.min(1, bucket.n / WEIGHTS.confidenceAt);
    }
    return out;
  };

  return {
    opponent: collect(ref.id || key ? sorted.filter(sameOpponent) : []),
    global: collect(sorted),
  };
}

/** Quantas caracteristicas nucleares do adversario estao avaliadas. */
export function completeness(ctx) {
  const rated = CORE_TRAITS.filter((key) => ctx.opp?.[key]).length;
  return {
    rated,
    total: CORE_TRAITS.length,
    provisional: rated < WEIGHTS.provisionalBelow,
    label:
      rated < WEIGHTS.provisionalBelow
        ? 'Plano provisório: confirma em campo'
        : rated < CORE_TRAITS.length
          ? 'Plano adaptado às observações'
          : 'Plano completo',
  };
}

/* -------------------------------------------------------------------------
   Pontuacao
   ------------------------------------------------------------------------- */

function feedbackValue(entry) {
  return typeof entry === 'string' ? entry : entry?.value || '';
}

/**
 * Distingue uma observacao isolada de uma tendencia recorrente.
 *
 * Com uma ou duas avaliacoes ha indicio, nao padrao: a aplicacao di-lo em vez
 * de apresentar as duas situacoes com o mesmo peso visual. A partir de tres
 * avaliacoes concordantes, a memoria pesa a 100% e fala-se em tendencia.
 */
export function evidenceLevel(bucket) {
  if (!bucket || !bucket.n) return { kind: 'none', label: 'Sem histórico', n: 0 };
  const agreement = Math.abs(bucket.balance);
  if (bucket.n < WEIGHTS.confidenceAt) {
    return { kind: 'isolated', label: `Observação isolada (${bucket.n})`, n: bucket.n };
  }
  if (agreement < 0.34) {
    return { kind: 'mixed', label: `Resultados mistos (${bucket.n})`, n: bucket.n };
  }
  return {
    kind: 'trend',
    label: `${bucket.balance > 0 ? 'Tendência favorável' : 'Tendência desfavorável'} (${bucket.n})`,
    n: bucket.n,
  };
}

function memoryBonus(bucket, share = 1) {
  if (!bucket || !bucket.n) return 0;
  return WEIGHTS.memorySpan * bucket.balance * bucket.confidence * share;
}

function stateModifier(tactic, ctx) {
  let delta = 0;
  const notes = [];

  if (ctx.pressure?.length) {
    if (SAFE_TACTICS.has(tactic.id)) {
      delta += WEIGHTS.pressureSafe;
      notes.push('ponto importante: opção de baixo risco');
    } else if (RISKY_TACTICS.has(tactic.id)) {
      delta += WEIGHTS.pressureRisk;
      notes.push('ponto importante: opção de risco despromovida');
    }
  }

  if (ctx.momentum === 'AAA' && !feedbackValue(ctx.feedback[tactic.id])) {
    delta += WEIGHTS.diagnoseUntested;
    notes.push('três jogos perdidos: alternativa ainda por testar');
  }

  if (ctx.live && ctx.live.gamesPlayed >= 16) {
    const stamina = ctx.own?.stamina;
    if (tactic.id === 'extend-rallies') {
      if (stamina === 'Alta') {
        delta += WEIGHTS.fatigue;
        notes.push('encontro longo e boa resistência');
      } else if (stamina === 'Baixa') {
        delta -= WEIGHTS.fatigue;
        notes.push('encontro longo e resistência baixa');
      }
    }
    if (tactic.id === 'serve-plus-one' && stamina === 'Baixa') {
      delta += 1;
      notes.push('encontro longo: encurtar pontos');
    }
  }

  return { delta, notes };
}

/**
 * Avalia todas as regras e devolve-as ordenadas por prioridade.
 * Cada entrada inclui a decomposicao da pontuacao, para a interface poder
 * explicar porque e que a tatica esta onde esta.
 */
export function rank(ctx) {
  const evaluated = TACTICS.map((tactic) => {
    const base = tactic.base(ctx) || 0;
    const blockedBy = tactic.requires(ctx);
    const live = feedbackValue(ctx.feedback[tactic.id]);
    const oppMemory = ctx.memory.opponent[tactic.id];
    const globalMemory = ctx.memory.global[tactic.id];

    const surfaceMod = tactic.surface?.[ctx.surface] || 0;
    const venueMod = tactic.venue?.[ctx.venue] || 0;
    const { delta: stateMod, notes: stateNotes } = stateModifier(tactic, ctx);
    const memoryMod = memoryBonus(oppMemory);
    const globalMod = memoryBonus(globalMemory, WEIGHTS.globalShare);
    const liveMod = live === 'Eficaz' ? WEIGHTS.liveConfirmed : 0;

    const excluded = Boolean(blockedBy) || live === 'Ineficaz' || base === 0;
    const reason = blockedBy
      ? blockedBy
      : live === 'Ineficaz'
        ? 'Marcada como ineficaz neste encontro.'
        : base === 0
          ? 'Nenhuma condição de aplicação acionada.'
          : null;

    return {
      ...tactic,
      cues: cuesFor(tactic, ctx),
      evidence: evidenceLevel(oppMemory),
      base,
      surfaceMod,
      venueMod,
      stateMod,
      stateNotes,
      memoryMod,
      globalMod,
      liveMod,
      live,
      memory: oppMemory || { effective: 0, ineffective: 0, n: 0 },
      penalty: 0,
      excluded,
      reason,
      score: base + surfaceMod + venueMod + stateMod + memoryMod + globalMod + liveMod,
      trigger: base > 0 ? tactic.why(ctx) : '',
    };
  });

  return evaluated.sort((a, b) => b.score - a.score);
}

/**
 * Constroi o plano: as `size` taticas que entram realmente em campo.
 *
 * Regras de selecao, por esta ordem:
 *   - taticas excluidas nunca entram;
 *   - uma incompatibilidade absoluta elimina a regra pior classificada;
 *   - uma incompatibilidade parcial penaliza a regra pior classificada;
 *   - no maximo uma tatica por familia, para que o plano tenha ideias
 *     distintas em vez de tres variantes da mesma;
 *   - se faltarem lugares, a restricao de familia e levantada.
 */
export function buildPlan(ctx, size = 3) {
  const ordered = rank(ctx);
  const eligible = ordered.filter((t) => !t.excluded);
  const chosen = [];
  const blockedHard = new Set();
  const usedFamilies = new Set();
  const dropped = [];

  const consider = (tactic, { allowFamilyRepeat = false } = {}) => {
    if (chosen.length >= size) return;
    if (chosen.some((c) => c.id === tactic.id)) return;
    if (blockedHard.has(tactic.id)) return;
    if (!allowFamilyRepeat && usedFamilies.has(tactic.family)) return;

    // Incompatibilidade parcial: penaliza, nao elimina.
    const softWith = chosen.filter((c) => c.soft?.includes(tactic.id) || tactic.soft?.includes(c.id));
    if (softWith.length) {
      tactic.penalty = WEIGHTS.softConflict * softWith.length;
      tactic.score -= tactic.penalty;
      tactic.softWith = softWith.map((c) => c.title);
      // Reavalia: se cair abaixo da proxima candidata, trata-se na passagem seguinte.
      const better = eligible.find(
        (other) =>
          other !== tactic &&
          !chosen.includes(other) &&
          !blockedHard.has(other.id) &&
          other.score > tactic.score &&
          (allowFamilyRepeat || !usedFamilies.has(other.family)),
      );
      if (better) return;
    }

    chosen.push(tactic);
    usedFamilies.add(tactic.family);
    for (const id of tactic.hard || []) {
      if (TACTIC_BY_ID[id]) {
        blockedHard.add(id);
        dropped.push({ id, because: tactic.title, kind: 'incompatível' });
      }
    }
  };

  for (const tactic of eligible) consider(tactic);
  // Segunda passagem: completa o plano levantando a restricao de familia.
  for (const tactic of eligible) consider(tactic, { allowFamilyRepeat: true });

  return {
    plan: chosen,
    alternatives: eligible.filter((t) => !chosen.includes(t)).slice(0, 4),
    excluded: ordered.filter((t) => t.excluded && t.reason && t.base > 0),
    dropped,
    completeness: completeness(ctx),
    cautions: activeCautions(ctx),
    positioning: positioning(ctx),
  };
}

/** Avisos aplicaveis ao contexto atual. */
export function activeCautions(ctx) {
  return CAUTIONS.filter((caution) => caution.when(ctx)).map(({ id, text }) => ({ id, text }));
}

/** Indicacao de posicionamento base, derivada do perfil do adversario. */
export function positioning(ctx) {
  const { opp } = ctx;
  if (opp.style === 'Agressivo' || opp.serve === 'Forte') {
    return 'Começa com margem atrás da linha de fundo e ajusta ao ritmo da bola. Recupera sempre para o centro dos ângulos possíveis.';
  }
  if (opp.style === 'Defensivo') {
    return 'Joga perto da linha de fundo e entra no campo assim que receberes uma bola curta. Não esperes pelo erro dele.';
  }
  return 'Posição neutra junto à linha de fundo, ajustada à profundidade da bola. Recupera para o centro dos ângulos possíveis.';
}

/* -------------------------------------------------------------------------
   Avaliacao de eficacia
   ------------------------------------------------------------------------- */

/**
 * Sinal implicito de eficacia: o saldo de jogos desde que a tatica foi
 * adotada. Complementa — nao substitui — a avaliacao explicita.
 *
 * @returns {{won:number, lost:number, ratio:number, suggestion:string}|null}
 */
export function efficacySignal(match, tacticId) {
  if (!match) return null;
  const entry = match.feedback?.[tacticId];
  const since = typeof entry === 'object' && Number.isFinite(entry?.atGame) ? entry.atGame : 0;
  const state = derive(match);
  const games = state.history.slice(since);
  if (games.length < 2) return null;

  const won = games.filter((g) => g.winner === ME).length;
  const lost = games.length - won;
  const ratio = won / games.length;
  return {
    won,
    lost,
    ratio,
    suggestion: ratio >= 0.6 ? 'Eficaz' : ratio <= 0.4 ? 'Ineficaz' : 'Inconclusivo',
  };
}

/**
 * Decisao sugerida numa revisao durante o encontro.
 * Mapeia a causa declarada e a eficacia percebida numa accao concreta.
 */
export function decideRevision({ cause, efficacy }, plan) {
  if (cause === 'Erros próprios') {
    return {
      decision: 'Corrigir a execução',
      detail: 'Aumenta a margem sobre a rede e reduz a intensidade uma marcha. O plano mantém-se.',
    };
  }
  if (cause === 'Movimentação') {
    return {
      decision: 'Corrigir a posição',
      detail: 'Split step quando ele bate e recuperação para o centro dos ângulos após cada pancada.',
    };
  }
  if (cause === 'O adversário mudou') {
    return {
      decision: 'Reavaliar o perfil',
      detail: 'Atualiza as características na avaliação: o plano é recalculado com os novos dados.',
    };
  }
  if (cause === 'Condições (vento, luz, piso)') {
    return {
      decision: 'Adaptar às condições',
      detail: 'Mais margem, mais rotação e alvos mais interiores. Serve com percentagem.',
    };
  }
  if (efficacy === 'Não') {
    const next = plan?.[1] || plan?.[0];
    return {
      decision: 'Testar a alternativa',
      detail: next ? `Passa a ${next.title.toLowerCase()}: ${next.summary}` : 'Varia a profundidade e observa a reação.',
    };
  }
  if (efficacy === 'Parcialmente') {
    return {
      decision: 'Manter e insistir',
      detail: plan?.[0] ? `Mantém ${plan[0].title.toLowerCase()} e melhora a execução antes de mudar de ideia.` : 'Mantém o padrão e melhora a execução.',
    };
  }
  return {
    decision: 'Manter e observar',
    detail: plan?.[0] ? `${plan[0].title} está a resultar. Consolida e não mudes sem motivo.` : 'Mantém o padrão atual.',
  };
}

/**
 * Leitura do encontro em curso: o que dizer ao jogador agora.
 */
export function liveReading(ctx) {
  const notes = [];
  if (!ctx.live) return notes;

  if (ctx.momentum === 'AAA') {
    notes.push({
      tone: 'warn',
      text: 'Três jogos perdidos seguidos. Antes de mudar de plano, identifica a causa: erro próprio, posição ou o que ele está a fazer melhor.',
    });
  } else if (ctx.momentum === 'MMM') {
    notes.push({ tone: 'good', text: 'Três jogos ganhos seguidos. Consolida o padrão e não procures variar sem necessidade.' });
  }

  for (const item of ctx.pressure) {
    notes.push({
      tone: item.kind === 'match' ? 'warn' : 'info',
      text: `${item.text}. Primeira bola em campo, alvo com margem, padrão conhecido.`,
    });
  }

  const sets = ctx.live.setsWon;
  if (ctx.live.sets.length === 1 && sets[1] > sets[0]) {
    notes.push({ tone: 'info', text: 'Primeiro set perdido. Muda uma variável de cada vez e dá-lhe dois jogos para avaliar.' });
  }

  return notes;
}
