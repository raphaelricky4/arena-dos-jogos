// Testes dos motores de poker (Hold'em, Omaha, Draw 5) — fichas de pontos,
// sem dinheiro real. Uso: node test/cards-poker.test.js
'use strict';
const { holdem, omaha, draw5, _test } = require('../lib/cards-poker');
const { evaluate5, bestHand, compareScores, distributePots } = _test;

let failures = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) failures++;
}
// 'A♠', '10♥' -> {r, s}
const C = (txt) => ({ r: txt.slice(0, -1), s: txt.slice(-1) });
const H = (txt) => txt.trim().split(/\s+/).map(C);
const total = (s) => s.stacks.reduce((a, b) => a + b, 0) + s.pot;

// RNG determinístico para as simulações com bots serem reproduzíveis.
function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const realRandom = Math.random;

// ------------------------------------------------------------- AVALIADOR
const ladder = [
  ['carta alta', 'A♠ K♦ 9♣ 5♥ 2♠'],
  ['par', 'A♠ A♦ 9♣ 5♥ 2♠'],
  ['dois pares', 'A♠ A♦ 9♣ 9♥ 2♠'],
  ['trinca', 'A♠ A♦ A♣ 5♥ 2♠'],
  ['straight', '9♠ 8♦ 7♣ 6♥ 5♠'],
  ['flush', 'A♠ K♠ 9♠ 5♠ 2♠'],
  ['full house', 'A♠ A♦ A♣ 5♥ 5♠'],
  ['quadra', 'A♠ A♦ A♣ A♥ 2♠'],
  ['straight flush', '9♠ 8♠ 7♠ 6♠ 5♠'],
];
let ladderOk = true;
for (let i = 0; i < ladder.length; i++) {
  const ev = evaluate5(H(ladder[i][1]));
  if (ev.category !== i || ev.name !== ladder[i][0]) ladderOk = false;
  if (i > 0 && compareScores(ev.score, evaluate5(H(ladder[i - 1][1])).score) <= 0) ladderOk = false;
}
check('avaliador: ordem das 9 categorias (carta alta até straight flush)', ladderOk);

const wheel = evaluate5(H('A♠ 2♦ 3♣ 4♥ 5♠'));
const sixHigh = evaluate5(H('6♠ 5♦ 4♣ 3♥ 2♠'));
check('avaliador: roda A-2-3-4-5 é straight e perde para o straight até o 6',
  wheel.category === 4 && compareScores(wheel.score, sixHigh.score) < 0);
check('avaliador: roda de mesmo naipe é straight flush (o mais baixo)',
  evaluate5(H('A♠ 2♠ 3♠ 4♠ 5♠')).category === 8
  && compareScores(evaluate5(H('A♠ 2♠ 3♠ 4♠ 5♠')).score, evaluate5(H('6♠ 5♠ 4♠ 3♠ 2♠')).score) < 0);
check('avaliador: kicker decide par igual (A-A-K > A-A-Q)',
  compareScores(evaluate5(H('A♠ A♦ K♣ 5♥ 2♠')).score, evaluate5(H('A♣ A♥ Q♦ 5♠ 2♥')).score) > 0);
check('avaliador: kicker decide dois pares iguais',
  compareScores(evaluate5(H('K♠ K♦ 9♣ 9♥ A♠')).score, evaluate5(H('K♣ K♥ 9♦ 9♠ Q♥')).score) > 0);
check('avaliador: full house decide pela trinca, não pelo par',
  compareScores(evaluate5(H('K♠ K♦ K♣ 2♥ 2♠')).score, evaluate5(H('Q♠ Q♦ Q♣ A♥ A♠')).score) > 0);
check('avaliador: flush decide carta a carta',
  compareScores(evaluate5(H('A♠ K♠ 9♠ 5♠ 2♠')).score, evaluate5(H('A♥ Q♥ 9♥ 5♥ 2♥')).score) > 0);
check('avaliador: quadra decide pelo kicker; naipes não desempatam',
  compareScores(evaluate5(H('9♠ 9♦ 9♣ 9♥ A♠')).score, evaluate5(H('9♠ 9♦ 9♣ 9♥ K♠')).score) > 0
  && compareScores(evaluate5(H('A♠ K♦ 9♣ 5♥ 2♠')).score, evaluate5(H('A♥ K♠ 9♦ 5♣ 2♥')).score) === 0);

// ------------------------------------------------- MELHOR MÃO POR VARIANTE
check('holdem: melhor 5 de 7 acha o royal flush',
  bestHand(H('A♠ K♠'), H('Q♠ J♠ 10♠ 2♦ 3♣'), 'holdem').category === 8);
// Omaha: 4 cartas do mesmo naipe na mão NÃO fazem flush (só 2 da mão contam),
// e a roda usando 1 carta da mão também não vale.
const omahaTrap = bestHand(H('A♠ K♠ Q♠ J♠'), H('10♠ 2♥ 3♦ 4♣ 5♥'), 'omaha');
check('omaha: exatamente 2 da mão + 3 da mesa (sem flush/straight com 4 da mão)',
  omahaTrap.category === 0, omahaTrap.name);
const omahaFull = bestHand(H('A♠ A♥ K♦ Q♣'), H('A♦ K♠ K♥ 2♣ 3♦'), 'omaha');
check('omaha: full house usando 2 da mão + 3 da mesa',
  omahaFull.category === 6 && omahaFull.score[1] === 14);

// ------------------------------------------------------------ SIDE POTS
const side = distributePots([100, 300, 300], [true, true, true],
  [evaluate5(H('A♠ A♦ K♣ 5♥ 2♠')).score,
   evaluate5(H('K♠ K♦ 9♣ 5♥ 2♠')).score,
   evaluate5(H('Q♠ Q♦ 9♣ 5♥ 2♠')).score], 0);
check('side pots: all-in curto só ganha o pot principal; o resto vai ao 2º',
  JSON.stringify(side.payouts) === '[300,400,0]'
  && side.payouts.reduce((a, b) => a + b, 0) === 700);
const oddSplit = distributePots([15, 15, 15], [true, true, true],
  [evaluate5(H('A♠ K♦ 9♣ 5♥ 2♠')).score, evaluate5(H('A♥ K♠ 9♦ 5♣ 2♥')).score,
   evaluate5(H('Q♠ J♦ 9♣ 5♥ 2♠')).score], 0);
check('side pots: empate divide o pot ímpar e a ficha extra não some',
  oddSplit.payouts.reduce((a, b) => a + b, 0) === 45
  && Math.abs(oddSplit.payouts[0] - oddSplit.payouts[1]) === 1
  && oddSplit.payouts[2] === 0);

// ------------------------------------------------------- CRIAÇÃO / BLINDS
{
  const s = holdem.create(3);
  check('holdem: 3 jogadores, stack 1000, blinds 10/20, pot 30, mão 1 de 30',
    s.stacks.join() === '1000,990,980' && s.pot === 30 && s.currentBet === 20
    && s.handNumber === 1 && s.maxHands === 30 && s.phase === 'preflop'
    && s.hands.every((h) => h.length === 2) && total(s) === 3000);
  check('holdem: primeiro a agir é quem está depois do big blind',
    s.turn === 0 && s.dealer === 0 && s.smallBlindSeat === 1 && s.bigBlindSeat === 2);
  const o = omaha.create(6);
  check('omaha: 6 jogadores com 4 cartas cada',
    o.hands.every((h) => h.length === 4) && total(o) === 6000);
  const d = draw5.create(2);
  check('draw5: 2 jogadores com 5 cartas, sem mesa, dealer é small blind no heads-up',
    d.hands.every((h) => h.length === 5) && d.board.length === 0
    && d.smallBlindSeat === 0 && d.bigBlindSeat === 1 && d.turn === 0);
  check('clamp: playerCount fora de 2..6 é ajustado',
    holdem.create(99).stacks.length === 6 && holdem.create(1).stacks.length === 2);
}

// ------------------------------------------------- VALIDAÇÃO DE APOSTAS
{
  const s = holdem.create(2); // dealer/SB assento 0 (10), BB assento 1 (20)
  check('validação: jogar fora da vez é recusado',
    typeof holdem.apply(s, 1, { action: 'call' }) === 'string');
  check('validação: check enfrentando aposta é recusado',
    typeof holdem.apply(s, 0, { action: 'check' }) === 'string');
  const before = JSON.stringify([s.stacks, s.bets, s.pot]);
  const lowRaise = holdem.apply(s, 0, { action: 'raise', amount: 20 }); // total 30 < 40
  const highRaise = holdem.apply(s, 0, { action: 'raise', amount: 2000 }); // > stack
  check('validação: raise abaixo do mínimo e acima do stack são recusados sem mexer no estado',
    typeof lowRaise === 'string' && typeof highRaise === 'string'
    && JSON.stringify([s.stacks, s.bets, s.pot]) === before, lowRaise);
  check('validação: raise mínimo (amount adicional) é aceito',
    holdem.apply(s, 0, { action: 'raise', amount: 30 }) === null
    && s.currentBet === 40 && s.bets[0] === 40 && total(s) === 2000);
  check('validação: call sem aposta para pagar é recusado (big blind deu call antes?)',
    typeof holdem.apply(s, 1, { action: 'raise', amount: 10 }) === 'string'); // total 30 < 40+20
  check('fluxo: big blind paga e o flop abre com o big blind agindo primeiro',
    holdem.apply(s, 1, { action: 'call' }) === null
    && s.phase === 'flop' && s.board.length === 3 && s.turn === 1 && s.pot === 80);
}

// ------------------------------------------- FOLD DE TODOS MENOS UM / NEXT
{
  const s = holdem.create(3);
  check('fold: assento 0 corre', holdem.apply(s, 0, { action: 'fold' }) === null);
  check('fold: small blind corre e o big blind leva o pot sem showdown',
    holdem.apply(s, 1, { action: 'fold' }) === null
    && s.phase === 'handEnd' && s.pot === 0
    && s.stacks.join() === '1000,990,1010'
    && s.lastHand.reason === 'fold' && s.revealedHands === null && total(s) === 3000);
  check('handEnd: legal é nextHand para assento ativo',
    JSON.stringify(holdem.legal(s, 2)) === '[{"action":"nextHand"}]');
  check('handEnd: qualquer assento ativo puxa a próxima mão e o dealer gira',
    holdem.apply(s, 2, { action: 'nextHand' }) === null
    && s.handNumber === 2 && s.dealer === 1 && s.smallBlindSeat === 2
    && s.bigBlindSeat === 0 && s.pot === 30 && total(s) === 3000);
}

// --------------------------------------- ALL-IN, RUNOUT E SIDE POT REAL
{
  const s = holdem.create(2);
  const allIn = holdem.apply(s, 0, { action: 'raise', amount: s.stacks[0] });
  check('all-in via raise pelo stack inteiro',
    allIn === null && s.allIn[0] && s.stacks[0] === 0 && s.currentBet === 1000);
  check('all-in pago abre todas as ruas e vai ao showdown conservando fichas',
    holdem.apply(s, 1, { action: 'call' }) === null
    && s.phase === 'handEnd' && s.board.length === 5 && s.pot === 0
    && total(s) === 2000 && s.lastHand.reason === 'showdown'
    && s.revealedHands.every((h) => h && h.length === 2));
}
{
  // Stacks diferentes: 100 / 300 / 300, todos all-in. O curto tem a melhor
  // mão e só pode ganhar o pot principal (300); o side pot (400) é do 2º.
  const s = holdem.create(3, { stacks: [100, 300, 300] });
  s.hands = [H('A♠ A♥'), H('K♠ K♥'), H('Q♠ Q♥')];
  s.deck = [...H('2♣ 7♦ 9♥ J♣ 3♠'), ...s.deck];
  const errs = [
    holdem.apply(s, 0, { action: 'raise', amount: 100 }), // all-in, total 100
    holdem.apply(s, 1, { action: 'raise', amount: 290 }), // all-in, total 300
    holdem.apply(s, 2, { action: 'call' }),               // paga 280, all-in
  ];
  check('side pot na mesa: all-ins com stacks diferentes pagam certo e conservam fichas',
    errs.every((e) => e === null) && s.phase === 'handEnd'
    && s.stacks.join() === '300,400,0' && total(s) === 700,
    `stacks=${s.stacks} errs=${errs}`);
  check('quem fica sem fichas sai da mesa (active=false) mas continua na sala',
    s.active.join() === 'true,true,false'
    && holdem.legal(s, 2).length === 0
    && typeof holdem.apply(s, 2, { action: 'nextHand' }) === 'string');
  check('próxima mão heads-up entre os dois com fichas',
    holdem.apply(s, 0, { action: 'nextHand' }) === null
    && s.hands[2].length === 0 && s.pot === 30 && total(s) === 700);
}

// ------------------------------------------------------------ VIEW SEGURA
{
  const s = holdem.create(3);
  const v = holdem.view(s, 0);
  const oppCards = [...s.hands[1], ...s.hands[2]].map((c) => c.r + c.s);
  const serialized = JSON.stringify(v);
  check('view: esconde mãos alheias e o baralho antes do showdown',
    !('hands' in v) && !('deck' in v) && v.revealedHands === null
    && v.myHand.length === 2 && v.handCounts.join() === '2,2,2'
    && oppCards.every((key) => !serialized.includes(`"r":"${key.slice(0, -1)}","s":"${key.slice(-1)}"`)));
  const d = draw5.view(draw5.create(4), 2);
  check('view draw5: só a própria mão aparece',
    d.myHand.length === 5 && d.handCounts.join() === '5,5,5,5' && !('hands' in d));
}

// ---------------------------------------------------------------- DRAW 5
{
  const s = draw5.create(2); // dealer/SB 0, BB 1, age o 0
  check('draw5: call + check fecha a 1ª rodada e abre a troca',
    draw5.apply(s, 0, { action: 'call' }) === null
    && draw5.apply(s, 1, { action: 'check' }) === null
    && s.phase === 'draw' && s.turn === 1 && s.pot === 40);
  check('draw5: trocar mais de 3 cartas é recusado',
    typeof draw5.apply(s, 1, { action: 'discard', indexes: [0, 1, 2, 3] }) === 'string');
  check('draw5: índice repetido ou inválido é recusado',
    typeof draw5.apply(s, 1, { action: 'discard', indexes: [1, 1] }) === 'string'
    && typeof draw5.apply(s, 1, { action: 'discard', indexes: [9] }) === 'string');
  const handBefore = JSON.stringify(s.hands[1]);
  check('draw5: troca válida mantém 5 cartas e passa a vez',
    draw5.apply(s, 1, { action: 'discard', indexes: [0, 2] }) === null
    && s.hands[1].length === 5 && JSON.stringify(s.hands[1]) !== handBefore
    && s.turn === 0 && total(s) === 2000);
  check('draw5: ficar com a mão (indexes vazio) abre a 2ª rodada de apostas',
    draw5.apply(s, 0, { action: 'discard', indexes: [] }) === null
    && s.phase === 'postDraw' && s.turn === 1 && s.board.length === 0);
  check('draw5: check/check vai ao showdown e revela as mãos',
    draw5.apply(s, 1, { action: 'check' }) === null
    && draw5.apply(s, 0, { action: 'check' }) === null
    && s.phase === 'handEnd' && s.lastHand.reason === 'showdown'
    && s.revealedHands.every((h) => h && h.length === 5) && total(s) === 2000);
  const v = draw5.view(s, 0);
  check('draw5 view: no showdown as mãos reveladas aparecem',
    Array.isArray(v.revealedHands) && v.revealedHands[1].length === 5);
}

// ------------------------------------------------- OMAHA ATÉ O SHOWDOWN
{
  const s = omaha.create(2);
  let err = null;
  const script = [
    [0, { action: 'call' }], [1, { action: 'check' }],   // preflop -> flop
    [1, { action: 'check' }], [0, { action: 'check' }],  // flop -> turn
    [1, { action: 'check' }], [0, { action: 'check' }],  // turn -> river
    [1, { action: 'check' }], [0, { action: 'check' }],  // river -> showdown
  ];
  const boards = [];
  for (const [seat, move] of script) {
    err = omaha.apply(s, seat, move) || err;
    boards.push(s.board.length);
  }
  check('omaha: ruas abrem 3/4/5 cartas e o showdown conserva as fichas',
    err === null && boards.join() === '0,3,3,4,4,5,5,5'
    && s.phase === 'handEnd' && s.lastHand.reason === 'showdown'
    && s.revealedHands.every((h) => h && h.length === 4) && total(s) === 2000);
}

// ------------------------------------------------------- SIMULAÇÕES (BOTS)
// Joga uma mão só com bots; devolve o estado ou null se algo travar/errar.
function playBotHand(engine, players, seed) {
  seedRandom(seed);
  const s = engine.create(players);
  const expected = total(s);
  for (let step = 0; step < 500; step++) {
    if (s.phase === 'handEnd' || s.finished) return { s, expected };
    const move = engine.bot(s, s.turn);
    if (!move) return null;
    if (engine.apply(s, s.turn, move) !== null) return null;
    if (total(s) !== expected || s.stacks.some((v) => v < 0)) return null;
  }
  return null;
}
{
  // Procura (deterministicamente) uma semente em que os bots vão ao showdown.
  let found = null;
  for (let seed = 1; seed <= 300 && !found; seed++) {
    const r = playBotHand(holdem, 4, seed);
    if (r && r.s.lastHand && r.s.lastHand.reason === 'showdown') found = r;
  }
  check('holdem com bots: mão completa até o showdown conservando fichas',
    !!found && found.s.board.length === 5 && found.s.pot === 0
    && total(found.s) === found.expected,
    found ? `vencedores=${found.s.lastHand.winners}` : 'nenhuma semente chegou ao showdown');
}
{
  let found = null;
  for (let seed = 1; seed <= 300 && !found; seed++) {
    const r = playBotHand(draw5, 4, seed);
    if (r && r.s.lastHand && r.s.lastHand.reason === 'showdown') found = r;
  }
  check('draw5 com bots: mão completa (aposta, troca, aposta, showdown) conservando fichas',
    !!found && found.s.board.length === 0 && found.s.pot === 0
    && total(found.s) === found.expected);
}
{
  let ok = true;
  for (let seed = 1; seed <= 60; seed++) {
    const r = playBotHand(omaha, 6, seed * 7);
    if (!r || total(r.s) !== r.expected) { ok = false; break; }
  }
  check('omaha com bots: 60 mãos de 6 jogadores sem travar nem criar/destruir fichas', ok);
}
{
  // Partida inteira só com bots: termina por eliminação ou em 30 mãos.
  seedRandom(42);
  const s = holdem.create(6);
  let steps = 0, err = null;
  while (!s.finished && steps < 20000) {
    steps++;
    const move = holdem.bot(s, s.turn);
    if (!move) { err = 'bot sem jogada'; break; }
    err = holdem.apply(s, s.turn, move);
    if (err) break;
    if (total(s) !== 6000) { err = 'fichas não conservadas'; break; }
  }
  const top = Math.max(...s.stacks);
  const leaders = s.stacks.filter((v) => v === top).length;
  check('partida completa com bots termina (1 com fichas ou 30 mãos) com vencedor/empate coerente',
    !err && s.finished && s.handNumber <= 30
    && (leaders === 1 ? s.winner === s.stacks.indexOf(top) && !s.draw : s.draw && s.winner === null),
    `mãos=${s.handNumber} passos=${steps} stacks=${s.stacks}${err ? ' erro=' + err : ''}`);
}
Math.random = realRandom;

// ---------------------------------------------- LIMITE DE 30 MÃOS (REAL)
{
  const s = holdem.create(3);
  let guard = 0;
  while (!s.finished && guard++ < 500) {
    if (s.phase === 'handEnd') {
      const seat = s.active.findIndex(Boolean);
      if (holdem.apply(s, seat, { action: 'nextHand' })) break;
    } else if (holdem.apply(s, s.turn, { action: 'fold' })) break;
    if (total(s) !== 3000) break;
  }
  check('partida encerra após 30 mãos mesmo sem eliminação',
    s.finished && s.handNumber === 30 && total(s) === 3000,
    `stacks=${s.stacks} vencedor=${s.winner} empate=${s.draw}`);
}

console.log(failures ? `\n${failures} teste(s) falharam.` : '\nTodos os testes de poker passaram.');
process.exit(failures ? 1 : 0);
