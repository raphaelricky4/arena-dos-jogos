// Testes dos motores Sueca, Copas (Hearts) e Escopa (lib/cards-trick.js).
// Uso: node test/cards-trick.test.js
'use strict';
const { sueca, copas, escopa, _test } = require('../lib/cards-trick');

let failures = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) failures++;
}
const clone = (o) => JSON.parse(JSON.stringify(o));
const card = (r, s) => ({ r, s });

// ------------------------------------------------------------------ SUECA
{
  const s = sueca.create(4);
  check('sueca: 4 jogadores, 10 cartas cada, duplas 0+2 × 1+3',
    s.hands.length === 4 && s.hands.every((h) => h.length === 10) && s.phase === 'play');
  check('sueca: carta de trunfo mostrada está na mão do carteador',
    s.trumpSuit === s.trumpCard.s &&
    s.hands[s.dealer].some((c) => c.r === s.trumpCard.r && c.s === s.trumpCard.s),
    `trunfo ${s.trumpCard.r}${s.trumpCard.s}`);
  const all = [];
  for (const suit of ['♠', '♥', '♦', '♣'])
    for (const r of ['A', '7', 'K', 'J', 'Q', '6', '5', '4', '3', '2']) all.push(card(r, suit));
  check('sueca: pontos do baralho somam 120 (A=11, 7=10, K=4, J=3, Q=2)',
    all.reduce((a, c) => a + _test.suecaPoints(c), 0) === 120);
  check('sueca: jogos da mão (61→1, 91→2, 120→4, 60→0)',
    _test.suecaHandGames(61) === 1 && _test.suecaHandGames(90) === 1 &&
    _test.suecaHandGames(91) === 2 && _test.suecaHandGames(119) === 2 &&
    _test.suecaHandGames(120) === 4 && _test.suecaHandGames(60) === 0);
  check('sueca: força A>7>K>J>Q>6>5>4>3>2',
    ['A', '7', 'K', 'J', 'Q', '6', '5', '4', '3', '2']
      .every((r, i, arr) => i === 0 || _test.suecaStrength(card(arr[i - 1], '♠')) > _test.suecaStrength(card(r, '♠'))));

  // Renúncia: vaza saiu de ♠, jogador tem ♠ mas tenta jogar ♥.
  const r = sueca.create(4);
  r.trumpSuit = '♦'; r.trumpCard = card('2', '♦');
  r.trick = [{ seat: 0, card: card('A', '♠') }];
  r.turn = 1;
  r.hands[1] = [card('2', '♥'), card('3', '♠'), card('4', '♣')];
  const legal = sueca.legal(r, 1);
  const err = sueca.apply(r, 1, { action: 'play', index: 0 });
  check('sueca: renúncia recusada pelo servidor (tem o naipe e não seguiu)',
    !!err && /[Rr]enúncia/.test(err) && r.hands[1].length === 3, err || '');
  check('sueca: legal() só oferece cartas do naipe de saída',
    legal.length === 1 && legal[0].card.s === '♠');
  check('sueca: seguir o naipe é aceito',
    sueca.apply(r, 1, { action: 'play', index: 1 }) === null && r.turn === 2);
  check('sueca: bot fora da vez não joga', sueca.bot(r, 0) === null);

  // Mão completa só com bots: pontos das duplas somam 120.
  const g = sueca.create(4);
  let guard = 0, botErr = null;
  while (g.phase === 'play' && guard++ < 100) {
    botErr = sueca.apply(g, g.turn, sueca.bot(g, g.turn));
    if (botErr) break;
  }
  check('sueca: mão completa com bots termina sem jogada ilegal', !botErr, botErr || '');
  check('sueca: pontos capturados pelas duplas somam 120',
    g.handPoints[0] + g.handPoints[1] === 120 &&
    g.lastHand.points[0] + g.lastHand.points[1] === 120,
    `${g.handPoints[0]} × ${g.handPoints[1]}`);
  check('sueca: fim de mão vai p/ handEnd (ou finished) com placar de jogos',
    g.phase === 'handEnd' || g.finished);
  if (g.phase === 'handEnd') {
    check('sueca: nextHand distribui nova mão de 10 cartas',
      sueca.apply(g, g.turn, { action: 'nextHand' }) === null &&
      g.phase === 'play' && g.hands.every((h) => h.length === 10) && g.handNumber === 2);
  }

  const v = sueca.view(s, 0);
  check('sueca: view não vaza mão alheia (myHand + handCounts, sem hands)',
    v.hands === undefined && v.myHand.length === 10 &&
    JSON.stringify(v.handCounts) === '[10,10,10,10]' &&
    JSON.stringify(v.myHand) === JSON.stringify(s.hands[0]));
}

// ------------------------------------------------------------------ COPAS
{
  const s = copas.create(4);
  check('copas: 13 cartas cada, rodada 1 passa p/ a esquerda',
    s.hands.every((h) => h.length === 13) && s.phase === 'pass' &&
    s.passDirection === 'esquerda' && s.passOffset === 1 &&
    JSON.stringify(s.pendingPass) === '[0,1,2,3]' && s.turn === 0);
  check('copas: Q♠ vale 13, cada ♥ vale 1, resto 0',
    _test.copasPoints(card('Q', '♠')) === 13 && _test.copasPoints(card('A', '♥')) === 1 &&
    _test.copasPoints(card('K', '♠')) === 0);
  check('copas: legal() de passar existe p/ todo pendente (286 combinações)',
    copas.legal(s, 2).length === 286 && copas.legal(s, 2)[0].action === 'pass');
  check('copas: passar 2 cartas ou carta repetida é recusado',
    !!copas.apply(clone(s), 0, { action: 'pass', indexes: [0, 1] }) &&
    !!copas.apply(clone(s), 0, { action: 'pass', indexes: [0, 0, 1] }));

  // Passar 3: bots passam um a um (inclusive fora do turn), entrega simultânea.
  const before = s.hands.map((h) => h.map((c) => c.r + c.s).sort().join(','));
  check('copas: bot passa mesmo não sendo o turn (assento pendente)',
    copas.bot(s, 2).action === 'pass' && copas.bot(s, 2).indexes.length === 3);
  let passErr = null;
  for (const p of [0, 1, 2, 3]) {
    passErr = copas.apply(s, p, copas.bot(s, p));
    if (passErr) break;
    if (p === 0) {
      const vOther = copas.view(s, 1);
      const vMine = copas.view(s, 0);
      check('copas: view esconde cartas passadas dos outros (passBuffer oculto)',
        vOther.passBuffer === undefined && vOther.myPassedCards.length === 0 &&
        vMine.myPassedCards.length === 3 && vOther.hands === undefined);
      check('copas: passar duas vezes é recusado',
        !!copas.apply(s, 0, { action: 'pass', indexes: [0, 1, 2] }));
      check('copas: turn aponta p/ o primeiro pendente', s.turn === 1);
    }
  }
  const allCards = s.hands.flat().map((c) => c.r + c.s);
  check('copas: depois de passar, todos voltam a 13 cartas (52 únicas)',
    !passErr && s.phase === 'play' && s.hands.every((h) => h.length === 13) &&
    new Set(allCards).size === 52 && s.pendingPass.length === 0, passErr || '');
  check('copas: mãos mudaram com a troca p/ a esquerda',
    s.hands.some((h, i) => h.map((c) => c.r + c.s).sort().join(',') !== before[i]));
  check('copas: quem tem o 2♣ sai primeiro e só pode jogar ele',
    s.hands[s.turn].some((c) => c.r === '2' && c.s === '♣') &&
    copas.legal(s, s.turn).length === 1 &&
    copas.legal(s, s.turn)[0].card.r === '2');

  // Copas fechada não pode sair; seguir naipe é obrigatório.
  const h = copas.create(4);
  h.phase = 'play'; h.pendingPass = []; h.trick = []; h.trickNumber = 5;
  h.heartsBroken = false; h.turn = 0;
  h.hands[0] = [card('A', '♥'), card('2', '♣')];
  check('copas: sair de copas antes de abrir é recusado',
    !!copas.apply(h, 0, { action: 'play', index: 0 }));
  h.heartsBroken = true;
  check('copas: depois de aberta, copas pode sair',
    copas.apply(h, 0, { action: 'play', index: 0 }) === null);

  // Atirar na lua: última vaza leva o ♥ que falta p/ fechar 26.
  const moon = copas.create(4);
  moon.phase = 'play'; moon.pendingPass = []; moon.trick = []; moon.trickNumber = 13;
  moon.heartsBroken = true; moon.turn = 0; moon.roundPoints = [25, 0, 0, 0];
  // Assento 0 sai de A♣, o 2♥ cai como descarte e a vaza (1 ponto) fecha os 26 dele.
  moon.hands = [[card('A', '♣')], [card('2', '♥')], [card('4', '♣')], [card('5', '♣')]];
  for (let p = 0; p < 4; p++) copas.apply(moon, p, { action: 'play', index: 0 });
  check('copas: atirar na lua (26) dá −26 p/ quem atirou e 0 p/ os outros',
    moon.lastHand.moonSeat === 0 &&
    JSON.stringify(moon.lastHand.adjusted) === '[-26,0,0,0]' &&
    JSON.stringify(moon.score) === '[-26,0,0,0]' && moon.phase === 'handEnd');

  // Rodada completa com bots soma 26; partida completa termina >100.
  const g = copas.create(4);
  let guard = 0, botErr = null, firstRoundSum = null, directions = [];
  while (!g.finished && guard++ < 100000) {
    if (g.phase === 'handEnd') {
      if (firstRoundSum === null)
        firstRoundSum = g.lastHand.roundPoints.reduce((a, v) => a + v, 0);
      botErr = copas.apply(g, g.turn, { action: 'nextHand' });
      directions.push(g.passDirection);
    } else {
      // turn = primeiro pendente no passe / jogador da vez no jogo: o laço
      // só-por-turn do servidor avança os bots.
      botErr = copas.apply(g, g.turn, copas.bot(g, g.turn));
    }
    if (botErr) break;
  }
  check('copas: rodada completa com bots soma 26 pontos', firstRoundSum === 26,
    `soma=${firstRoundSum}`);
  check('copas: direção do passe gira esquerda→direita→frente→sem passar',
    directions.slice(0, 3).join(',') === 'direita,frente,sem passar', directions.slice(0, 4).join(','));
  check('copas: partida completa com bots termina sem jogada ilegal', !botErr && g.finished,
    botErr || `placar ${g.score.join(' × ')} em ${g.handNumber} rodadas`);
  check('copas: alguém passou de 100 e vence a menor pontuação (ou draw no empate)',
    g.score.some((v) => v > 100) &&
    (g.draw ? g.winner === null : g.score[g.winner] === Math.min(...g.score)));

  const v = copas.view(copas.create(4), 0);
  check('copas: view não vaza mão alheia',
    v.hands === undefined && v.myHand.length === 13 &&
    JSON.stringify(v.handCounts) === '[13,13,13,13]');
}

// ------------------------------------------------------------------ ESCOPA
{
  const s = escopa.create(2);
  check('escopa 2p: 3 na mão, 4 na mesa, monte com 30',
    s.hands.length === 2 && s.hands.every((h) => h.length === 3) &&
    s.table.length === 4 && s.deck.length === 30 && !s.teamMode);
  const s4 = escopa.create(4);
  check('escopa 4p: dupla 0+2 × 1+3, 3 na mão, 4 na mesa, monte com 24',
    s4.teamMode && s4.hands.length === 4 && s4.hands.every((h) => h.length === 3) &&
    s4.table.length === 4 && s4.deck.length === 24);
  check('escopa: valores A=1..7=7, J=8, Q=9, K=10',
    _test.escopaValue(card('A', '♠')) === 1 && _test.escopaValue(card('7', '♦')) === 7 &&
    _test.escopaValue(card('J', '♠')) === 8 && _test.escopaValue(card('Q', '♠')) === 9 &&
    _test.escopaValue(card('K', '♠')) === 10);

  // Captura somando 15: válida, inválida, obrigatória e escopa.
  const base = escopa.create(2);
  base.table = [card('5', '♠'), card('3', '♥')];
  base.hands = [[card('7', '♦'), card('2', '♣'), card('4', '♣')],
                [card('K', '♠'), card('Q', '♠'), card('J', '♠')]];
  base.turn = 0;
  check('escopa: captura que não soma 15 é recusada (7+5=12)',
    !!escopa.apply(clone(base), 0, { action: 'play', index: 0, capture: [0] }));
  check('escopa: descartar havendo captura possível é recusado (obrigatória)',
    !!escopa.apply(clone(base), 0, { action: 'play', index: 1, capture: [] }));
  check('escopa: legal() só oferece capturas quando há captura possível',
    escopa.legal(base, 0).every((m) => m.capture.length > 0) &&
    escopa.legal(base, 0).some((m) => m.index === 0 && m.escopa));
  const ok = escopa.apply(base, 0, { action: 'play', index: 0, capture: [0, 1] });
  check('escopa: captura 7+5+3=15 válida e limpa a mesa = escopa (+1 na hora)',
    ok === null && base.table.length === 0 && base.handEscopas[0] === 1 &&
    base.capturedCounts[0] === 3 && base.lastMove.escopa === true &&
    base.lastCapturer === 0, ok || '');

  // Contagem: sete belo, ouros, primiera completa, mais cartas, escopas.
  const breakdown = _test.escopaScoreHand(
    [[card('7', '♦'), card('7', '♠'), card('7', '♥'), card('7', '♣')],
     [card('A', '♠'), card('2', '♠'), card('3', '♠'), card('4', '♠'), card('5', '♠')]],
    [2, 0]);
  check('escopa: contagem (sete belo+ouros+primiera+escopas × mais cartas)',
    breakdown[0].points.seteBelo === 1 && breakdown[0].points.ouros === 1 &&
    breakdown[0].points.primiera === 1 && breakdown[0].primieraScore === 84 &&
    breakdown[0].total === 5 && breakdown[1].points.cards === 1 &&
    breakdown[1].total === 1 && breakdown[1].primieraQualifies === false,
    JSON.stringify(breakdown.map((b) => b.total)));

  // Mão completa com bots (2p e 4p dupla): 40 cartas capturadas no total.
  for (const n of [2, 4]) {
    const g = escopa.create(n);
    let guard = 0, botErr = null;
    while (g.phase === 'play' && guard++ < 200) {
      botErr = escopa.apply(g, g.turn, escopa.bot(g, g.turn));
      if (botErr) break;
    }
    check(`escopa ${n}p: mão completa com bots termina sem jogada ilegal`,
      !botErr && (g.phase === 'handEnd' || g.finished), botErr || '');
    check(`escopa ${n}p: as 40 cartas foram capturadas e a mesa esvaziou`,
      g.lastHand.breakdown[0].cards + g.lastHand.breakdown[1].cards === 40 &&
      g.table.length === 0 && g.deck.length === 0,
      `${g.lastHand.breakdown[0].cards} × ${g.lastHand.breakdown[1].cards} cartas`);
    check(`escopa ${n}p: placar = pontos da mão (1ª mão)`,
      g.score[0] === g.lastHand.points[0] && g.score[1] === g.lastHand.points[1],
      `${g.score[0]} × ${g.score[1]}`);
    if (g.finished)
      check(`escopa ${n}p: winningSeats da dupla/jogador campeão`,
        n === 4 ? g.winningSeats.length === 2 : g.winningSeats.length === 1);
    if (g.phase === 'handEnd')
      check(`escopa ${n}p: nextHand redistribui 3 na mão e 4 na mesa`,
        escopa.apply(g, g.turn, { action: 'nextHand' }) === null &&
        g.hands.every((h) => h.length === 3) && g.table.length === 4);
  }

  // Partida completa com bots até 11 (2p).
  const match = escopa.create(2);
  let guard = 0, botErr = null;
  while (!match.finished && guard++ < 5000) {
    botErr = match.phase === 'handEnd'
      ? escopa.apply(match, match.turn, { action: 'nextHand' })
      : escopa.apply(match, match.turn, escopa.bot(match, match.turn));
    if (botErr) break;
  }
  check('escopa: partida completa com bots chega a 11 pontos',
    !botErr && match.finished && Math.max(...match.score) >= 11 &&
    match.winningSeats.length === 1 && match.winner === match.winningSeats[0],
    botErr || `placar ${match.score.join(' × ')} em ${match.handNumber} mãos`);

  const v = escopa.view(escopa.create(4), 0);
  check('escopa: view não vaza mão alheia, monte nem capturas (só contagens)',
    v.hands === undefined && v.deck === undefined && v.captured === undefined &&
    v.myHand.length === 3 && v.deckCount === 24 && v.table.length === 4 &&
    JSON.stringify(v.handCounts) === '[3,3,3,3]');
}

console.log(failures ? `\n❌ ${failures} teste(s) falharam` : '\n✅ Todos os testes passaram');
process.exit(failures ? 1 : 0);
