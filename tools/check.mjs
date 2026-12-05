#!/usr/bin/env node
/**
 * Verificacao do nucleo sem navegador: marcador e motor tatico.
 *
 *   npm run check
 *
 * So importa modulos de dominio e de taticas, que nao dependem do DOM.
 * Falha com codigo de saida 1 se alguma asserção não se verificar.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  createMatch,
  normalizeMatch,
  normalizeState,
  validateBackup,
  mergeStates,
  resultFor,
  ensureOpponent,
  FORMATS,
} from '../src/domain/model.js';
import {
  derive,
  addPoint,
  addGame,
  addManualSet,
  undo,
  gameLabel,
  pressure,
  compactScore,
  setIsWon,
  isPlausibleSetScore,
  parseSetText,
  formatSetText,
  formatOf,
  decidingSetIndex,
  validateSetSequence,
  scoreline,
  ME,
  OPP,
} from '../src/domain/scoring.js';
import {
  buildContext,
  buildPlan,
  rank,
  buildMemory,
  decideRevision,
  evidenceLevel,
} from '../src/tactics/engine.js';
import { TACTICS, CAUTIONS, serveCue } from '../src/tactics/rules.js';
import {
  record,
  opponents,
  patterns,
  competitiveIndicators,
  movingWinRate,
  firstSetSplit,
  playStats,
} from '../src/domain/stats.js';
import { demoMatches } from '../src/domain/demo.js';

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failures.push({ name, error });
  }
}

const context = {
  opponent: 'Pedro Martins',
  competition: 'Amigável',
  date: '2026-01-20',
  time: '10:00',
  surface: 'Terra batida',
  venue: 'Outdoor',
  format: 'bo3',
};

const newMatch = (overrides = {}) => createMatch({ ...context, ...overrides });

/** Versão local de nameKey, para não importar detalhes internos. */
const nameKeyLike = (value) =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

/** Dá `count` pontos consecutivos a `side`. */
function points(match, side, count) {
  for (let i = 0; i < count; i += 1) addPoint(match, side);
}

/** Dá um jogo inteiro a `side` em modo ponto a ponto. */
function winGame(match, side) {
  points(match, side, 4);
}

/* --- Marcador ------------------------------------------------------------- */

test('um jogo em branco precisa de quatro pontos', () => {
  const match = newMatch();
  points(match, ME, 3);
  assert.equal(derive(match).current.games[ME], 0, 'ainda não devia haver jogo ganho');
  addPoint(match, ME);
  assert.equal(derive(match).current.games[ME], 1);
});

test('vantagem e iguais resolvem-se corretamente', () => {
  const match = newMatch();
  points(match, ME, 3);
  points(match, OPP, 3);
  assert.equal(gameLabel(derive(match)).note, 'Iguais');
  addPoint(match, ME);
  assert.match(gameLabel(derive(match)).note, /^Vantagem/);
  addPoint(match, OPP);
  assert.equal(gameLabel(derive(match)).note, 'Iguais', 'voltar a iguais depois de perder a vantagem');
  points(match, ME, 2);
  assert.equal(derive(match).current.games[ME], 1);
});

test('seis jogos seguidos fecham o set a 6-0', () => {
  const match = newMatch();
  for (let i = 0; i < 6; i += 1) winGame(match, ME);
  const state = derive(match);
  assert.equal(state.sets.length, 1);
  assert.deepEqual(state.sets[0].games, [6, 0]);
});

test('um set fecha a 6-4', () => {
  const match = newMatch();
  for (let i = 0; i < 4; i += 1) {
    winGame(match, ME);
    winGame(match, OPP);
  }
  winGame(match, ME);
  winGame(match, ME);
  const state = derive(match);
  assert.equal(state.sets.length, 1);
  assert.deepEqual(state.sets[0].games, [6, 4]);
  assert.equal(state.sets[0].winner, ME);
});

test('5-5 não fecha o set; 7-5 fecha', () => {
  const match = newMatch();
  for (let i = 0; i < 5; i += 1) {
    winGame(match, ME);
    winGame(match, OPP);
  }
  assert.equal(derive(match).sets.length, 0, '5-5 não fecha');
  winGame(match, ME);
  assert.equal(derive(match).sets.length, 0, '6-5 não fecha');
  winGame(match, ME);
  assert.deepEqual(derive(match).sets[0].games, [7, 5]);
});

test('6-6 abre tie-break e fecha a 7 com dois de diferença', () => {
  const match = newMatch();
  for (let i = 0; i < 6; i += 1) {
    winGame(match, ME);
    winGame(match, OPP);
  }
  let state = derive(match);
  assert.ok(state.tiebreak, 'devia estar em tie-break');
  assert.equal(state.tiebreakTarget, 7);

  points(match, ME, 6);
  points(match, OPP, 6);
  state = derive(match);
  assert.deepEqual(state.tiebreak, [6, 6], 'tie-break continua empatado');
  points(match, ME, 1);
  assert.equal(derive(match).tiebreak[ME], 7, 'ainda não há dois de diferença');
  points(match, ME, 1);
  state = derive(match);
  assert.equal(state.sets.length, 1);
  assert.deepEqual(state.sets[0].games, [7, 6]);
  assert.deepEqual(state.sets[0].tiebreak, [8, 6]);
});

test('o set decisivo pode ser um super tie-break, no lugar do set', () => {
  const match = newMatch({ decider: 'super' });
  addManualSet(match, 6, 4);
  addManualSet(match, 4, 6);

  let state = derive(match);
  assert.ok(state.tiebreak, 'o decisivo começa já em tie-break, sem se jogarem jogos');
  assert.equal(state.superDecider, true);
  assert.equal(state.tiebreakTarget, 10);

  points(match, ME, 10);
  state = derive(match);
  assert.equal(state.complete, true);
  assert.equal(state.winner, ME);
  assert.deepEqual(state.sets[2].games, [1, 0], 'vale um set e regista-se 1-0');
  assert.deepEqual(state.sets[2].tiebreak, [10, 0]);
  assert.match(compactScore(match), /\[10–0\]$/, 'mostra-se entre parêntesis retos');
});

test('no melhor de 5 o super tie-break é o quinto set', () => {
  const match = newMatch({ format: 'bo5', decider: 'super' });
  addManualSet(match, 6, 0);
  addManualSet(match, 0, 6);
  assert.equal(derive(match).superDecider, false, 'o terceiro set ainda é um set normal');
  addManualSet(match, 6, 0);
  addManualSet(match, 0, 6);
  const state = derive(match);
  assert.equal(state.superDecider, true);
  assert.equal(state.tiebreakTarget, 10);
});

test('o set decisivo normal continua a ser um set', () => {
  const match = newMatch({ decider: 'set' });
  addManualSet(match, 6, 4);
  addManualSet(match, 4, 6);
  const state = derive(match);
  assert.equal(state.superDecider, false);
  assert.equal(state.tiebreak, null);
  assert.equal(state.tiebreakTarget, 7);
});

test('o super tie-break só aceita 1-0 como resultado de set', () => {
  const match = newMatch({ decider: 'super' });
  addManualSet(match, 6, 4);
  addManualSet(match, 4, 6);
  const bad = addManualSet(match, 6, 4);
  assert.equal(bad.ok, false);
  assert.match(bad.error, /super tie-break/i);
  assert.equal(addManualSet(match, 1, 0).ok, true);
});

test('no registo ao jogo, o 6-6 abre o tie-break e passa a contar pontos', () => {
  const match = newMatch();
  for (let i = 0; i < 6; i += 1) {
    addGame(match, ME);
    addGame(match, OPP);
  }
  const state = derive(match);
  assert.deepEqual(state.current.games, [6, 6]);
  assert.ok(state.tiebreak, 'a 6-6 tem de haver tie-break');
  assert.equal(addGame(match, ME), false, 'em tie-break nao se registam jogos');
  assert.deepEqual(derive(match).current.games, [6, 6], 'o marcador nao se mexeu');

  for (let i = 0; i < 7; i += 1) addPoint(match, ME);
  const done = derive(match);
  assert.deepEqual(done.sets[0].games, [7, 6]);
  assert.deepEqual(done.sets[0].tiebreak, [7, 0]);
});

test('um super tie-break decisivo nao fecha aos seis pontos', () => {
  const match = newMatch({ decider: 'super' });
  addManualSet(match, 6, 4);
  addManualSet(match, 4, 6);
  assert.equal(derive(match).superDecider, true);
  assert.equal(addGame(match, ME), false, 'no super tie-break nao ha jogos');

  for (let i = 0; i < 6; i += 1) addPoint(match, ME);
  for (let i = 0; i < 2; i += 1) addPoint(match, OPP);
  const mid = derive(match);
  assert.equal(mid.complete, false, '6:2 no super tie-break nao acaba o encontro');
  assert.deepEqual(mid.tiebreak, [6, 2]);

  for (let i = 0; i < 4; i += 1) addPoint(match, ME);
  const end = derive(match);
  assert.equal(end.complete, true);
  assert.deepEqual(end.sets[2].tiebreak, [10, 2]);
  assert.deepEqual(end.sets[2].games, [1, 0]);
});

test('registos antigos feitos ao jogo durante um tie-break fecham o set sem inventar pontos', () => {
  const match = newMatch();
  for (let i = 0; i < 6; i += 1) {
    addGame(match, ME);
    addGame(match, OPP);
  }
  match.score.log.push({ k: 'g', s: ME });
  const state = derive(match);
  assert.deepEqual(state.sets[0].games, [7, 6]);
  assert.equal(state.sets[0].tiebreak, null, 'nao se inventa uma contagem de pontos');
  assert.equal(state.sets[0].winner, ME);
});

test('parseSetText le jogos, tie-breaks e super tie-breaks', () => {
  const cfg = formatOf({ format: 'bo3' });

  assert.deepEqual(parseSetText('6:4', cfg), { ok: true, games: [6, 4], tiebreak: null });
  assert.deepEqual(parseSetText(' 3-6 ', cfg), { ok: true, games: [3, 6], tiebreak: null });

  const tb = parseSetText('7:6(5)', cfg);
  assert.deepEqual(tb.games, [7, 6]);
  assert.deepEqual(tb.tiebreak, [7, 5]);

  const longo = parseSetText('6:7(8)', cfg);
  assert.deepEqual(longo.tiebreak, [8, 10], 'a 8 do perdedor corresponde 10 do vencedor');

  const sup = parseSetText('4:10', cfg, { super: true });
  assert.deepEqual(sup.games, [0, 1]);
  assert.deepEqual(sup.tiebreak, [4, 10]);

  assert.equal(parseSetText('7:0', cfg).ok, false, '7:0 nao e um set');
  assert.equal(parseSetText('6:4(3)', cfg).ok, false, 'um 6:4 nao foi ao tie-break');
  assert.equal(parseSetText('6:3', cfg, { super: true }).ok, false, 'o super tie-break conta pontos');
  assert.equal(parseSetText('10:9', cfg, { super: true }).ok, false, 'faltam dois de diferenca');
  assert.equal(parseSetText('', cfg).ok, false);
});

test('formatSetText escreve o que parseSetText volta a ler', () => {
  const cfg = formatOf({ format: 'bo3' });
  for (const texto of ['6:4', '7:5', '7:6(5)', '2:6']) {
    const lido = parseSetText(texto, cfg);
    assert.equal(lido.ok, true, `${texto} devia ser aceite`);
    assert.equal(formatSetText({ games: lido.games, tiebreak: lido.tiebreak }), texto);
  }
  const sup = parseSetText('4:10', cfg, { super: true });
  assert.equal(formatSetText({ games: sup.games, tiebreak: sup.tiebreak }), '4:10');
});

test('um encontro com set decisivo em super tie-break le-se todo de uma vez', () => {
  const cfg = formatOf({ format: 'bo3' });
  const superIndex = decidingSetIndex(cfg);
  assert.equal(superIndex, 2, 'no melhor de 3 o decisivo e o terceiro set');

  const seed = '6:3; 6:7(4); 4:10'
    .split(/[,;]/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk, index) => {
      const lido = parseSetText(chunk, cfg, { super: index === superIndex });
      assert.equal(lido.ok, true, `${chunk} devia ser aceite: ${lido.error || ''}`);
      return { games: lido.games, tiebreak: lido.tiebreak };
    });

  assert.equal(validateSetSequence(seed, cfg, 'super').ok, true);

  const match = normalizeMatch({
    ...context,
    format: 'bo3',
    decider: 'super',
    ending: 'normal',
    score: { seed, log: [], firstServer: ME },
  });
  const state = derive(match);
  assert.equal(state.complete, true);
  assert.equal(state.winner, OPP, 'perdeu o super tie-break, perdeu o encontro');
  assert.deepEqual(state.setsWon, [1, 2]);
  assert.equal(resultFor('normal', state), 'D');
  assert.ok(scoreline(match).includes('4:10'), 'o marcador mostra o super tie-break');
});

test('nao se aceita um set depois do encontro estar decidido', () => {
  const cfg = formatOf({ format: 'bo3' });
  const seed = [
    { games: [6, 3], tiebreak: null },
    { games: [7, 6], tiebreak: [7, 5] },
    { games: [0, 1], tiebreak: [4, 10] },
  ];
  const outcome = validateSetSequence(seed, cfg, 'super');
  assert.equal(outcome.ok, false, '2-0 no melhor de 3 nao leva terceiro set');
  assert.match(outcome.error, /set 3/);

  assert.equal(
    validateSetSequence([{ games: [6, 3], tiebreak: null }], cfg, 'super').ok,
    true,
    'um encontro por acabar e valido',
  );
  assert.equal(validateSetSequence(seed, formatOf({ format: 'training' })).ok, true, 'o treino nao tem limite');
});

test('o formato antigo com super tie-break é convertido', () => {
  const match = normalizeMatch({ ...context, format: 'bo3super' });
  assert.equal(match.format, 'bo3');
  assert.equal(match.decider, 'super');
  assert.equal(normalizeMatch({ ...context }).decider, 'set', 'o normal é set decisivo normal');
});

test('o encontro termina ao fim de dois sets', () => {
  const match = newMatch();
  addManualSet(match, 6, 4);
  addManualSet(match, 6, 2);
  const state = derive(match);
  assert.equal(state.complete, true);
  assert.equal(state.winner, ME);
  assert.equal(addPoint(match, OPP), false, 'não aceita pontos depois do fim');
});

test('sets manuais inválidos são recusados', () => {
  const match = newMatch();
  assert.equal(addManualSet(match, 6, 5).ok, false, '6-5 não é um set completo');
  assert.equal(addManualSet(match, 4, 4).ok, false);
  assert.equal(addManualSet(match, 7, 6).ok, true);
});

test('desfazer repõe exatamente o estado anterior', () => {
  const match = newMatch();
  points(match, ME, 3);
  const before = JSON.stringify(derive(match).points);
  addPoint(match, OPP);
  undo(match);
  assert.equal(JSON.stringify(derive(match).points), before);
});

test('o serviço alterna a cada jogo', () => {
  const match = newMatch();
  assert.equal(derive(match).server, ME, 'serve quem foi indicado no arranque');
  winGame(match, ME);
  assert.equal(derive(match).server, OPP);
  winGame(match, OPP);
  assert.equal(derive(match).server, ME);
});

test('break point é detetado apenas ao serviço do adversário', () => {
  const match = newMatch();
  winGame(match, ME); // passa o serviço ao adversário
  points(match, ME, 3);
  const moments = pressure(derive(match), 'Eu', 'Ele');
  assert.ok(moments.some((m) => m.kind === 'break'), 'devia haver break point');
});

test('set point e match point são anunciados', () => {
  const match = newMatch();
  addManualSet(match, 6, 0);
  for (let i = 0; i < 5; i += 1) winGame(match, ME);
  points(match, ME, 3);
  const moments = pressure(derive(match), 'Eu', 'Ele');
  assert.ok(moments.some((m) => m.kind === 'match'), 'com um set feito, é match point');
});

test('modo jogo a jogo também fecha sets', () => {
  const match = newMatch();
  for (let i = 0; i < 3; i += 1) {
    addGame(match, ME);
    addGame(match, OPP);
  }
  for (let i = 0; i < 3; i += 1) addGame(match, ME);
  assert.equal(compactScore(match), '6–3');
});

test('o formato de treino nunca termina', () => {
  const match = newMatch({ format: 'training' });
  for (let i = 0; i < 20; i += 1) addGame(match, ME);
  assert.equal(derive(match).complete, false);
  assert.equal(FORMATS.training.setsToWin, 0);
});

/* --- Migracao ------------------------------------------------------------- */

test('um encontro da versão 1 é convertido sem perdas', () => {
  const legacy = {
    id: 1,
    opp: 'Rui Silva',
    competition: 'Torneio ENS288',
    date: '2025-11-02',
    time: '09:00',
    surface: 'Rápido',
    venue: 'Coberto',
    format: 2,
    profile: { fh: 'Forte', bh: 'Fraca', ball: 'Alta' },
    sets: [[6, 4], [3, 6]],
    games: [2, 1],
    events: [],
    feedback: { 'press-bh': 'Eficaz' },
    result: 'V',
  };
  const match = normalizeMatch(legacy);
  assert.equal(match.opponent, 'Rui Silva');
  assert.equal(match.format, 'bo3');
  assert.deepEqual(match.profile.balls, ['Alta']);
  assert.equal(match.feedback['press-bh'].value, 'Eficaz');
  const state = derive(match);
  assert.equal(state.sets.length, 2);
  assert.deepEqual(state.current.games, [2, 1]);
});

test('o estado da versão 1 é normalizado', () => {
  const state = normalizeState({
    matches: [],
    profile: { bh: 'Fraca' },
    own: { Slice: 'Baixa', Direita: 'Alta' },
  });
  assert.equal(state.own.slice, 'Baixa');
  assert.equal(state.own.fh, 'Alta');
  assert.equal(state.draftProfile.bh, 'Fraca');
  assert.ok(state.competitions.length >= 4);
});

/* --- Motor tatico --------------------------------------------------------- */

const baseState = () =>
  normalizeState({
    matches: [],
    own: { slice: 'Média', topspin: 'Média', volley: 'Média', drop: 'Média', cons: 'Média', stamina: 'Média', move: 'Média', ret: 'Média', serve: 'Média', fh: 'Média' },
  });

test('todas as regras têm identificador único e campos obrigatórios', () => {
  const ids = new Set();
  for (const tactic of TACTICS) {
    assert.ok(!ids.has(tactic.id), `id duplicado: ${tactic.id}`);
    ids.add(tactic.id);
    for (const key of ['title', 'family', 'phase', 'summary', 'cues', 'test', 'base', 'why', 'requires']) {
      assert.ok(tactic[key] !== undefined, `${tactic.id} sem ${key}`);
    }
    assert.ok(tactic.cues.length >= 2, `${tactic.id} devia ter pelo menos dois indicadores`);
  }
  assert.ok(CAUTIONS.length >= 5);
});

test('as incompatibilidades absolutas são simétricas e existem', () => {
  const byId = Object.fromEntries(TACTICS.map((t) => [t.id, t]));
  for (const tactic of TACTICS) {
    for (const other of tactic.hard || []) {
      assert.ok(byId[other], `${tactic.id} entra em conflito com regra inexistente ${other}`);
      assert.ok(byId[other].hard?.includes(tactic.id), `conflito não simétrico: ${tactic.id} / ${other}`);
    }
    for (const other of tactic.soft || []) {
      assert.ok(byId[other], `${tactic.id} tem conflito parcial com regra inexistente ${other}`);
    }
  }
});

test('uma esquerda fraca coloca a pressão à esquerda em primeiro', () => {
  const state = baseState();
  state.draftProfile.bh = 'Fraca';
  const plan = buildPlan(buildContext(state, null), 3);
  assert.equal(plan.plan[0].id, 'press-bh');
  assert.ok(plan.plan[0].trigger.length > 0, 'devia explicar o acionamento');
});

test('regras incompatíveis não entram as duas no plano', () => {
  const state = baseState();
  state.draftProfile.balls = ['Alta', 'Baixa'];
  const plan = buildPlan(buildContext(state, null), 3);
  const ids = plan.plan.map((t) => t.id);
  assert.ok(!(ids.includes('high-heavy') && ids.includes('slice-low')), 'altura oposta no mesmo plano');
});

test('uma competência própria baixa retira a regra que depende dela', () => {
  const state = baseState();
  state.own.slice = 'Baixa';
  state.draftProfile.balls = ['Baixa'];
  const ranked = rank(buildContext(state, null));
  const slice = ranked.find((t) => t.id === 'slice-low');
  assert.equal(slice.excluded, true);
  assert.match(slice.reason, /slice/i);
});

test('o plano tem famílias distintas', () => {
  const state = baseState();
  Object.assign(state.draftProfile, { bh: 'Fraca', moveLat: 'Limitada', cons: 'Baixa', serve: 'Fraco' });
  const plan = buildPlan(buildContext(state, null), 3);
  const families = plan.plan.map((t) => t.family);
  assert.equal(new Set(families).size, families.length, 'famílias repetidas no plano');
});

test('o piso altera as prioridades', () => {
  const state = baseState();
  state.draftProfile.balls = ['Alta'];
  const clay = rank(buildContext(state, null, { surface: 'Terra batida' })).find((t) => t.id === 'high-heavy');
  const grass = rank(buildContext(state, null, { surface: 'Relva' })).find((t) => t.id === 'high-heavy');
  assert.ok(clay.score > grass.score, 'bola alta devia valer mais em terra batida');
});

test('a memória por adversário influencia a ordem', () => {
  const state = baseState();
  state.draftProfile.bh = 'Fraca';
  state.draftProfile.moveLat = 'Limitada';
  state.matches = [1, 2, 3].map((i) =>
    normalizeMatch({
      ...context,
      id: `h${i}`,
      opponent: 'Pedro Martins',
      date: `2025-0${i}-10`,
      feedback: { 'press-bh': 'Ineficaz' },
      result: 'D',
    }),
  );
  const memory = buildMemory(state.matches, 'Pedro Martins');
  assert.equal(memory.opponent['press-bh'].ineffective, 3);
  assert.ok(memory.opponent['press-bh'].balance < 0);

  const withMemory = rank(buildContext(state, null, { opponentName: 'Pedro Martins' })).find((t) => t.id === 'press-bh');
  const without = rank(buildContext({ ...state, matches: [] }, null)).find((t) => t.id === 'press-bh');
  assert.ok(withMemory.score < without.score, 'a memória negativa devia baixar a prioridade');
});

test('uma tática marcada como ineficaz hoje sai do plano', () => {
  const state = baseState();
  const match = newMatch();
  match.profile.bh = 'Fraca';
  match.feedback['press-bh'] = { value: 'Ineficaz', atGame: 0 };
  state.active = match;
  const plan = buildPlan(buildContext(state, match), 3);
  assert.ok(!plan.plan.some((t) => t.id === 'press-bh'));
});

test('uma tática confirmada hoje fica em primeiro', () => {
  const state = baseState();
  const match = newMatch();
  match.profile.moveLat = 'Limitada';
  match.feedback['cross-deep'] = { value: 'Eficaz', atGame: 0 };
  state.active = match;
  const plan = buildPlan(buildContext(state, match), 3);
  assert.equal(plan.plan[0].id, 'cross-deep');
});

test('em ponto importante as opções seguras sobem', () => {
  const state = baseState();
  const match = newMatch();
  match.profile.moveLat = 'Limitada';
  state.active = match;
  const calm = rank(buildContext(state, match)).find((t) => t.id === 'cross-deep');

  for (let i = 0; i < 3; i += 1) addPoint(match, ME); // 40-0 ao serviço: set/break point
  const tense = rank(buildContext(state, match)).find((t) => t.id === 'cross-deep');
  assert.ok(tense.score >= calm.score, 'a opção segura não devia descer em ponto importante');
});

test('os avisos aparecem quando o perfil os justifica', () => {
  const state = baseState();
  Object.assign(state.draftProfile, { fh: 'Forte', net: 'Forte' });
  const plan = buildPlan(buildContext(state, null), 3);
  const ids = plan.cautions.map((c) => c.id);
  assert.ok(ids.includes('no-short-to-fh'));
  assert.ok(ids.includes('net-strong'));
});

test('sem avaliação nenhuma o plano é provisório mas existe', () => {
  const state = baseState();
  const plan = buildPlan(buildContext(state, null), 3);
  assert.ok(plan.plan.length >= 1, 'devia haver sempre um padrão de base');
  assert.equal(plan.completeness.provisional, true);
});

test('a revisão produz uma decisão coerente com a causa', () => {
  const plan = buildPlan(buildContext(baseState(), null), 3).plan;
  assert.equal(decideRevision({ cause: 'Erros próprios', efficacy: 'Não' }, plan).decision, 'Corrigir a execução');
  assert.equal(decideRevision({ cause: 'O adversário mudou', efficacy: 'Sim' }, plan).decision, 'Reavaliar o perfil');
  assert.equal(decideRevision({ cause: 'Por identificar', efficacy: 'Não' }, plan).decision, 'Testar a alternativa');
  assert.equal(decideRevision({ cause: 'Por identificar', efficacy: 'Sim' }, plan).decision, 'Manter e observar');
});

/* --- Estatisticas --------------------------------------------------------- */

test('as agregações contam vitórias, derrotas e confronto direto', () => {
  const matches = [
    normalizeMatch({ ...context, id: 'a', opponent: 'Rui Silva', result: 'V', date: '2026-01-10', score: { seed: [{ games: [6, 4] }, { games: [6, 2] }], log: [] } }),
    normalizeMatch({ ...context, id: 'b', opponent: 'Rui Silva', result: 'D', date: '2026-01-05', score: { seed: [{ games: [3, 6] }, { games: [4, 6] }], log: [] } }),
    normalizeMatch({ ...context, id: 'c', opponent: 'Ana Dias', result: 'V', date: '2026-01-01', score: { seed: [{ games: [6, 0] }, { games: [6, 1] }], log: [] } }),
  ];
  const base = record(matches);
  assert.equal(base.wins, 2);
  assert.equal(base.losses, 1);
  assert.equal(base.rate, 67);

  const list = opponents(matches);
  assert.equal(list[0].name, 'Rui Silva');
  assert.equal(list[0].wins, 1);
  assert.equal(list[0].losses, 1);

  const indicators = competitiveIndicators(matches);
  assert.equal(indicators.streak.kind, 'V');
  assert.equal(Array.isArray(patterns(matches)), true);
});

/* --- Validacao de resultados de set (auditoria, ponto 9) ------------------ */

test('7:0 e outros resultados impossíveis são recusados', () => {
  const cfg = FORMATS.bo3;
  for (const games of [[7, 0], [8, 3], [6, 5], [9, 7], [7, 1], [5, 3], [6, 6]]) {
    assert.equal(setIsWon(games, cfg), false, `${games.join(':')} não devia ser um set válido`);
  }
  for (const games of [[6, 0], [6, 4], [7, 5], [7, 6], [0, 6], [5, 7], [6, 7]]) {
    assert.equal(setIsWon(games, cfg), true, `${games.join(':')} devia ser um set válido`);
  }
});

test('o pro set vai a 9 jogos com tie-break a 8-8', () => {
  const cfg = FORMATS.pro9;
  assert.equal(cfg.tiebreakAt, 8, 'tie-break jogado a 8-8');
  assert.equal(cfg.tiebreakTo, 10, 'tie-break até 10 pontos');
  for (const games of [[9, 0], [9, 5], [9, 7], [9, 8]]) {
    assert.equal(setIsWon(games, cfg), true, `${games.join(':')} devia fechar o pro set`);
  }
  for (const games of [[8, 6], [8, 8], [10, 8], [10, 9], [6, 4]]) {
    assert.equal(setIsWon(games, cfg), false, `${games.join(':')} não devia fechar o pro set`);
  }
});

test('o pro set joga o tie-break a 8-8 e termina 9-8', () => {
  const match = newMatch({ format: 'pro9' });
  for (let i = 0; i < 8; i += 1) {
    addGame(match, ME);
    addGame(match, OPP);
  }
  let state = derive(match);
  assert.ok(state.tiebreak, 'a 8-8 abre o tie-break');
  assert.equal(state.tiebreakTarget, 10);

  for (let i = 0; i < 10; i += 1) addPoint(match, ME);
  state = derive(match);
  assert.equal(state.complete, true);
  assert.deepEqual(state.sets[0].games, [9, 8]);
});

test('o identificador antigo do pro set é convertido', () => {
  assert.equal(normalizeMatch({ ...context, format: 'pro8' }).format, 'pro9');
});

test('a introdução manual recusa um set impossível', () => {
  const match = newMatch();
  const bad = addManualSet(match, 7, 0);
  assert.equal(bad.ok, false);
  assert.match(bad.error, /inválido/i);
  assert.equal(derive(match).sets.length, 0, 'nada foi registado');
  assert.equal(addManualSet(match, 7, 5).ok, true);
});

test('marcadores em curso continuam plausíveis', () => {
  const cfg = FORMATS.bo3;
  assert.equal(isPlausibleSetScore([5, 5], cfg), true);
  assert.equal(isPlausibleSetScore([6, 6], cfg), true);
  assert.equal(isPlausibleSetScore([7, 0], cfg), false);
  assert.equal(isPlausibleSetScore([3, 2], cfg), true);
});

/* --- Coerencia entre marcador e resultado --------------------------------- */

test('o resultado decorre do marcador quando o formato foi cumprido', () => {
  const complete = { complete: true, winner: ME };
  assert.equal(resultFor('normal', complete), 'V');
  assert.equal(resultFor('retired-me', complete), 'V', 'o marcador manda sobre o motivo');
  assert.equal(resultFor('normal', { complete: true, winner: OPP }), 'D');
});

test('um encontro interrompido sem desistência é inconclusivo', () => {
  const partial = { complete: false, winner: null };
  assert.equal(resultFor('normal', partial), 'I');
  assert.equal(resultFor('interrupted', partial), 'I');
  assert.equal(resultFor('retired-opponent', partial), 'V');
  assert.equal(resultFor('retired-me', partial), 'D');
  assert.equal(resultFor('walkover-opponent', partial), 'V');
  assert.equal(resultFor('walkover-me', partial), 'D');
});

test('o motivo de fim é guardado e normalizado', () => {
  const match = normalizeMatch({ ...context, ending: 'retired-opponent', result: 'V' });
  assert.equal(match.ending, 'retired-opponent');
  assert.equal(normalizeMatch({ ...context, ending: 'inventado' }).ending, 'normal');
});

/* --- Validacao da importacao JSON ----------------------------------------- */

test('a importação recusa ficheiros corrompidos e explica porquê', () => {
  assert.equal(validateBackup(null).ok, false);
  assert.equal(validateBackup([]).ok, false);
  assert.equal(validateBackup({}).ok, false);

  const duplicated = validateBackup({
    matches: [
      { id: 'a', opponent: 'Rui', date: '2026-01-01' },
      { id: 'a', opponent: 'Ana', date: '2026-01-02' },
    ],
  });
  assert.equal(duplicated.ok, false);
  assert.match(duplicated.errors.join(' '), /repetido/i);

  const badDate = validateBackup({ matches: [{ opponent: 'Rui', date: '01/01/2026' }] });
  assert.equal(badDate.ok, false);
  assert.match(badDate.errors.join(' '), /data/i);

  const noName = validateBackup({ matches: [{ date: '2026-01-01' }] });
  assert.equal(noName.ok, false);

  const badResult = validateBackup({ matches: [{ opponent: 'Rui', date: '2026-01-01', result: 'X' }] });
  assert.equal(badResult.ok, false);
});

test('a importação aceita uma cópia válida e resume o que traz', () => {
  const good = validateBackup({
    schema: 2,
    matches: [
      { id: 'a', opponent: 'Rui', date: '2026-01-01', result: 'V' },
      { id: 'b', opponent: 'Ana', date: '2026-01-02', result: 'D', demo: true },
    ],
    competitions: [{ name: 'Amigável', archived: false }],
    exportedAt: '2026-01-03T10:00:00.000Z',
  });
  assert.equal(good.ok, true);
  assert.equal(good.summary.matches, 2);
  assert.equal(good.summary.demo, 1);
  assert.match(good.warnings.join(' '), /demonstração/i);
});

/* --- Identificadores permanentes de adversario ---------------------------- */

test('os adversários ganham um identificador permanente', () => {
  const state = normalizeState({
    matches: [
      { id: 'a', opp: 'Rui Silva', date: '2026-01-02', result: 'V' },
      { id: 'b', opp: 'rui   silva', date: '2026-01-01', result: 'D' },
      { id: 'c', opp: 'Ana Dias', date: '2026-01-03', result: 'V' },
    ],
  });
  assert.equal(state.opponents.length, 2, 'variações do mesmo nome são o mesmo adversário');
  const rui = state.opponents.find((o) => nameKeyLike(o.name) === 'rui silva');
  assert.ok(rui?.id);
  assert.equal(state.matches.filter((m) => m.opponentId === rui.id).length, 2);
});

test('renomear o adversário não parte a memória', () => {
  const state = normalizeState({
    matches: [1, 2, 3].map((i) => ({
      id: `h${i}`,
      opp: 'Rui Silva',
      date: `2026-0${i}-01`,
      feedback: { 'press-bh': 'Eficaz' },
      result: 'V',
    })),
  });
  const id = state.opponents[0].id;
  // O jogador corrige a grafia do nome; os encontros mantêm o identificador.
  state.opponents[0].name = 'Rui Silva Jr.';
  const memory = buildMemory(state.matches, { id, name: 'Rui Silva Jr.' });
  assert.equal(memory.opponent['press-bh'].effective, 3);
});

test('ensureOpponent não cria duplicados', () => {
  const state = normalizeState({});
  const a = ensureOpponent(state, 'Pedro Martins');
  const b = ensureOpponent(state, '  pedro   martins ');
  assert.equal(a.id, b.id);
  assert.equal(state.opponents.length, 1);
});

/* --- Mao dominante e eixos de mobilidade ---------------------------------- */

test('a mobilidade antiga é migrada para os dois eixos', () => {
  const match = normalizeMatch({ ...context, profile: { move: 'Limitada' } });
  assert.equal(match.profile.moveLat, 'Limitada');
  assert.equal(match.profile.moveFwd, 'Limitada');
  assert.equal(match.profile.move, undefined);
});

test('os dois eixos de mobilidade acionam táticas diferentes', () => {
  const lateral = baseState();
  lateral.draftProfile.moveLat = 'Limitada';
  const lateralRank = rank(buildContext(lateral, null));
  assert.ok(lateralRank.find((t) => t.id === 'wide-angles').base > 0, 'lateral limitada abre ângulos');

  const frontal = baseState();
  frontal.draftProfile.moveFwd = 'Limitada';
  const frontalRank = rank(buildContext(frontal, null));
  assert.ok(frontalRank.find((t) => t.id === 'vary-depth').base > 0, 'entrada limitada pede variação de profundidade');
  assert.equal(frontalRank.find((t) => t.id === 'wide-angles').base, 0, 'entrada limitada não justifica ângulos');
});

test('a mão dominante inverte a geometria do serviço', () => {
  const destro = baseState();
  Object.assign(destro.draftProfile, { bh: 'Fraca', hand: 'Destro' });
  const canhoto = baseState();
  Object.assign(canhoto.draftProfile, { bh: 'Fraca', hand: 'Canhoto' });

  const a = serveCue(buildContext(destro, null));
  const b = serveCue(buildContext(canhoto, null));
  assert.match(a, /vantagem/);
  assert.match(b, /igualdade/);
  assert.notEqual(a, b);
});

test('um canhoto gera o aviso correspondente', () => {
  const state = baseState();
  state.draftProfile.hand = 'Canhoto';
  const plan = buildPlan(buildContext(state, null), 3);
  assert.ok(plan.cautions.some((c) => c.id === 'lefty'));
});

/* --- Contraindicacoes e evidencia ----------------------------------------- */

test('todas as regras declaram contraindicações e execução', () => {
  for (const tactic of TACTICS) {
    assert.ok(Array.isArray(tactic.against) && tactic.against.length, `${tactic.id} sem contraindicações`);
    assert.ok(tactic.cues.length >= 2, `${tactic.id} sem recomendações de execução suficientes`);
    assert.ok(typeof tactic.test === 'string' && tactic.test.length > 10, `${tactic.id} sem teste de validação`);
  }
});

test('as contraindicações chegam ao plano', () => {
  const state = baseState();
  state.draftProfile.bh = 'Fraca';
  const plan = buildPlan(buildContext(state, null), 3);
  assert.ok(plan.plan[0].against.length, 'a tática escolhida leva as suas contraindicações');
});

test('uma observação isolada não é apresentada como tendência', () => {
  const isolated = evidenceLevel({ n: 1, balance: 1, confidence: 1 / 3 });
  assert.equal(isolated.kind, 'isolated');
  const trend = evidenceLevel({ n: 4, balance: 1, confidence: 1 });
  assert.equal(trend.kind, 'trend');
  const mixed = evidenceLevel({ n: 4, balance: 0, confidence: 1 });
  assert.equal(mixed.kind, 'mixed');
  assert.equal(evidenceLevel(null).kind, 'none');
});

/* --- Separacao de dados ficticios ----------------------------------------- */

test('os encontros de demonstração ficam marcados e separáveis', () => {
  const demo = demoMatches();
  assert.ok(demo.length >= 20);
  assert.ok(demo.every((m) => m.demo === true), 'todos marcados como demonstração');
  assert.equal(normalizeMatch({ ...context }).demo, false, 'um encontro novo nunca nasce como demonstração');
});

/* --- Indicadores novos ---------------------------------------------------- */

test('a média móvel reage à forma recente', () => {
  const build = (results) =>
    results.map((result, i) =>
      normalizeMatch({
        ...context,
        id: `mm${i}`,
        date: `2026-01-${String(results.length - i).padStart(2, '0')}`,
        result,
      }),
    );
  // Guardados do mais recente para o mais antigo: cinco derrotas depois de cinco vitórias.
  const series = movingWinRate(build(['D', 'D', 'D', 'D', 'D', 'V', 'V', 'V', 'V', 'V']), 5);
  assert.equal(series.at(-1).value, 0, 'a média móvel recente está a zero');
  assert.equal(series[4].value, 100, 'o arranque esteve a cem');
});

test('recuperação e gestão de vantagem são medidas em separado', () => {
  const after = (first, second, result, id) =>
    normalizeMatch({
      ...context,
      id,
      result,
      score: { seed: [{ games: first }, { games: second }], log: [] },
    });
  const split = firstSetSplit([
    after([3, 6], [6, 4], 'V', 'a'),
    after([4, 6], [3, 6], 'D', 'b'),
    after([6, 3], [6, 4], 'V', 'c'),
    after([6, 3], [4, 6], 'D', 'd'),
  ]);
  assert.equal(split.afterLosing.decided, 2);
  assert.equal(split.afterLosing.wins, 1);
  assert.equal(split.afterWinning.decided, 2);
  assert.equal(split.afterWinning.wins, 1);
});

/* --- Formatos e registo ao jogo ------------------------------------------ */

test('o melhor de 5 sets precisa de três sets', () => {
  const match = newMatch({ format: 'bo5' });
  assert.equal(FORMATS.bo5.setsToWin, 3);
  addManualSet(match, 6, 4);
  addManualSet(match, 4, 6);
  addManualSet(match, 6, 3);
  assert.equal(derive(match).complete, false, 'dois sets não chegam');
  addManualSet(match, 3, 6);
  addManualSet(match, 6, 2);
  const state = derive(match);
  assert.equal(state.complete, true);
  assert.equal(state.winner, ME);
  assert.equal(state.sets.length, 5);
});

test('o registo ao jogo é o modo predefinido', () => {
  const state = normalizeState({});
  assert.equal(state.settings.scoringMode, 'games');
  assert.equal(state.settings.trackServe, false, 'o detalhe de serviço é opcional');
  assert.equal(state.settings.detailedPoints, false);
});

/* --- Analise de jogos ----------------------------------------------------- */

test('o registo ao jogo conta serviços mantidos e breaks', () => {
  const match = newMatch(); // eu sirvo primeiro
  // Eu ganho o meu serviço, depois ganho o dele: um hold e um break.
  addGame(match, ME);
  addGame(match, ME);
  // Ele ganha o meu serviço e depois o dele: um break dele e um hold dele.
  addGame(match, OPP);
  addGame(match, OPP);

  const a = derive(match).analysis;
  assert.deepEqual(a.serviceGames, [2, 2], 'dois jogos servidos por cada lado');
  assert.deepEqual(a.holds, [1, 1]);
  assert.deepEqual(a.breaks, [1, 1]);
  assert.deepEqual(a.gamesWon, [2, 2]);
});

test('quem serve primeiro muda a leitura dos breaks', () => {
  const mine = newMatch();
  addGame(mine, OPP); // perdi o meu serviço
  assert.deepEqual(derive(mine).analysis.breaks, [0, 1]);

  const theirs = createMatch(context, { firstServer: OPP });
  addGame(theirs, OPP); // ele segurou o dele
  assert.deepEqual(derive(theirs).analysis.breaks, [0, 0]);
  assert.deepEqual(derive(theirs).analysis.holds, [0, 1]);
});

test('a análise agrega jogos sem precisar de pontos', () => {
  const build = (id, winnerSide) => {
    const match = newMatch();
    match.id = id;
    for (let i = 0; i < 4; i += 1) addGame(match, i % 2 === 0 ? ME : winnerSide);
    match.result = 'V';
    return match;
  };
  const stats = playStats([build('g1', ME), build('g2', OPP)]);
  assert.equal(stats.hasGames, true);
  assert.equal(stats.hasPoints, false, 'sem registo ponto a ponto');
  assert.equal(stats.matchesWithGames, 2);
  assert.equal(stats.me.serviceGames + stats.opponent.serviceGames, stats.totalGames);
  assert.equal(stats.me.holds + stats.opponent.breaks, stats.me.serviceGames);
});

test('um encontro só com marcador final não entra na análise de jogos', () => {
  const match = normalizeMatch({
    ...context,
    id: 'seedonly',
    result: 'V',
    score: { seed: [{ games: [6, 4] }, { games: [6, 2] }], log: [] },
  });
  const stats = playStats([match]);
  assert.equal(stats.hasGames, false, 'não se sabe quem servia');
  assert.equal(stats.totalGames, 0);
});

test('a demonstração traz encontros registados jogo a jogo e coerentes', () => {
  const demo = demoMatches();
  const logged = demo.filter((m) => m.score.log.length);
  assert.ok(logged.length >= 6, 'há encontros com registo ao jogo');
  for (const match of logged) {
    const state = derive(match);
    assert.equal(state.complete, true, `${match.id} devia estar concluído`);
    assert.equal(state.winner === ME ? 'V' : 'D', match.result, `${match.id} com resultado incoerente`);
  }
  const stats = playStats(demo);
  assert.ok(stats.me.holdRate >= 55, `taxa de serviço mantido irrealista: ${stats.me.holdRate}%`);
  assert.ok(stats.opponent.holdRate >= 50, `taxa do adversário irrealista: ${stats.opponent.holdRate}%`);
});

/* --- Pontos, quando o registo detalhado esta ligado ----------------------- */

test('o registo ponto a ponto continua a produzir análise de pontos', () => {
  const match = newMatch();
  // Eu sirvo: ganho quatro pontos com o primeiro serviço dentro.
  for (let i = 0; i < 4; i += 1) addPoint(match, ME, i === 0 ? 'ace' : 'winner', 1);
  // Ele serve: ganho o jogo com erros dele.
  for (let i = 0; i < 4; i += 1) addPoint(match, ME, 'unforced', 2);

  const a = derive(match).analysis;
  assert.equal(a.aces[ME], 1);
  assert.equal(a.winners[ME], 3);
  assert.equal(a.unforced[OPP], 4, 'o erro não forçado credita quem o cometeu');
  assert.equal(a.firstIn[ME], 4, 'quatro pontos servidos por mim com o primeiro dentro');
  assert.equal(a.serveTracked[OPP], 4, 'os pontos ao serviço dele contam para ele');
  assert.equal(a.holds[ME], 1);
  assert.equal(a.breaks[ME], 1);

  const stats = playStats([match]);
  assert.equal(stats.hasPoints, true);
  assert.equal(stats.hasTags, true);
  assert.equal(stats.me.firstServe.inRate, 100);
  assert.equal(stats.me.secondServe.played, 0);
});

/* --- Adversarios sem encontro marcado ------------------------------------ */

test('pode criar-se e avaliar-se um adversário sem encontro', () => {
  const state = normalizeState({});
  const entry = ensureOpponent(state, 'Yigit');
  assert.ok(entry.id);
  assert.ok(entry.profile, 'a ficha nasce com um perfil vazio');

  entry.profile.hand = 'Canhoto';
  entry.profile.bh = 'Fraca';
  entry.profile.balls = ['Alta'];

  const saved = normalizeState(state);
  const again = saved.opponents.find((o) => o.id === entry.id);
  assert.equal(again.profile.hand, 'Canhoto');
  assert.equal(again.profile.bh, 'Fraca');
  assert.deepEqual(again.profile.balls, ['Alta']);
});

test('o motor usa a ficha de um adversário que ainda não se enfrentou', () => {
  const state = baseState();
  const entry = ensureOpponent(state, 'Yigit');
  Object.assign(entry.profile, { hand: 'Canhoto', bh: 'Fraca' });

  // O encontro é criado a partir da ficha, como faz a vista do encontro.
  const match = createMatch(
    { ...context, opponent: entry.name },
    { profile: { ...entry.profile, inheritedFrom: 'ficha' }, opponentId: entry.id },
  );
  state.active = match;

  const plan = buildPlan(buildContext(state, match), 3);
  assert.equal(plan.plan[0].id, 'press-bh', 'a esquerda fraca da ficha aciona o plano');
  assert.ok(plan.cautions.some((c) => c.id === 'lefty'), 'o canhoto da ficha aciona o aviso');
  assert.equal(match.profile.inheritedFrom, 'ficha');
  assert.equal(match.profile.confirmedAt, '', 'nasce por confirmar');
});

test('a ficha e os encontros partilham o mesmo identificador', () => {
  const state = normalizeState({});
  const entry = ensureOpponent(state, 'Yigit');
  state.matches = [
    normalizeMatch({ ...context, id: 'y1', opponent: 'yigit', result: 'V', feedback: { 'press-bh': 'Eficaz' } }),
  ];
  const normalized = normalizeState(state);
  assert.equal(normalized.opponents.length, 1, 'não se cria uma segunda ficha');
  assert.equal(normalized.matches[0].opponentId, entry.id);

  const memory = buildMemory(normalized.matches, { id: entry.id, name: 'Yigit' });
  assert.equal(memory.opponent['press-bh'].effective, 1);
});

/* --- Juncao de dados entre dispositivos ---------------------------------- */

test('juntar dois dispositivos não perde nenhum encontro', () => {
  const m = (id, date) => normalizeMatch({ ...context, id, date, result: 'V' });
  const local = normalizeState({ matches: [m('a', '2026-01-01'), m('b', '2026-01-02')] });
  const remote = normalizeState({ matches: [m('b', '2026-01-02'), m('c', '2026-01-03')] });

  const merged = mergeStates(local, remote);
  assert.deepEqual(merged.matches.map((x) => x.id).sort(), ['a', 'b', 'c']);
  assert.equal(merged.matches[0].date, '2026-01-03', 'fica ordenado do mais recente');
});

test('juntar não duplica adversários nem competições', () => {
  const local = normalizeState({
    matches: [normalizeMatch({ ...context, id: 'a', opponent: 'Rui Silva', competition: 'Liga X' })],
  });
  const remote = normalizeState({
    matches: [normalizeMatch({ ...context, id: 'b', opponent: 'rui  silva', competition: 'Liga X' })],
  });

  const merged = mergeStates(local, remote);
  assert.equal(merged.opponents.length, 1, 'o mesmo nome é o mesmo adversário');
  assert.equal(merged.competitions.filter((c) => c.name === 'Liga X').length, 1);
});

test('juntar preserva o encontro em curso do aparelho', () => {
  const local = normalizeState({ active: normalizeMatch({ ...context, id: 'live' }) });
  const remote = normalizeState({ matches: [normalizeMatch({ ...context, id: 'a', result: 'V' })] });
  const merged = mergeStates(local, remote);
  assert.equal(merged.active?.id, 'live');
  assert.equal(merged.matches.length, 1);
});

test('o perfil próprio da conta prevalece quando existe', () => {
  const local = normalizeState({ own: { fh: 'Baixa' } });
  const remote = normalizeState({ own: { fh: 'Alta', slice: 'Média' } });
  assert.equal(mergeStates(local, remote).own.fh, 'Alta');

  const semConta = normalizeState({ own: {} });
  assert.equal(mergeStates(local, semConta).own.fh, 'Baixa', 'sem perfil na conta, fica o do aparelho');
});

/* --- Documentacao --------------------------------------------------------- */

test('TACTICAL_ENGINE.md documenta todas as regras e avisos', () => {
  const doc = readFileSync(fileURLToPath(new URL('../TACTICAL_ENGINE.md', import.meta.url)), 'utf8');
  for (const tactic of TACTICS) {
    assert.ok(doc.includes(`\`${tactic.id}\``), `regra ${tactic.id} não está documentada`);
    assert.ok(doc.includes(tactic.title), `título de ${tactic.id} não está documentado`);
  }
  for (const caution of CAUTIONS) {
    assert.ok(doc.includes(`\`${caution.id}\``), `aviso ${caution.id} não está documentado`);
  }
});

/* --- Resultado ------------------------------------------------------------ */

if (failures.length) {
  console.error(`\n${failures.length} verificação(ões) falharam:\n`);
  for (const { name, error } of failures) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${error.message.split('\n')[0]}`);
  }
  console.error(`\n${passed} passaram, ${failures.length} falharam.`);
  process.exit(1);
}

console.log(`${passed} verificações passaram.`);
