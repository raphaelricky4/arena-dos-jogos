// Testes dos motores Spider (2 naipes) e FreeCell (lib/cards-solitaire.js).
// Uso: node test/cards-solitaire.test.js
'use strict';
const assert = require('node:assert/strict');
const { spider, freecell, _test } = require('../lib/cards-solitaire');

let failures = 0;
let total = 0;
function check(name, fn) {
  total++;
  try {
    fn();
    console.log(`✅ ${name}`);
  } catch (err) {
    failures++;
    console.log(`❌ ${name} — ${err.message}`);
  }
}
const card = (r, s, up = true) => ({ r, s, up });
const move = (from, to) => ({ action: 'move', from, to });
const tab = (index, cardIndex) => ({ type: 'tableau', index, cardIndex });

// Estado manual de Spider a partir de um create() (mantém o contrato).
function spiderState(tableau, stock = [], completedSequences = []) {
  const s = spider.create();
  s.tableau = tableau;
  s.stock = stock;
  s.completedSequences = completedSequences;
  s.moves = 0;
  s.undoStack = [];
  s.message = '';
  s.lastMove = null;
  return s;
}
const emptyCols = (n) => Array.from({ length: n }, () => []);

// Estado manual de FreeCell a partir de um create().
function freecellState(tableau, freeCells = [null, null, null, null], foundations = [[], [], [], []]) {
  const s = freecell.create();
  s.tableau = tableau;
  s.freeCells = freeCells;
  s.foundations = foundations;
  s.moves = 0;
  s.undoStack = [];
  s.message = '';
  s.lastMove = null;
  return s;
}

// ------------------------------------------------------------------ SPIDER
check('spider: distribuição 54 na mesa (4×6 + 6×5) + 50 no monte, só o topo virado', () => {
  const s = spider.create();
  assert.deepEqual(s.tableau.map((p) => p.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
  assert.equal(s.tableau.reduce((a, p) => a + p.length, 0), 54);
  assert.equal(s.stock.length, 50);
  for (const pile of s.tableau)
    pile.forEach((c, i) => assert.equal(c.up, i === pile.length - 1));
  const all = [...s.tableau.flat(), ...s.stock];
  assert.equal(all.length, 104);
  assert.ok(all.every((c) => c.s === '♠' || c.s === '♥'));
  const counts = {};
  for (const c of all) counts[`${c.r}${c.s}`] = (counts[`${c.r}${c.s}`] || 0) + 1;
  assert.equal(Object.keys(counts).length, 26);
  assert.ok(Object.values(counts).every((n) => n === 4)); // 4 cópias de cada carta
  assert.equal(s.turn, 0);
  assert.equal(s.finished, false);
  assert.equal(s.winner, null);
  assert.equal(s.draw, false);
  assert.equal(s.moves, 0);
  assert.equal(typeof s.startedAt, 'number');
  assert.equal(typeof s.help, 'string');
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s); // estado é JSON puro
  assert.equal(spider.bot(s, 0), null);
  assert.deepEqual(spider.legal(s, 1), []);
  assert.ok(spider.apply(s, 1, { action: 'deal' })); // solo: outro assento recusado
});

check('spider: view esconde monte e undoStack, mostra contagens', () => {
  const s = spider.create();
  const v = spider.view(s, 0);
  assert.equal(v.stock, undefined);
  assert.equal(v.undoStack, undefined);
  assert.equal(v.stockCount, 50);
  assert.equal(v.dealsLeft, 5);
  assert.equal(v.completedCount, 0);
  assert.equal(v.undoCount, 0);
  assert.equal(v.canUndo, false);
  assert.equal(s.stock.length, 50); // view não altera o estado
});

check('spider: mover sequência do mesmo naipe empilha em qualquer naipe e vira a exposta', () => {
  const s = spiderState([
    [card('5', '♥', false), card('9', '♠'), card('8', '♠')],
    [card('10', '♥')],
    ...emptyCols(8),
  ]);
  assert.equal(spider.apply(s, 0, move(tab(0, 1), tab(1))), null);
  assert.deepEqual(s.tableau[1].map((c) => `${c.r}${c.s}`), ['10♥', '9♠', '8♠']);
  assert.equal(s.tableau[0].length, 1);
  assert.equal(s.tableau[0][0].up, true); // 5♥ exposto virou sozinho
  assert.equal(s.moves, 1);
  assert.equal(s.lastMove.count, 2);
});

check('spider: desfazer restaura a jogada (inclusive carta que tinha virado)', () => {
  const s = spiderState([
    [card('5', '♥', false), card('9', '♠'), card('8', '♠')],
    [card('10', '♥')],
    ...emptyCols(8),
  ]);
  assert.equal(spider.apply(s, 0, move(tab(0, 1), tab(1))), null);
  assert.equal(spider.apply(s, 0, { action: 'undo' }), null);
  assert.deepEqual(s.tableau[0].map((c) => `${c.r}${c.s}${c.up ? '' : '↓'}`), ['5♥↓', '9♠', '8♠']);
  assert.deepEqual(s.tableau[1].map((c) => c.r), ['10']);
  assert.equal(s.moves, 0);
  assert.ok(spider.apply(s, 0, { action: 'undo' })); // nada mais para desfazer
});

check('spider: sequência de naipes misturados não move junta; destino errado é recusado', () => {
  const s = spiderState([
    [card('9', '♠'), card('8', '♥')],
    [card('10', '♥')],
    [card('8', '♥')],
    ...emptyCols(7),
  ]);
  const err = spider.apply(s, 0, move(tab(0, 0), tab(1)));
  assert.match(err, /mesmo naipe/);
  assert.equal(s.tableau[0].length, 2); // estado intacto
  assert.equal(s.moves, 0);
  assert.equal(s.undoStack.length, 0);
  // Carta sozinha sobre valor igual (não é um abaixo) também recusa.
  assert.ok(spider.apply(s, 0, move(tab(0, 1), tab(2))));
  // Origem virada para baixo e mesma coluna recusam.
  const s2 = spiderState([[card('9', '♠', false), card('8', '♠')], ...emptyCols(9)]);
  assert.ok(spider.apply(s2, 0, move(tab(0, 0), tab(1))));
  assert.ok(spider.apply(s2, 0, move(tab(0, 1), tab(0))));
});

check('spider: coluna vazia aceita qualquer carta ou sequência', () => {
  const s = spiderState([
    [card('K', '♥')],
    [card('7', '♠'), card('6', '♠')],
    ...emptyCols(8),
  ]);
  assert.equal(spider.apply(s, 0, move(tab(0, 0), tab(2))), null);
  assert.equal(spider.apply(s, 0, move(tab(1, 0), tab(3))), null);
  assert.deepEqual(s.tableau[3].map((c) => c.r), ['7', '6']);
});

check('spider: comprar linha distribui 1 por coluna e desfazer devolve ao monte', () => {
  const stock = Array.from({ length: 10 }, (_, i) => ({ r: String(i + 2 > 10 ? 'J' : i + 2), s: '♠' }));
  const s = spiderState(
    Array.from({ length: 10 }, () => [card('K', '♥')]),
    stock.slice(),
  );
  assert.equal(spider.apply(s, 0, { action: 'deal' }), null);
  assert.ok(s.tableau.every((p) => p.length === 2 && p[1].up));
  assert.equal(s.stock.length, 0);
  assert.equal(s.moves, 1);
  assert.equal(spider.apply(s, 0, { action: 'undo' }), null);
  assert.ok(s.tableau.every((p) => p.length === 1));
  assert.equal(s.stock.length, 10);
  assert.equal(s.moves, 0);
});

check('spider: comprar linha com coluna vazia é recusado (e monte vazio também)', () => {
  const stock = Array.from({ length: 10 }, () => ({ r: '3', s: '♥' }));
  const tableau = Array.from({ length: 10 }, () => [card('K', '♠')]);
  tableau[4] = [];
  const s = spiderState(tableau, stock.slice());
  const err = spider.apply(s, 0, { action: 'deal' });
  assert.match(err, /coluna vazia/);
  assert.equal(s.stock.length, 10);
  assert.equal(s.moves, 0);
  assert.equal(s.undoStack.length, 0);
  const semMonte = spiderState(Array.from({ length: 10 }, () => [card('K', '♠')]), []);
  assert.ok(spider.apply(semMonte, 0, { action: 'deal' }));
});

check('spider: completar K→Ás do mesmo naipe remove a sequência e vira a exposta', () => {
  const reiAteDois = ['K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2']
    .map((r) => card(r, '♠'));
  const s = spiderState(
    [[card('5', '♥', false), ...reiAteDois], [card('A', '♠')], ...emptyCols(8)],
    [],
    [],
  );
  assert.equal(spider.apply(s, 0, move(tab(1, 0), tab(0))), null);
  assert.deepEqual(s.completedSequences, ['♠']);
  assert.equal(s.tableau[0].length, 1);
  assert.equal(s.tableau[0][0].r, '5');
  assert.equal(s.tableau[0][0].up, true);
  assert.equal(s.finished, false);
  assert.match(s.message, /1\/8/);
});

check('spider: 8ª sequência vence (winner 0) e desfazer volta do fim de jogo', () => {
  const reiAteDois = ['K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2']
    .map((r) => card(r, '♥'));
  const s = spiderState(
    [[...reiAteDois], [card('A', '♥')], ...emptyCols(8)],
    [],
    ['♠', '♠', '♠', '♠', '♥', '♥', '♥'],
  );
  assert.equal(spider.apply(s, 0, move(tab(1, 0), tab(0))), null);
  assert.equal(s.completedSequences.length, 8);
  assert.equal(s.finished, true);
  assert.equal(s.winner, 0);
  assert.equal(s.won, true);
  assert.equal(s.draw, false);
  assert.ok(spider.apply(s, 0, move(tab(0, 0), tab(2)))); // acabou: não move mais
  assert.equal(spider.apply(s, 0, { action: 'undo' }), null);
  assert.equal(s.finished, false);
  assert.equal(s.winner, null);
  assert.equal(s.completedSequences.length, 7);
  assert.deepEqual(s.tableau[1].map((c) => c.r), ['A']);
});

check('spider: newGame preserva round/session/playerIds/lastResult e redistribui', () => {
  const s = spider.create();
  s.round = 3;
  s.session = { wins: [1], draws: 0 };
  s.playerIds = ['p1'];
  s.lastResult = { winner: 0 };
  s.finished = true;
  s.winner = 0;
  assert.equal(spider.apply(s, 0, { action: 'newGame' }), null);
  assert.equal(s.round, 3);
  assert.deepEqual(s.session, { wins: [1], draws: 0 });
  assert.deepEqual(s.playerIds, ['p1']);
  assert.deepEqual(s.lastResult, { winner: 0 });
  assert.equal(s.finished, false);
  assert.equal(s.moves, 0);
  assert.equal(s.stock.length, 50);
  assert.equal(s.tableau.reduce((a, p) => a + p.length, 0), 54);
});

// ---------------------------------------------------------------- FREECELL
check('freecell: distribuição 52 (4×7 + 4×6, todas viradas), células e fundações vazias', () => {
  const s = freecell.create();
  assert.deepEqual(s.tableau.map((p) => p.length), [7, 7, 7, 7, 6, 6, 6, 6]);
  const all = s.tableau.flat();
  assert.equal(all.length, 52);
  assert.equal(new Set(all.map((c) => `${c.r}${c.s}`)).size, 52);
  assert.ok(all.every((c) => c.up));
  assert.deepEqual(s.freeCells, [null, null, null, null]);
  assert.deepEqual(s.foundations, [[], [], [], []]);
  assert.equal(s.turn, 0);
  assert.equal(s.finished, false);
  assert.equal(s.winner, null);
  assert.equal(s.draw, false);
  assert.equal(typeof s.help, 'string');
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  assert.equal(freecell.bot(s, 0), null);
  assert.deepEqual(freecell.legal(s, 1), []);
  assert.ok(freecell.apply(s, 1, move(tab(0, 6), { type: 'freeCell', index: 0 })));
  const v = freecell.view(s, 0);
  assert.equal(v.undoStack, undefined);
  assert.equal(v.foundationCount, 0);
  assert.equal(v.emptyFreeCells, 4);
  assert.equal(v.emptyColumns, 0);
  assert.equal(v.maxMovable, 5); // (4 células + 1) × 2^0
});

check('freecell: célula livre guarda 1 carta, ocupada recusa, e devolve p/ coluna', () => {
  const s = freecellState([
    [card('Q', '♠')],
    [card('K', '♥')],
    [card('3', '♦')],
    ...emptyCols(5),
  ]);
  assert.equal(freecell.apply(s, 0, move(tab(0, 0), { type: 'freeCell', index: 0 })), null);
  assert.equal(s.freeCells[0].r, 'Q');
  assert.equal(s.tableau[0].length, 0);
  assert.ok(freecell.apply(s, 0, move(tab(2, 0), { type: 'freeCell', index: 0 }))); // ocupada
  assert.equal(freecell.apply(s, 0, move(
    { type: 'freeCell', index: 0 }, tab(1))), null); // Q♠ sobre K♥
  assert.deepEqual(s.tableau[1].map((c) => c.r), ['K', 'Q']);
  assert.equal(s.freeCells[0], null);
  // Pilha de 2 não cabe numa célula.
  const s2 = freecellState([[card('9', '♥'), card('8', '♠')], ...emptyCols(7)]);
  assert.ok(freecell.apply(s2, 0, move(tab(0, 0), { type: 'freeCell', index: 1 })));
});

check('freecell: fundação Ás→Rei por naipe (qualquer vazia aceita Ás) e volta p/ coluna', () => {
  const s = freecellState([
    [card('A', '♠')],
    [card('2', '♠')],
    [card('2', '♥')],
    [card('A', '♥')],
    [card('K', '♣')],
    [card('3', '♥')],
    ...emptyCols(2),
  ]);
  assert.ok(freecell.apply(s, 0, move(tab(4, 0), { type: 'foundation', index: 0 }))); // K em vazia
  assert.equal(freecell.apply(s, 0, move(tab(0, 0), { type: 'foundation', index: 0 })), null);
  assert.ok(freecell.apply(s, 0, move(tab(2, 0), { type: 'foundation', index: 0 }))); // 2♥ sobre A♠
  assert.equal(freecell.apply(s, 0, move(tab(1, 0), { type: 'foundation', index: 0 })), null);
  assert.equal(freecell.apply(s, 0, move(tab(3, 0), { type: 'foundation', index: 1 })), null);
  assert.deepEqual(s.foundations.map((f) => f.length), [2, 1, 0, 0]);
  // Carta da fundação pode voltar para uma coluna (2♠ sobre 3♥).
  assert.equal(freecell.apply(s, 0, move({ type: 'foundation', index: 0 }, tab(5))), null);
  assert.deepEqual(s.tableau[5].map((c) => `${c.r}${c.s}`), ['3♥', '2♠']);
});

check('freecell: tableau cores alternadas decrescente; sequência inválida recusa', () => {
  const s = freecellState([
    [card('8', '♠')],
    [card('9', '♥')],
    [card('9', '♣')],
    [card('10', '♠')],
    [card('9', '♥'), card('8', '♠'), card('7', '♥')],
    [card('9', '♥'), card('8', '♦')],
    ...emptyCols(2),
  ]);
  assert.ok(freecell.apply(s, 0, move(tab(0, 0), tab(2)))); // 8♠ sobre 9♣: mesma cor
  assert.equal(freecell.apply(s, 0, move(tab(0, 0), tab(1))), null); // 8♠ sobre 9♥
  assert.equal(freecell.apply(s, 0, move(tab(4, 0), tab(3))), null); // 9♥8♠7♥ sobre 10♠
  assert.deepEqual(s.tableau[3].map((c) => c.r), ['10', '9', '8', '7']);
  assert.ok(freecell.apply(s, 0, move(tab(5, 0), tab(6)))); // 9♥8♦ mesma cor: não move junta
});

check('freecell: limite de pilha recusa movimento grande demais (sem espaços livres)', () => {
  const ocupadas = [card('4', '♣'), card('5', '♣'), card('6', '♣'), card('7', '♣')];
  const s = freecellState(
    [
      [card('9', '♥'), card('8', '♠')],
      [card('10', '♠')],
      [card('K', '♦')],
      [card('Q', '♦')],
      [card('J', '♦')],
      [card('10', '♦')],
      [card('9', '♦')],
      [card('8', '♦')],
    ],
    ocupadas,
  );
  assert.equal(_test.freecellMaxMovable(s), 1); // (0 + 1) × 2^0
  const err = freecell.apply(s, 0, move(tab(0, 0), tab(1)));
  assert.match(err, /até 1 carta/);
  assert.equal(s.tableau[0].length, 2); // intacto
  assert.equal(s.moves, 0);
  // Carta sozinha continua podendo mover (8♠ sobre 9♦).
  assert.equal(freecell.apply(s, 0, move(tab(0, 1), tab(6))), null);
  // Com 1 célula livre, a pilha de 2 passa.
  const s2 = freecellState(
    [[card('9', '♥'), card('8', '♠')], [card('10', '♠')], ...emptyCols(6).map(() => [card('K', '♦')])],
    [card('4', '♣'), card('5', '♣'), card('6', '♣'), null],
  );
  assert.equal(_test.freecellMaxMovable(s2), 2);
  assert.equal(freecell.apply(s2, 0, move(tab(0, 0), tab(1))), null);
});

check('freecell: coluna vazia de destino não conta como apoio no limite', () => {
  // 0 células livres, 1 coluna vazia (a de destino): limite p/ ela é 1,
  // mas p/ destino ocupado a coluna vazia apoia e o limite é 2.
  const ocupadas = [card('4', '♣'), card('5', '♣'), card('6', '♣'), card('7', '♣')];
  const montar = () => freecellState(
    [
      [card('9', '♥'), card('8', '♠')],
      [card('10', '♠')],
      [],
      [card('K', '♦')],
      [card('Q', '♦')],
      [card('J', '♦')],
      [card('10', '♦')],
      [card('9', '♦')],
    ],
    ocupadas.slice(),
  );
  const s = montar();
  assert.equal(_test.freecellMaxMovable(s), 2); // (0+1) × 2^1
  assert.equal(_test.freecellMaxMovable(s, 2), 1); // destino vazio: (0+1) × 2^0
  assert.ok(freecell.apply(s, 0, move(tab(0, 0), tab(2)))); // pilha de 2 p/ vazia: recusa
  assert.equal(freecell.apply(s, 0, move(tab(0, 0), tab(1))), null); // p/ 10♠: aceita
  // Carta sozinha p/ coluna vazia sempre pode.
  const s2 = montar();
  assert.equal(freecell.apply(s2, 0, move(tab(1, 0), tab(2))), null);
});

check('freecell: desfazer restaura movimento e pilha vazia de undo recusa', () => {
  const s = freecellState([[card('A', '♦')], ...emptyCols(7)]);
  assert.ok(freecell.apply(s, 0, { action: 'undo' }));
  assert.equal(freecell.apply(s, 0, move(tab(0, 0), { type: 'foundation', index: 2 })), null);
  assert.equal(s.foundations[2].length, 1);
  assert.equal(freecell.apply(s, 0, { action: 'undo' }), null);
  assert.equal(s.foundations[2].length, 0);
  assert.deepEqual(s.tableau[0].map((c) => `${c.r}${c.s}`), ['A♦']);
  assert.equal(s.moves, 0);
});

check('freecell: vitória com 52 nas fundações (estado manual quase completo)', () => {
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const completa = (s) => ranks.map((r) => card(r, s));
  const s = freecellState(
    [[card('K', '♣')], ...emptyCols(7)],
    [null, null, null, null],
    [completa('♠'), completa('♥'), completa('♦'), ranks.slice(0, 12).map((r) => card(r, '♣'))],
  );
  assert.equal(freecell.view(s, 0).foundationCount, 51);
  assert.equal(freecell.apply(s, 0, move(tab(0, 0), { type: 'foundation', index: 3 })), null);
  assert.equal(s.finished, true);
  assert.equal(s.winner, 0);
  assert.equal(s.won, true);
  assert.equal(s.draw, false);
  assert.equal(freecell.view(s, 0).foundationCount, 52);
  assert.equal(freecell.apply(s, 0, { action: 'undo' }), null); // desfaz até a vitória
  assert.equal(s.finished, false);
  assert.equal(s.winner, null);
});

check('freecell: newGame preserva round/session/playerIds/lastResult e redistribui', () => {
  const s = freecell.create();
  s.round = 2;
  s.session = { wins: [0], draws: 1 };
  s.playerIds = ['p9'];
  s.lastResult = { winner: 0 };
  assert.equal(freecell.apply(s, 0, { action: 'newGame' }), null);
  assert.equal(s.round, 2);
  assert.deepEqual(s.session, { wins: [0], draws: 1 });
  assert.deepEqual(s.playerIds, ['p9']);
  assert.deepEqual(s.lastResult, { winner: 0 });
  assert.deepEqual(s.tableau.map((p) => p.length), [7, 7, 7, 7, 6, 6, 6, 6]);
  assert.deepEqual(s.freeCells, [null, null, null, null]);
  assert.equal(s.moves, 0);
});

console.log(`\n${total - failures}/${total} testes passaram.`);
process.exit(failures ? 1 : 0);
