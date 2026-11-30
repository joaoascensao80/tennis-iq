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

import { createMatch, normalizeMatch, normalizeState, FORMATS } from '../src/domain/model.js';
import {
  derive,
  addPoint,
  addGame,
  addManualSet,
  undo,
  gameLabel,
  pressure,
  compactScore,
  ME,
  OPP,
} from '../src/domain/scoring.js';
import { buildContext, buildPlan, rank, buildMemory, decideRevision } from '../src/tactics/engine.js';
import { TACTICS, CAUTIONS } from '../src/tactics/rules.js';
import { record, opponents, patterns, competitiveIndicators } from '../src/domain/stats.js';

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

test('super tie-break no terceiro set vai a 10', () => {
  const match = newMatch({ format: 'bo3super' });
  addManualSet(match, 6, 4);
  addManualSet(match, 4, 6);
  for (let i = 0; i < 6; i += 1) {
    winGame(match, ME);
    winGame(match, OPP);
  }
  assert.equal(derive(match).tiebreakTarget, 10);
  points(match, ME, 10);
  const state = derive(match);
  assert.equal(state.complete, true);
  assert.equal(state.winner, ME);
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
  Object.assign(state.draftProfile, { bh: 'Fraca', move: 'Limitada', cons: 'Baixa', serve: 'Fraco' });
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
  state.draftProfile.move = 'Limitada';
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
  match.profile.move = 'Limitada';
  match.feedback['cross-deep'] = { value: 'Eficaz', atGame: 0 };
  state.active = match;
  const plan = buildPlan(buildContext(state, match), 3);
  assert.equal(plan.plan[0].id, 'cross-deep');
});

test('em ponto importante as opções seguras sobem', () => {
  const state = baseState();
  const match = newMatch();
  match.profile.move = 'Limitada';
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
