// Testes da família buraco/canastra/cacheta: node test/cards-meld.test.js
'use strict';
const assert = require('assert');
const {
  buracoAberto, buracoFechado, buracoSTBL, cacheta, canastra, _test,
} = require('../lib/cards-meld');

let count = 0;
function check(name, fn) {
  fn();
  count++;
  console.log(`ok ${count} - ${name}`);
}
const C = (r, s) => ({ r, s });

// ------------------------------------------------------------- distribuição
check('buraco aberto: 4x11, 2 mortos de 11, monte 42, 4 coringas (108 cartas)', () => {
  const s = buracoAberto.create(4);
  assert.deepStrictEqual(s.hands.map((h) => h.length), [11, 11, 11, 11]);
  assert.deepStrictEqual(s.mortos.map((m) => m.length), [11, 11]);
  assert.strictEqual(s.stock.length, 42);
  const all = [...s.hands.flat(), ...s.mortos.flat(), ...s.stock];
  assert.strictEqual(all.length, 108);
  assert.strictEqual(all.filter((c) => c.r === 'JK').length, 4);
  assert.strictEqual(s.phase, 'draw');
  assert.ok(s.help.includes('1500'));
});

check('canastra e STBL distribuem igual ao buraco', () => {
  for (const engine of [canastra, buracoSTBL, buracoFechado]) {
    const s = engine.create(4);
    assert.deepStrictEqual(s.hands.map((h) => h.length), [11, 11, 11, 11]);
    assert.strictEqual(s.stock.length, 42);
  }
  assert.strictEqual(buracoSTBL.create(4).allowSets, false);
  assert.strictEqual(buracoFechado.create(4).openDiscard, false);
});

check('cacheta: 9 cartas, vira define coringa seguinte; 6 jogadores usa 2 baralhos', () => {
  const s = cacheta.create(3);
  assert.deepStrictEqual(s.hands.map((h) => h.length), [9, 9, 9]);
  assert.notStrictEqual(s.vira.r, 'JK');
  assert.strictEqual(s.wildRank, _test.nextRank(s.vira.r));
  assert.strictEqual(s.hands.flat().length + s.stock.length + 1, 54); // 52 + 2 JK
  const s6 = cacheta.create(6);
  assert.deepStrictEqual(s6.hands.map((h) => h.length), [9, 9, 9, 9, 9, 9]);
  assert.strictEqual(s6.hands.flat().length + s6.stock.length + 1, 108); // 2x(52+2)
  assert.strictEqual(_test.nextRank('5'), '6');
  assert.strictEqual(_test.nextRank('K'), 'A');
});

// ------------------------------------------------------------------- melds
check('validateMeld: sequência, trinca, curinga 2/JK, inválidos', () => {
  assert.deepStrictEqual(_test.validateMeld([C('3', '♠'), C('4', '♠'), C('5', '♠')]),
    { type: 'seq', clean: true, wilds: 0 });
  assert.strictEqual(_test.validateMeld([C('K', '♠'), C('K', '♥'), C('K', '♦')]).type, 'set');
  assert.strictEqual(_test.validateMeld([C('3', '♠'), C('5', '♠'), C('2', '♥')]).clean, false);
  assert.strictEqual(_test.validateMeld([C('3', '♠'), C('4', '♠'), C('JK', '★')]).clean, false);
  // 2 do naipe na posição natural: limpo
  assert.strictEqual(_test.validateMeld([C('A', '♠'), C('2', '♠'), C('3', '♠')]).clean, true);
  // Ás alto Q-K-A; K-A-2 não vira
  assert.ok(_test.validateMeld([C('Q', '♠'), C('K', '♠'), C('A', '♠')]));
  assert.strictEqual(_test.validateMeld([C('K', '♠'), C('A', '♠'), C('3', '♠')]), null);
  // 2 curingas no mesmo jogo: inválido; trinca de 2: inválida; naipes misturados: inválido
  assert.strictEqual(_test.validateMeld([C('3', '♠'), C('JK', '★'), C('2', '♥')]), null);
  assert.strictEqual(_test.validateMeld([C('2', '♠'), C('2', '♥'), C('2', '♦')]), null);
  assert.strictEqual(_test.validateMeld([C('3', '♠'), C('4', '♥'), C('5', '♠')]), null);
  assert.strictEqual(_test.validateMeld([C('3', '♠'), C('4', '♠')]), null);
});

check('meld válido baixa e meld inválido é recusado sem mudar a mão', () => {
  const s = buracoAberto.create(4);
  s.turn = 0; s.phase = 'play';
  s.hands[0] = [C('3', '♠'), C('4', '♠'), C('5', '♠'), C('9', '♦'), C('K', '♥')];
  assert.ok(buracoAberto.apply(s, 0, { action: 'meld', indexes: [0, 1, 3] })); // erro
  assert.strictEqual(s.hands[0].length, 5);
  assert.strictEqual(buracoAberto.apply(s, 0, { action: 'meld', indexes: [0, 1, 2] }), null);
  assert.strictEqual(s.melds[0].length, 1);
  assert.strictEqual(s.hands[0].length, 2);
  // acrescentar carta que encaixa / que não encaixa
  s.hands[0] = [C('6', '♠'), C('9', '♦'), C('K', '♥')];
  assert.ok(buracoAberto.apply(s, 0, { action: 'addToMeld', meldIndex: 0, index: 1 }));
  assert.strictEqual(buracoAberto.apply(s, 0, { action: 'addToMeld', meldIndex: 0, index: 0 }), null);
  assert.strictEqual(s.melds[0][0].cards.length, 4);
});

check('STBL recusa trinca e aceita sequência', () => {
  const s = buracoSTBL.create(4);
  s.turn = 0; s.phase = 'play';
  s.hands[0] = [C('K', '♠'), C('K', '♥'), C('K', '♦'), C('9', '♦'), C('8', '♥')];
  const err = buracoSTBL.apply(s, 0, { action: 'meld', indexes: [0, 1, 2] });
  assert.ok(err && err.includes('STBL'));
  s.hands[0] = [C('3', '♠'), C('4', '♠'), C('5', '♠'), C('9', '♦'), C('8', '♥')];
  assert.strictEqual(buracoSTBL.apply(s, 0, { action: 'meld', indexes: [0, 1, 2] }), null);
});

check('pegar o lixo pega o lixo inteiro; comprar do monte pega 1', () => {
  const s = buracoAberto.create(4);
  s.turn = 0; s.phase = 'draw';
  s.discard = [C('3', '♠'), C('9', '♦'), C('K', '♥')];
  const before = s.hands[0].length;
  assert.strictEqual(buracoAberto.apply(s, 0, { action: 'drawDiscard' }), null);
  assert.strictEqual(s.hands[0].length, before + 3);
  assert.strictEqual(s.discard.length, 0);
  assert.strictEqual(s.phase, 'play');
});

// ------------------------------------------------------ morto / bater / fim
check('zerar a 1ª vez pega o morto; bater sem canastra é recusado', () => {
  const s = buracoAberto.create(4);
  s.turn = 0; s.phase = 'play';
  s.hands[0] = [C('3', '♠'), C('4', '♠'), C('5', '♠')];
  assert.strictEqual(buracoAberto.apply(s, 0, { action: 'meld', indexes: [0, 1, 2] }), null);
  assert.strictEqual(s.mortoTaken[0], true);
  assert.strictEqual(s.hands[0].length, 11); // morto na mão, turno continua
  assert.strictEqual(s.turn, 0);
  // Agora com morto pego e sem canastra: baixar tudo é recusado.
  s.hands[0] = [C('7', '♥'), C('8', '♥'), C('9', '♥')];
  assert.ok(buracoAberto.apply(s, 0, { action: 'meld', indexes: [0, 1, 2] }));
  assert.strictEqual(s.hands[0].length, 3);
  // Descartar a última também é recusado.
  s.hands[0] = [C('7', '♥')];
  assert.ok(buracoAberto.apply(s, 0, { action: 'discard', index: 0 }));
});

check('bater com canastra encerra a mão e pontua; nextHand redistribui', () => {
  const s = buracoAberto.create(4);
  s.turn = 0; s.phase = 'play';
  s.mortoTaken = [true, false];
  s.melds[0] = [{ cards: ['3', '4', '5', '6', '7', '8', '9'].map((r) => C(r, '♠')) }]; // limpa
  s.hands = [[C('K', '♥')], [C('K', '♦')], [C('Q', '♣')], [C('J', '♣')]];
  assert.strictEqual(buracoAberto.apply(s, 0, { action: 'discard', index: 0 }), null);
  assert.strictEqual(s.phase, 'handEnd');
  // Dupla 0: canastra limpa 200 + cartas (5*5+10+10=45) - mão do parceiro (Q=10) = 235
  // Dupla 1: - (K+J = 20)
  assert.deepStrictEqual(s.lastHand.scores, [235, -20]);
  assert.deepStrictEqual(s.score, [235, -20]);
  assert.deepStrictEqual(s.lastHand.canastras, [[200], []]);
  assert.deepStrictEqual(buracoAberto.legal(s, 2), [{ action: 'nextHand' }]);
  assert.strictEqual(buracoAberto.apply(s, 2, { action: 'nextHand' }), null);
  assert.strictEqual(s.handNumber, 2);
  assert.deepStrictEqual(s.hands.map((h) => h.length), [11, 11, 11, 11]);
  assert.deepStrictEqual(s.score, [235, -20]);
});

check('canastra limpa vale 200 e suja vale 100 na contagem (monte acabando)', () => {
  assert.strictEqual(_test.canastraBonus(['3', '4', '5', '6', '7', '8', '9'].map((r) => C(r, '♠'))), 200);
  assert.strictEqual(_test.canastraBonus(
    [...['3', '4', '5', '6', '7', '8'].map((r) => C(r, '♥')), C('JK', '★')]), 100);
  assert.strictEqual(_test.canastraBonus(['3', '4', '5', '6', '7', '8'].map((r) => C(r, '♠'))), 0);
  const s = canastra.create(4);
  s.turn = 1; s.phase = 'draw'; s.stock = [];
  s.melds[0] = [{ cards: ['3', '4', '5', '6', '7', '8', '9'].map((r) => C(r, '♠')) }]; // 200+45
  s.melds[1] = [{ cards: [...['3', '4', '5', '6', '7', '8'].map((r) => C(r, '♥')), C('JK', '★')] }]; // 100+55
  s.hands = [[C('K', '♣')], [C('K', '♦')], [C('K', '♥')], [C('K', '♠')]]; // -20 por dupla
  assert.strictEqual(canastra.apply(s, 1, { action: 'drawStock' }), null);
  assert.strictEqual(s.phase, 'handEnd');
  assert.deepStrictEqual(s.lastHand.scores, [225, 135]);
  assert.deepStrictEqual(s.lastHand.canastras, [[200], [100]]);
});

check('partida até 1500: finished, winner e winningSeats da dupla', () => {
  const s = buracoAberto.create(4);
  s.score = [1490, 100];
  s.turn = 0; s.phase = 'draw'; s.stock = [];
  s.melds[0] = [{ cards: ['3', '4', '5', '6', '7', '8', '9'].map((r) => C(r, '♠')) }];
  s.hands = [[], [], [], []];
  assert.strictEqual(buracoAberto.apply(s, 0, { action: 'drawStock' }), null);
  assert.strictEqual(s.finished, true);
  assert.strictEqual(s.winner, 0);
  assert.deepStrictEqual(s.winningSeats, [0, 2]);
});

// --------------------------------------------------------------------- view
check('view não vaza mão alheia, monte nem mortos; lixo fechado só contagem', () => {
  const s = buracoFechado.create(4);
  s.hands[1] = [C('A', '♠')];
  s.discard = [C('7', '♦'), C('8', '♦')];
  s.lastMove = { seat: 3, action: 'discard', card: C('8', '♦') };
  const v = buracoFechado.view(s, 0);
  assert.strictEqual(v.hands, undefined);
  assert.strictEqual(v.stock, undefined);
  assert.strictEqual(v.discard, undefined);
  assert.strictEqual(v.mortos, undefined);
  assert.deepStrictEqual(v.myHand, s.hands[0]);
  assert.deepStrictEqual(v.handCounts, [11, 1, 11, 11]);
  assert.strictEqual(v.stockCount, 42);
  assert.strictEqual(v.discardCount, 2);
  assert.strictEqual(v.discardTop, null); // fechado: nem o topo
  assert.strictEqual(v.lastMove.card, undefined); // nem o último descarte
  assert.deepStrictEqual(v.mortoCounts, [11, 11]);
  assert.ok(!JSON.stringify(v.myHand).includes('"A"') || s.hands[0].some((c) => c.r === 'A'));

  const aberto = buracoAberto.create(4);
  aberto.discard = [C('7', '♦'), C('8', '♦')];
  assert.deepStrictEqual(buracoAberto.view(aberto, 0).discardTop, C('8', '♦'));

  const c = cacheta.create(2);
  const cv = cacheta.view(c, 0);
  assert.strictEqual(cv.hands, undefined);
  assert.strictEqual(cv.stock, undefined);
  assert.strictEqual(cv.myHand.length, 9);
  assert.deepStrictEqual(cv.handCounts, [9, 9]);
  assert.strictEqual(cv.wildRank, c.wildRank); // vira/coringa são públicos
});

// ------------------------------------------------------------------ cacheta
check('cacheta: coringa pela vira fecha jogo; batida válida/inválida', () => {
  // Vira 5 -> coringa é 6.
  const hand = [
    C('K', '♠'), C('K', '♥'), C('K', '♦'), // trinca
    C('3', '♠'), C('4', '♠'), C('5', '♠'), // sequência
    C('7', '♥'), C('8', '♥'), C('6', '♦'), // 6 é coringa (vale 9♥)
  ];
  assert.strictEqual(_test.cachetaCanBeat(hand, '6'), true);
  assert.strictEqual(_test.cachetaCanBeat(hand, '9'), false); // sem o 6 coringa não fecha
  assert.strictEqual(_test.cachetaMeld3([C('7', '♥'), C('8', '♥'), C('JK', '★')], '6'), true);
  assert.strictEqual(_test.cachetaMeld3([C('7', '♥'), C('8', '♥'), C('9', '♥')], '6'), true);
  assert.strictEqual(_test.cachetaMeld3([C('7', '♥'), C('10', '♥'), C('JK', '★')], '6'), false);

  const s = cacheta.create(2);
  s.wildRank = '6'; s.turn = 0; s.phase = 'discard';
  s.hands[0] = [...hand, C('Q', '♣')];
  // Declarar descartando carta de um jogo: inválido e nada muda.
  assert.ok(cacheta.apply(s, 0, { action: 'discard', index: 0, declare: true }));
  assert.strictEqual(s.hands[0].length, 10);
  assert.strictEqual(s.finished, false);
  // Declarar descartando a carta solta: bate.
  assert.strictEqual(cacheta.apply(s, 0, { action: 'discard', index: 9, declare: true }), null);
  assert.strictEqual(s.finished, true);
  assert.strictEqual(s.winner, 0);
  assert.deepStrictEqual(s.winningSeats, [0]);
});

check('cacheta: sem declarar não bate; legal marca canBeat', () => {
  const s = cacheta.create(2);
  s.wildRank = '6'; s.turn = 0; s.phase = 'discard';
  s.hands[0] = [
    C('K', '♠'), C('K', '♥'), C('K', '♦'), C('3', '♠'), C('4', '♠'),
    C('5', '♠'), C('7', '♥'), C('8', '♥'), C('6', '♦'), C('Q', '♣'),
  ];
  const moves = cacheta.legal(s, 0);
  assert.strictEqual(moves.find((m) => m.index === 9).canBeat, true);
  assert.strictEqual(cacheta.apply(s, 0, { action: 'discard', index: 9 }), null);
  assert.strictEqual(s.finished, false);
  assert.strictEqual(s.turn, 1);
});

// --------------------------------------------------------------------- bots
check('bots jogam mãos de buraco aberto até handEnd/fim sem travar', () => {
  for (let hand = 0; hand < 8; hand++) {
    const s = buracoAberto.create(4);
    let steps = 0;
    while (s.phase !== 'handEnd' && !s.finished && steps < 5000) {
      const mv = buracoAberto.bot(s, s.turn);
      assert.ok(mv, `bot sem jogada na mão ${hand} (fase ${s.phase})`);
      const err = buracoAberto.apply(s, s.turn, mv);
      assert.strictEqual(err, null, `bot fez jogada ilegal ${JSON.stringify(mv)}: ${err}`);
      steps++;
    }
    assert.ok(s.phase === 'handEnd' || s.finished,
      `mão ${hand} não terminou em ${steps} passos (fase ${s.phase})`);
    assert.ok(Array.isArray(s.lastHand.scores));
  }
});

check('bots jogam buraco fechado, STBL, canastra e cacheta sem jogada ilegal', () => {
  for (const engine of [buracoFechado, buracoSTBL, canastra]) {
    const s = engine.create(4);
    let steps = 0;
    while (s.phase !== 'handEnd' && !s.finished && steps < 5000) {
      const mv = engine.bot(s, s.turn);
      assert.ok(mv);
      assert.strictEqual(engine.apply(s, s.turn, mv), null);
      steps++;
    }
    assert.ok(s.phase === 'handEnd' || s.finished, `${s.game} travou`);
  }
  const s = cacheta.create(4);
  let steps = 0;
  while (!s.finished && steps < 5000) {
    const mv = cacheta.bot(s, s.turn);
    assert.ok(mv);
    assert.strictEqual(cacheta.apply(s, s.turn, mv), null);
    steps++;
  }
  assert.ok(s.finished, 'cacheta de bots não terminou');
});

check('legal só oferece jogadas para quem está na vez', () => {
  const s = buracoAberto.create(4);
  assert.deepStrictEqual(buracoAberto.legal(s, (s.turn + 1) % 4), []);
  assert.ok(buracoAberto.legal(s, s.turn).some((m) => m.action === 'drawStock'));
  const c = cacheta.create(2);
  assert.deepStrictEqual(cacheta.legal(c, (c.turn + 1) % 2), []);
});

console.log(`\n${count} testes passaram.`);
