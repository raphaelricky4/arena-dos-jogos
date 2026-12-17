// Testes dos motores de Truco Mineiro e Truco Gaúcho (lib/cards-truco.js).
// Rode com: node test/cards-truco.test.js  (sai com código != 0 se falhar)
'use strict';

const assert = require('assert');
const { trucoMineiro, trucoGaucho, _test } = require('../lib/cards-truco');

let checks = 0;
function check(name, fn) {
  fn();
  checks += 1;
  console.log(`ok ${checks} - ${name}`);
}
const C = (r, s) => ({ r, s });
const ENGINES = [
  ['mineiro', trucoMineiro],
  ['gaúcho', trucoGaucho],
];

// ---------------------------------------------------------- força das cartas
check('mineiro: manilhas fixas na ordem zap > 7♥ > espadilha > pica-fumo > 3', () => {
  const f = _test.mineiroStrength;
  assert.ok(f(C('4', '♣')) > f(C('7', '♥')), 'zap (4♣) é a maior');
  assert.ok(f(C('7', '♥')) > f(C('A', '♠')), '7♥ > A♠ espadilha');
  assert.ok(f(C('A', '♠')) > f(C('7', '♦')), 'A♠ > 7♦ pica-fumo');
  assert.ok(f(C('7', '♦')) > f(C('3', '♣')), 'pica-fumo > 3');
  // Cartas comuns: 3 > 2 > A > K > J > Q > 7 > 6 > 5 > 4
  const ordem = ['3', '2', 'A', 'K', 'J', 'Q', '7', '6', '5', '4'];
  for (let i = 0; i + 1 < ordem.length; i++) {
    // Usa naipe que não vira manilha no mineiro para A, 7 e 4.
    const naipe = (r) => (r === 'A' || r === '7' ? '♣' : r === '4' ? '♥' : '♠');
    assert.ok(f(C(ordem[i], naipe(ordem[i]))) > f(C(ordem[i + 1], naipe(ordem[i + 1]))),
      `${ordem[i]} > ${ordem[i + 1]}`);
  }
  // Comuns empatam por valor (inclusive 7 e 4 que não são manilha).
  assert.strictEqual(f(C('3', '♠')), f(C('3', '♥')));
  assert.strictEqual(f(C('7', '♠')), f(C('7', '♣')));
  assert.strictEqual(f(C('4', '♥')), f(C('4', '♠')));
  assert.strictEqual(f(C('A', '♥')), f(C('A', '♦')));
});

check('gaúcho: manilhas fixas na ordem A♠ > A♣ > 7♠ > 7♦ > 3 > 2 > A♥/A♦', () => {
  const f = _test.gauchoStrength;
  assert.ok(f(C('A', '♠')) > f(C('A', '♣')), 'A♠ é a maior');
  assert.ok(f(C('A', '♣')) > f(C('7', '♠')), 'A♣ > 7♠');
  assert.ok(f(C('7', '♠')) > f(C('7', '♦')), '7♠ > 7♦');
  assert.ok(f(C('7', '♦')) > f(C('3', '♣')), '7♦ > 3');
  assert.ok(f(C('3', '♠')) > f(C('2', '♠')), '3 > 2');
  assert.ok(f(C('2', '♠')) > f(C('A', '♥')), '2 > A♥');
  assert.strictEqual(f(C('A', '♥')), f(C('A', '♦')), 'A♥ empata com A♦');
  assert.ok(f(C('A', '♦')) > f(C('K', '♠')), 'A♦ > K');
  assert.ok(f(C('K', '♠')) > f(C('J', '♠')) && f(C('J', '♠')) > f(C('Q', '♠')), 'K > J > Q');
  assert.ok(f(C('Q', '♠')) > f(C('7', '♥')), 'Q > 7♥');
  assert.strictEqual(f(C('7', '♥')), f(C('7', '♣')), '7♥ empata com 7♣');
  assert.ok(f(C('7', '♣')) > f(C('6', '♠')) && f(C('6', '♠')) > f(C('5', '♠')) && f(C('5', '♠')) > f(C('4', '♣')), '7 > 6 > 5 > 4');
  assert.strictEqual(f(C('4', '♣')), f(C('4', '♥')), 'no gaúcho o 4♣ é carta comum');
});

check('baralho de 40 sem repetição nos dois jogos', () => {
  const deck = _test.deck40();
  assert.strictEqual(deck.length, 40);
  assert.strictEqual(new Set(deck.map(_test.cardKey)).size, 40);
  for (const c of deck) assert.ok(_test.RANKS.includes(c.r), `valor fora do baralho: ${c.r}`);
});

// ---------------------------------------------------------- estado inicial
for (const [nome, engine] of ENGINES) {
  check(`${nome}: distribuição de 3 cartas, estado completo e serializável`, () => {
    const s = engine.create(4);
    assert.deepStrictEqual(s.hands.map((h) => h.length), [3, 3, 3, 3]);
    const todas = s.hands.flat().map(_test.cardKey);
    assert.strictEqual(new Set(todas).size, 12, 'nenhuma carta repetida na mesa');
    assert.deepStrictEqual(s.score, [0, 0]);
    assert.deepStrictEqual(s.active, [true, true, true, true]);
    assert.strictEqual(s.phase, 'play');
    assert.strictEqual(s.stake, 1);
    assert.strictEqual(s.pendingRaise, null);
    assert.strictEqual(s.finished, false);
    assert.strictEqual(s.winner, null);
    assert.strictEqual(s.draw, false);
    assert.strictEqual(s.winningSeats, null);
    assert.ok(typeof s.help === 'string' && s.help.length > 50, 'campo help com resumo das regras');
    assert.ok(s.message.length > 0);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(s)), s, 'estado é JSON serializável');
  });
}

check('gaúcho: help e mensagem inicial avisam que flor e envido estão fora', () => {
  const s = trucoGaucho.create(4);
  assert.match(s.help, /flor/i);
  assert.match(s.help, /envido/i);
  assert.match(s.message, /flor/i);
  assert.match(s.message, /envido/i);
});

// ---------------------------------------------------------- jogadas básicas
for (const [nome, engine] of ENGINES) {
  check(`${nome}: jogada fora da vez é recusada e não altera a mão`, () => {
    const s = engine.create(4);
    const outro = (s.turn + 1) % 4;
    assert.deepStrictEqual(engine.legal(s, outro), []);
    const antes = JSON.stringify(s.hands);
    const err = engine.apply(s, outro, { action: 'play', index: 0 });
    assert.ok(typeof err === 'string' && err.length > 0, 'apply devolve erro');
    assert.strictEqual(JSON.stringify(s.hands), antes);
    assert.strictEqual(s.trick.length, 0);
    // E a jogada de quem está na vez funciona.
    assert.strictEqual(engine.apply(s, s.turn, { action: 'play', index: 0 }), null);
    assert.strictEqual(s.trick.length, 1);
  });
}

check('mineiro: zap vence a vaza contra 7♥, 3 e 3', () => {
  const s = trucoMineiro.create(4);
  s.hands = [[C('4', '♣'), C('4', '♥'), C('5', '♥')], [C('7', '♥'), C('4', '♦'), C('5', '♦')],
             [C('3', '♠'), C('6', '♠'), C('6', '♥')], [C('3', '♥'), C('6', '♦'), C('6', '♣')]];
  s.turn = 0; s.leader = 0;
  for (let p = 0; p < 4; p++) assert.strictEqual(trucoMineiro.apply(s, p, { action: 'play', index: 0 }), null);
  assert.deepStrictEqual(s.trickResults, [0]);
  assert.strictEqual(s.turn, 0, 'quem fez a vaza começa a próxima');
});

check('gaúcho: A♠ vence a vaza contra A♣, 7♠ e 7♦', () => {
  const s = trucoGaucho.create(4);
  s.hands = [[C('A', '♠'), C('4', '♥'), C('5', '♥')], [C('A', '♣'), C('4', '♦'), C('5', '♦')],
             [C('7', '♠'), C('6', '♠'), C('6', '♥')], [C('7', '♦'), C('6', '♦'), C('6', '♣')]];
  s.turn = 0; s.leader = 0;
  for (let p = 0; p < 4; p++) assert.strictEqual(trucoGaucho.apply(s, p, { action: 'play', index: 0 }), null);
  assert.deepStrictEqual(s.trickResults, [0]);
});

check('canga: regras de desempate da mão', () => {
  const base = { leader: 1 };
  assert.strictEqual(_test.handWinner({ ...base, trickResults: [null, 1] }), 1, 'canga na 1ª, 2ª decide');
  assert.strictEqual(_test.handWinner({ ...base, trickResults: [null, null] }), null, 'duas cangas: 3ª decide');
  assert.strictEqual(_test.handWinner({ ...base, trickResults: [0, null] }), null, '1ª feita e 2ª cangada: vai p/ 3ª');
  assert.strictEqual(_test.handWinner({ ...base, trickResults: [0, 1, null] }), 0, '1x1 e 3ª cangada: vale a 1ª');
  assert.strictEqual(_test.handWinner({ ...base, trickResults: [null, null, null] }), 1, 'tudo cangado: quem começou (assento 1) leva');
  assert.strictEqual(_test.handWinner({ ...base, trickResults: [0, 0] }), 0);
});

// ---------------------------------------------------------- truco / correr
for (const [nome, engine] of ENGINES) {
  check(`${nome}: truco aceito vale 3 e a vez volta para quem pediu`, () => {
    const s = engine.create(4);
    const pedinte = s.turn;
    assert.ok(engine.legal(s, pedinte).some((m) => m.action === 'raise'));
    assert.strictEqual(engine.apply(s, pedinte, { action: 'raise' }), null);
    assert.strictEqual(s.pendingRaise.proposed, 3);
    assert.strictEqual(s.pendingRaise.byTeam, pedinte % 2);
    const respondente = s.turn;
    assert.strictEqual(respondente % 2, 1 - (pedinte % 2), 'responde a outra dupla');
    assert.deepStrictEqual(engine.legal(s, respondente).map((m) => m.action), ['accept', 'fold', 'reraise']);
    assert.strictEqual(engine.apply(s, respondente, { action: 'accept' }), null);
    assert.strictEqual(s.stake, 3);
    assert.strictEqual(s.pendingRaise, null);
    assert.strictEqual(s.turn, pedinte);
    // Quem pediu por último não pode aumentar de novo; a outra dupla pode pedir seis.
    assert.ok(!engine.legal(s, pedinte).some((m) => m.action === 'raise'));
    assert.strictEqual(engine.apply(s, pedinte, { action: 'play', index: 0 }), null);
    assert.ok(engine.legal(s, s.turn).some((m) => m.action === 'raise'), 'outra dupla pode pedir seis');
  });

  check(`${nome}: correr do truco entrega 1 ponto e abre handEnd`, () => {
    const s = engine.create(4);
    const pedinte = s.turn;
    assert.strictEqual(engine.apply(s, pedinte, { action: 'raise' }), null);
    assert.strictEqual(engine.apply(s, s.turn, { action: 'fold' }), null);
    assert.strictEqual(s.phase, 'handEnd');
    assert.strictEqual(s.score[pedinte % 2], 1);
    assert.strictEqual(s.score[1 - (pedinte % 2)], 0);
    assert.strictEqual(s.lastHand.points, 1);
    assert.strictEqual(s.finished, false);
  });

  check(`${nome}: aumentar p/ seis e correr entrega os 3 do truco aceito`, () => {
    const s = engine.create(4);
    const pedinte = s.turn;
    assert.strictEqual(engine.apply(s, pedinte, { action: 'raise' }), null); // truco
    assert.strictEqual(engine.apply(s, s.turn, { action: 'reraise' }), null); // seis
    assert.strictEqual(s.pendingRaise.proposed, 6);
    assert.strictEqual(s.stake, 3);
    assert.strictEqual(engine.apply(s, s.turn, { action: 'fold' }), null); // dupla do pedinte corre
    assert.strictEqual(s.score[1 - (pedinte % 2)], 3, 'quem pediu seis leva 3');
    assert.strictEqual(s.phase, 'handEnd');
  });

  check(`${nome}: handEnd só o anfitrião/assento da vez puxa a próxima mão`, () => {
    const s = engine.create(4);
    assert.strictEqual(engine.apply(s, s.turn, { action: 'raise' }), null);
    assert.strictEqual(engine.apply(s, s.turn, { action: 'fold' }), null);
    assert.strictEqual(s.phase, 'handEnd');
    const anfitriao = s.turn;
    const outro = (anfitriao + 1) % 4;
    assert.deepStrictEqual(engine.legal(s, anfitriao), [{ action: 'nextHand' }]);
    assert.deepStrictEqual(engine.legal(s, outro), []);
    assert.ok(engine.apply(s, outro, { action: 'nextHand' }), 'outro assento não puxa');
    const maoAntes = s.handNumber;
    assert.strictEqual(engine.apply(s, anfitriao, { action: 'nextHand' }), null);
    assert.strictEqual(s.handNumber, maoAntes + 1);
    assert.strictEqual(s.phase, 'play');
    assert.deepStrictEqual(s.hands.map((h) => h.length), [3, 3, 3, 3]);
    assert.strictEqual(s.stake, 1);
  });

  check(`${nome}: mão de onze vale 3 e não pode pedir truco`, () => {
    const s = engine.create(4);
    s.score = [11, 4];
    s.phase = 'handEnd';
    s.turn = 0;
    assert.strictEqual(engine.apply(s, 0, { action: 'nextHand' }), null);
    assert.strictEqual(s.maoDeOnze, true);
    assert.strictEqual(s.stake, 3);
    assert.ok(!engine.legal(s, s.turn).some((m) => m.action === 'raise'));
    assert.ok(engine.apply(s, s.turn, { action: 'raise' }), 'pedir truco na mão de onze é recusado');
  });
}

check('cadeia truco → seis → aceitar devolve a vez a quem ia jogar a carta', () => {
  // Regressão: voltar a vez para quem aumentou por último fazia um assento
  // jogar duas vezes na mesma vaza e outro ficar sem carta (bot travava).
  const s = trucoMineiro.create(4);
  s.hands = [[C('A', '♣'), C('4', '♥'), C('5', '♥')], [C('K', '♠'), C('4', '♦'), C('5', '♦')],
             [C('Q', '♠'), C('6', '♠'), C('6', '♥')], [C('Q', '♣'), C('6', '♦'), C('6', '♣')]];
  s.leader = 3; s.turn = 3;
  assert.strictEqual(trucoMineiro.apply(s, 3, { action: 'play', index: 0 }), null);
  assert.strictEqual(trucoMineiro.apply(s, 0, { action: 'play', index: 0 }), null);
  assert.strictEqual(trucoMineiro.apply(s, 1, { action: 'raise' }), null); // truco
  assert.strictEqual(s.turn, 2);
  assert.strictEqual(trucoMineiro.apply(s, 2, { action: 'reraise' }), null); // seis
  assert.strictEqual(s.turn, 3);
  assert.strictEqual(trucoMineiro.apply(s, 3, { action: 'accept' }), null);
  assert.strictEqual(s.stake, 6);
  assert.strictEqual(s.turn, 1, 'vez volta para o assento 1, que ia jogar');
  assert.strictEqual(trucoMineiro.apply(s, 1, { action: 'play', index: 0 }), null);
  assert.strictEqual(s.turn, 2);
  assert.strictEqual(trucoMineiro.apply(s, 2, { action: 'play', index: 0 }), null);
  assert.deepStrictEqual(s.lastTrick.cards.map((t) => t.seat).sort(), [0, 1, 2, 3],
    'cada assento jogou uma carta na vaza');
  assert.deepStrictEqual(s.hands.map((h) => h.length), [2, 2, 2, 2]);
});

// ---------------------------------------------------------- view sem vazamento
for (const [nome, engine] of ENGINES) {
  check(`${nome}: view não vaza mão alheia nem playerIds`, () => {
    const s = engine.create(4);
    s.playerIds = ['id-0', 'id-1', 'id-2', 'id-3'];
    s.hands = [[C('5', '♠'), C('6', '♥'), C('Q', '♦')], [C('5', '♦'), C('6', '♣'), C('Q', '♠')],
               [C('5', '♣'), C('6', '♦'), C('Q', '♥')], [C('5', '♥'), C('6', '♠'), C('Q', '♣')]];
    s.trick = [];
    s.lastMove = null;
    const v = engine.view(s, 0);
    assert.strictEqual(v.hands, undefined);
    assert.strictEqual(v.playerIds, undefined);
    assert.deepStrictEqual(v.myHand, s.hands[0]);
    assert.deepStrictEqual(v.handCounts, [3, 3, 3, 3]);
    const texto = JSON.stringify(v);
    for (const segredo of ['5♦', '6♣', 'Q♠', '5♣', '5♥', 'id-1']) {
      assert.ok(!texto.includes(segredo), `view vazou ${segredo}`);
    }
    // Mexer na view não altera o estado real.
    v.myHand[0].r = '3';
    assert.strictEqual(s.hands[0][0].r, '5');
  });
}

// ---------------------------------------------------------- bots
function botStep(engine, s) {
  const p = s.turn;
  const mv = engine.bot(s, p);
  assert.ok(mv, `bot sem jogada na fase ${s.phase} (assento ${p})`);
  const legal = engine.legal(s, p);
  assert.ok(
    legal.some((m) => m.action === mv.action && (m.action !== 'play' || m.index === mv.index)),
    `bot jogou ilegal: ${JSON.stringify(mv)} em ${JSON.stringify(legal.map((m) => m.action))}`,
  );
  const err = engine.apply(s, p, mv);
  assert.strictEqual(err, null, `apply recusou jogada do bot: ${err}`);
}

for (const [nome, engine] of ENGINES) {
  check(`${nome}: mão completa só com bots até handEnd ou fim da partida`, () => {
    const s = engine.create(4);
    let passos = 0;
    while (s.phase !== 'handEnd' && !s.finished && passos < 200) {
      botStep(engine, s);
      passos += 1;
    }
    assert.ok(passos < 200, 'mão dos bots não terminou dentro do teto de passos');
    assert.ok(s.phase === 'handEnd' || s.finished);
    assert.ok(s.score[0] + s.score[1] > 0, 'alguém pontuou na mão');
    assert.ok(s.lastHand && s.lastHand.points >= 1);
  });

  check(`${nome}: partidas de bots até alguém fazer 12 (teto de passos)`, () => {
    for (let partida = 0; partida < 5; partida++) {
      const s = engine.create(4);
      let passos = 0;
      while (!s.finished && passos < 5000) {
        botStep(engine, s);
        passos += 1;
      }
      assert.ok(s.finished, `partida ${partida} não acabou em 5000 passos (placar ${s.score})`);
      assert.strictEqual(s.draw, false);
      assert.ok(Array.isArray(s.winningSeats) && s.winningSeats.length === 2);
      assert.ok(s.winningSeats.includes(s.winner), 'winner é um dos winningSeats');
      assert.strictEqual(s.winningSeats[0] % 2, s.winningSeats[1] % 2, 'winningSeats são da mesma dupla');
      const time = s.winningSeats[0] % 2;
      assert.deepStrictEqual(s.winningSeats, time === 0 ? [0, 2] : [1, 3]);
      assert.strictEqual(s.score[time], 12, 'dupla vencedora chegou a 12');
      assert.ok(s.score[1 - time] < 12);
      assert.deepStrictEqual(engine.legal(s, 0), [], 'sem jogadas depois do fim');
      assert.ok(engine.apply(s, 0, { action: 'play', index: 0 }), 'apply recusa depois do fim');
    }
  });
}

console.log(`\n${checks} testes passaram: truco mineiro e truco gaúcho ok.`);
