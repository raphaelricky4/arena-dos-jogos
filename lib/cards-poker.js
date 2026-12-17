// Arena dos Jogos — POKER (Hold'em, Omaha e Draw 5), motores validados no servidor.
// Tudo gratuito, valendo fichas de PONTOS da Arena. Sem dinheiro real, carteira
// ou apostas: as fichas só existem dentro da partida.
//
// Regras comuns aos três jogos:
// - 2 a 6 jogadores, stack inicial de 1000 fichas de pontos, blinds 10/20.
// - Ações: {action:'fold'|'check'|'call'|'raise', amount}. Em 'raise', amount é
//   a quantidade de fichas ADICIONAIS colocadas nesta ação (não o total da
//   rodada); all-in é raise com amount igual a todo o stack restante.
//   Raise mínimo: o total da rodada precisa chegar a currentBet + minRaise
//   (minRaise começa no big blind, 20, e vira o tamanho do último raise cheio).
//   All-in curto (abaixo do raise mínimo) é aceito, como no poker de verdade.
// - Side pots corretos no essencial: no showdown o pot é dividido em camadas
//   pelo total que cada jogador colocou na mão (committed[]); cada camada só
//   pode ser ganha por quem cobriu aquele valor e não correu. Empate divide a
//   camada; ficha ímpar vai para o vencedor mais perto depois do dealer.
//   Nenhuma ficha é criada ou destruída: sum(stacks) + pot é constante.
// - Simplificações documentadas: (1) all-in curto que aumenta a aposta reabre
//   a rodada para quem já tinha agido (no poker formal nem sempre reabre);
//   (2) se só resta um jogador com fichas para agir e os demais estão all-in,
//   as ruas restantes são abertas automaticamente (runout), sem apostas novas;
//   (3) sem antes, sem straddle, sem rake, sem rebuy.
// - A partida termina quando sobra 1 jogador com fichas OU após 30 mãos
//   (vence quem tem mais fichas; empate no topo é empate). Quem fica sem
//   fichas sai da mesa (active=false) mas continua na sala. Entre mãos a fase
//   é 'handEnd' e qualquer assento ativo puxa a próxima com {action:'nextHand'};
//   o dealer gira para o próximo assento com fichas.
// - Heads-up (2 jogadores com fichas): o dealer é o small blind e age primeiro
//   antes do flop; nas ruas seguintes age primeiro quem não é o dealer.
'use strict';

const clone = (o) => JSON.parse(JSON.stringify(o));
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const rankValue = (r) => RANKS.indexOf(r) + 2; // 2..14 (Ás = 14)
function deck52() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push({ r, s });
  return shuffle(d);
}

// ---------------------------------------------------------- AVALIADOR DE MÃOS
// evaluate5(cards) -> { category, name, score } com category 0..8 e score um
// vetor comparável lexicograficamente: [categoria, desempates...] incluindo
// kickers. A roda A-2-3-4-5 é o straight mais baixo (topo 5).
const CATEGORY_NAMES = [
  'carta alta', 'par', 'dois pares', 'trinca', 'straight',
  'flush', 'full house', 'quadra', 'straight flush',
];
function evaluate5(cards) {
  if (!Array.isArray(cards) || cards.length !== 5)
    throw new Error('evaluate5 precisa de exatamente 5 cartas.');
  const values = cards.map((c) => rankValue(c.r)).sort((a, b) => b - a);
  const flush = cards.every((c) => c.s === cards[0].s);
  const unique = [...new Set(values)];
  let straightTop = 0;
  if (unique.length === 5) {
    if (values[0] - values[4] === 4) straightTop = values[0];
    else if (values.join(',') === '14,5,4,3,2') straightTop = 5; // roda
  }
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  // Grupos ordenados por quantidade e depois por valor: [valor, quantidade]
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const kickers = (exclude) => values.filter((v) => !exclude.includes(v));
  let score;
  if (straightTop && flush) score = [8, straightTop];
  else if (groups[0][1] === 4) score = [7, groups[0][0], groups[1][0]];
  else if (groups[0][1] === 3 && groups[1][1] === 2) score = [6, groups[0][0], groups[1][0]];
  else if (flush) score = [5, ...values];
  else if (straightTop) score = [4, straightTop];
  else if (groups[0][1] === 3) score = [3, groups[0][0], ...kickers([groups[0][0]])];
  else if (groups[0][1] === 2 && groups[1][1] === 2)
    score = [2, groups[0][0], groups[1][0], groups[2][0]];
  else if (groups[0][1] === 2) score = [1, groups[0][0], ...kickers([groups[0][0]])];
  else score = [0, ...values];
  return { category: score[0], name: CATEGORY_NAMES[score[0]], score };
}
function compareScores(a, b) {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d;
  }
  return 0;
}
function combinations(arr, k) {
  const out = [];
  const pick = (start, chosen) => {
    if (chosen.length === k) { out.push(chosen.slice()); return; }
    for (let i = start; i <= arr.length - (k - chosen.length); i++) {
      chosen.push(arr[i]);
      pick(i + 1, chosen);
      chosen.pop();
    }
  };
  pick(0, []);
  return out;
}
// bestHand(hole, board, variant): holdem = melhor 5 de 7; omaha = exatamente
// 2 da mão + 3 da mesa; draw5 = as 5 da mão. Devolve o evaluate5 vencedor
// mais `cards` (as 5 cartas usadas).
function bestHand(hole, board = [], variant = 'holdem') {
  let candidates;
  if (variant === 'omaha') {
    candidates = [];
    for (const two of combinations(hole, 2))
      for (const three of combinations(board, 3))
        candidates.push([...two, ...three]);
  } else if (variant === 'draw5' || !board.length) {
    candidates = [hole.slice()];
  } else {
    candidates = combinations([...hole, ...board], 5);
  }
  let best = null;
  for (const cards of candidates) {
    const ev = evaluate5(cards);
    if (!best || compareScores(ev.score, best.score) > 0) best = { ...ev, cards };
  }
  if (!best) throw new Error('Cartas insuficientes para avaliar a mão.');
  return best;
}

// --------------------------------------------------------------- SIDE POTS
// Divide o pot em camadas pelo total comprometido na mão. eligible[i] diz se
// o assento pode ganhar (não correu); scores[i] é o score do showdown.
// Devolve { payouts, pots } conservando exatamente sum(committed) fichas.
function distributePots(committed, eligible, scores, dealer = 0) {
  const n = committed.length;
  const payouts = Array(n).fill(0);
  const pots = [];
  const levels = [...new Set(committed.filter((v) => v > 0))].sort((a, b) => a - b);
  let prev = 0;
  for (const level of levels) {
    const contributors = committed.map((v, i) => (v >= level ? i : -1)).filter((i) => i >= 0);
    const amount = (level - prev) * contributors.length;
    prev = level;
    let contenders = contributors.filter((i) => eligible[i]);
    if (!contenders.length) {
      // Camada só de quem correu (raríssimo): vai para quem não correu com o
      // maior comprometimento, para nenhuma ficha sumir.
      const alive = eligible.map((e, i) => (e ? i : -1)).filter((i) => i >= 0);
      const top = Math.max(...alive.map((i) => committed[i]));
      contenders = alive.filter((i) => committed[i] === top);
    }
    let bestScore = null;
    for (const i of contenders)
      if (!bestScore || compareScores(scores[i], bestScore) > 0) bestScore = scores[i];
    const winners = contenders.filter((i) => compareScores(scores[i], bestScore) === 0);
    const share = Math.floor(amount / winners.length);
    let remainder = amount - share * winners.length;
    for (const i of winners) payouts[i] += share;
    // Fichas ímpares: uma para cada vencedor, começando depois do dealer.
    const ordered = winners.slice().sort((a, b) =>
      ((a - dealer - 1 + n) % n) - ((b - dealer - 1 + n) % n));
    for (const i of ordered) {
      if (remainder <= 0) break;
      payouts[i] += 1;
      remainder -= 1;
    }
    pots.push({ amount, eligible: contenders, winners });
  }
  return { payouts, pots };
}

// ------------------------------------------------------------------ MOTOR
const VARIANTS = {
  holdem: {
    handSize: 2,
    phases: ['preflop', 'flop', 'turn', 'river'],
    help: 'Texas Hold\'em valendo fichas de pontos (sem dinheiro real). ' +
      'Cada jogador recebe 2 cartas e monta a melhor mão de 5 usando as 5 da mesa ' +
      '(flop 3, turn 1, river 1). Stack inicial 1000, blinds 10/20. ' +
      'Ações: fold (correr), check (passar), call (pagar) e raise (aumentar; ' +
      'amount = fichas adicionais colocadas; all-in é raise com todo o stack). ' +
      'A partida acaba quando sobra 1 jogador com fichas ou após 30 mãos.',
  },
  omaha: {
    handSize: 4,
    phases: ['preflop', 'flop', 'turn', 'river'],
    help: 'Omaha valendo fichas de pontos (sem dinheiro real). ' +
      'Cada jogador recebe 4 cartas e monta a mão usando EXATAMENTE 2 cartas da ' +
      'mão e 3 da mesa (flop 3, turn 1, river 1). Stack inicial 1000, blinds 10/20. ' +
      'Ações: fold (correr), check (passar), call (pagar) e raise (aumentar; ' +
      'amount = fichas adicionais colocadas; all-in é raise com todo o stack). ' +
      'A partida acaba quando sobra 1 jogador com fichas ou após 30 mãos.',
  },
  draw5: {
    handSize: 5,
    phases: ['preDraw', 'draw', 'postDraw'],
    help: 'Draw 5 (poker fechado) valendo fichas de pontos (sem dinheiro real). ' +
      'Cada jogador recebe 5 cartas, há uma rodada de apostas, depois cada um ' +
      'troca até 3 cartas ({action:\'discard\', indexes:[...]}), nova rodada de ' +
      'apostas e showdown. Sem cartas na mesa. Stack inicial 1000, blinds 10/20. ' +
      'Ações: fold (correr), check (passar), call (pagar) e raise (aumentar; ' +
      'amount = fichas adicionais colocadas; all-in é raise com todo o stack). ' +
      'A partida acaba quando sobra 1 jogador com fichas ou após 30 mãos.',
  },
};

const contenders = (s) =>
  s.active.map((a, i) => (a && !s.folded[i] ? i : -1)).filter((i) => i >= 0);
// Quem ainda precisa decidir nesta rodada de apostas: está na mão, tem fichas
// e ou não agiu ou deve fichas — exceto quando já igualou a aposta e nenhum
// adversário pode agir (aumentar não teria quem pagasse; vira check automático).
function needsAction(s, p) {
  if (!s.active[p] || s.folded[p] || s.allIn[p] || s.stacks[p] <= 0) return false;
  if (s.bets[p] < s.currentBet) return true;
  if (s.acted[p]) return false;
  return contenders(s).some((q) => q !== p && !s.allIn[q] && s.stacks[q] > 0);
}
const anyNeedsAction = (s) => contenders(s).some((p) => needsAction(s, p));
function nextSeat(s, from, predicate) {
  const n = s.stacks.length;
  for (let step = 1; step <= n; step++) {
    const seat = (from + step) % n;
    if (predicate(seat)) return seat;
  }
  return -1;
}
function putChips(s, p, amount) {
  const paid = Math.min(amount, s.stacks[p]);
  s.stacks[p] -= paid;
  s.bets[p] += paid;
  s.committed[p] += paid;
  s.pot += paid;
  if (s.stacks[p] === 0) s.allIn[p] = true;
  return paid;
}

function startHand(s) {
  const cfg = VARIANTS[s.game];
  const n = s.stacks.length;
  s.active = s.stacks.map((v) => v > 0);
  s.hands = Array.from({ length: n }, () => []);
  s.board = [];
  s.bets = Array(n).fill(0);
  s.committed = Array(n).fill(0);
  s.folded = Array(n).fill(false);
  s.allIn = Array(n).fill(false);
  s.acted = Array(n).fill(false);
  s.pot = 0;
  s.currentBet = 0;
  s.minRaise = s.bigBlind;
  s.revealedHands = null;
  s.lastHand = null;
  s.deck = deck52();
  const alive = contenders(s);
  if (alive.length < 2) { // ninguém para jogar (só via options): encerra a partida
    s.phase = 'handEnd';
    finishMatch(s);
    return;
  }
  if (!s.active[s.dealer]) s.dealer = nextSeat(s, s.dealer, (q) => s.active[q]);
  for (const seat of alive) s.hands[seat] = s.deck.splice(0, cfg.handSize);
  // Blinds: heads-up o dealer é o small blind; com 3+ são os dois seguintes.
  if (alive.length === 2) {
    s.smallBlindSeat = s.dealer;
    s.bigBlindSeat = nextSeat(s, s.dealer, (q) => s.active[q]);
  } else {
    s.smallBlindSeat = nextSeat(s, s.dealer, (q) => s.active[q]);
    s.bigBlindSeat = nextSeat(s, s.smallBlindSeat, (q) => s.active[q]);
  }
  putChips(s, s.smallBlindSeat, s.smallBlind);
  putChips(s, s.bigBlindSeat, s.bigBlind);
  s.currentBet = Math.max(...s.bets);
  s.phase = cfg.phases[0];
  s.message = `Mão ${s.handNumber}: blinds ${s.smallBlind}/${s.bigBlind} fichas de pontos. Boa sorte!`;
  if (!anyNeedsAction(s)) { advance(s); return; }
  const first = alive.length === 2
    ? s.dealer
    : nextSeat(s, s.bigBlindSeat, (q) => s.active[q]);
  s.turn = needsAction(s, first) ? first : nextSeat(s, first - 1, (q) => needsAction(s, q));
}

// Avança para a próxima fase depois que uma rodada de apostas fecha (ou no
// início da mão, quando os blinds já deixam todo mundo all-in).
function advance(s) {
  const cfg = VARIANTS[s.game];
  const idx = cfg.phases.indexOf(s.phase);
  const next = cfg.phases[idx + 1];
  if (contenders(s).length === 1) { endHandByFold(s); return; }
  if (!next) { showdown(s); return; }
  s.phase = next;
  s.bets = s.bets.map(() => 0);
  s.currentBet = 0;
  s.minRaise = s.bigBlind;
  s.acted = s.acted.map(() => false);
  if (next === 'flop') s.board = s.deck.splice(0, 3);
  else if (next === 'turn' || next === 'river') s.board.push(s.deck.splice(0, 1)[0]);
  if (next === 'draw') {
    // Todos que estão na mão trocam, inclusive quem está all-in.
    s.turn = nextSeat(s, s.dealer, (q) => s.active[q] && !s.folded[q]);
    s.message = 'Hora da troca: cada jogador pode trocar até 3 cartas.';
    return;
  }
  const labels = { flop: 'Flop na mesa.', turn: 'Turn na mesa.', river: 'River na mesa.', postDraw: 'Cartas trocadas. Última rodada de apostas.' };
  if (labels[next]) s.message = labels[next];
  if (!anyNeedsAction(s)) { advance(s); return; } // runout: só all-ins restaram
  s.turn = nextSeat(s, s.dealer, (q) => needsAction(s, q));
}

function finishMatch(s) {
  const top = Math.max(...s.stacks);
  const leaders = s.stacks.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0);
  s.finished = true;
  s.winner = leaders.length === 1 ? leaders[0] : null;
  s.draw = leaders.length !== 1;
  s.message = s.draw
    ? `Fim de partida: empate no topo com ${top} fichas de pontos!`
    : `🏆 Fim de partida: o jogador ${s.winner + 1} venceu com ${top} fichas de pontos!`;
}

function endHand(s, payouts, lastHand) {
  const potTotal = s.pot;
  payouts.forEach((v, i) => { s.stacks[i] += v; });
  s.pot = 0;
  s.lastHand = { ...lastHand, pot: potTotal, payouts, handNumber: s.handNumber };
  s.active = s.stacks.map((v) => v > 0); // sem fichas = fora da mesa (fica na sala)
  s.phase = 'handEnd';
  const withChips = s.active.filter(Boolean).length;
  if (withChips <= 1 || s.handNumber >= s.maxHands) {
    finishMatch(s);
    s.message = `${lastHand.message} ${s.message}`;
  } else {
    s.message = `${lastHand.message} Toque em "Próxima mão".`;
  }
  const first = s.active.findIndex(Boolean);
  s.turn = first >= 0 ? first : 0;
}

function endHandByFold(s) {
  const winnerSeat = contenders(s)[0];
  const payouts = s.stacks.map(() => 0);
  payouts[winnerSeat] = s.pot;
  endHand(s, payouts, {
    winners: [winnerSeat],
    reason: 'fold',
    message: `Todos correram: o jogador ${winnerSeat + 1} levou o pot de ${s.pot} fichas.`,
  });
}

function showdown(s) {
  const alive = contenders(s);
  const results = {};
  const scores = s.stacks.map(() => null);
  for (const seat of alive) {
    const best = bestHand(s.hands[seat], s.board, s.game);
    scores[seat] = best.score;
    results[seat] = { category: best.category, name: best.name, score: best.score, cards: best.cards };
  }
  const eligible = s.active.map((a, i) => a && !s.folded[i]);
  const { payouts, pots } = distributePots(s.committed, eligible, scores, s.dealer);
  s.revealedHands = s.hands.map((h, i) => (eligible[i] ? clone(h) : null));
  const winners = payouts.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
  const desc = winners.map((i) => `jogador ${i + 1} (${results[i].name}, +${payouts[i]})`).join(', ');
  endHand(s, payouts, {
    winners,
    reason: 'showdown',
    pots,
    results,
    message: `Showdown: ${desc}.`,
  });
}

function legalMoves(s, p) {
  if (s.finished || !Number.isInteger(p) || p < 0 || p >= s.stacks.length) return [];
  if (s.phase === 'handEnd') return s.active[p] ? [{ action: 'nextHand' }] : [];
  if (s.turn !== p) return [];
  if (s.phase === 'draw')
    return [{ action: 'discard', indexes: [], maxDiscard: 3 }];
  if (!needsAction(s, p)) return [];
  const toCall = s.currentBet - s.bets[p];
  const moves = [{ action: 'fold' }];
  if (toCall <= 0) moves.push({ action: 'check' });
  else moves.push({ action: 'call', amount: Math.min(toCall, s.stacks[p]), toCall });
  const opponentCanAct = contenders(s).some((q) => q !== p && !s.allIn[q] && s.stacks[q] > 0);
  if (opponentCanAct && s.stacks[p] > toCall) {
    const minAmount = (s.currentBet + s.minRaise) - s.bets[p]; // fichas adicionais
    if (minAmount <= s.stacks[p]) {
      moves.push({
        action: 'raise', amount: minAmount, minAmount, maxAmount: s.stacks[p],
        toAmount: s.currentBet + s.minRaise,
      });
      if (s.stacks[p] > minAmount)
        moves.push({
          action: 'raise', amount: s.stacks[p], minAmount, maxAmount: s.stacks[p],
          toAmount: s.bets[p] + s.stacks[p], allIn: true,
        });
    } else {
      // Só dá all-in curto, abaixo do raise mínimo.
      moves.push({
        action: 'raise', amount: s.stacks[p], minAmount: s.stacks[p],
        maxAmount: s.stacks[p], toAmount: s.bets[p] + s.stacks[p], allIn: true,
      });
    }
  }
  return moves;
}

function applyMove(s, p, m) {
  if (!m || typeof m.action !== 'string') return 'Jogada inválida.';
  if (!Number.isInteger(p) || p < 0 || p >= s.stacks.length) return 'Assento inválido.';
  if (s.finished) return 'A partida acabou.';
  if (s.phase === 'handEnd') {
    if (m.action !== 'nextHand') return 'A mão acabou. Puxe a próxima mão.';
    if (!s.active[p]) return 'Você está sem fichas e fora da mesa nesta partida.';
    s.dealer = nextSeat(s, s.dealer, (q) => s.active[q]);
    s.handNumber += 1;
    s.lastMove = { seat: p, action: 'nextHand' };
    startHand(s);
    return null;
  }
  if (s.turn !== p) return 'Não é a sua vez.';
  if (!s.active[p] || s.folded[p]) return 'Você não está nesta mão.';

  if (s.phase === 'draw') {
    if (m.action !== 'discard') return 'Hora da troca: escolha até 3 cartas para trocar (ou nenhuma).';
    const indexes = m.indexes ?? m.indices;
    if (!Array.isArray(indexes)) return 'Informe as cartas a trocar em indexes (lista de posições).';
    if (indexes.length > 3) return 'Você pode trocar no máximo 3 cartas.';
    const seen = new Set();
    for (const idx of indexes) {
      if (!Number.isInteger(idx) || idx < 0 || idx >= s.hands[p].length)
        return 'Carta inválida para trocar.';
      if (seen.has(idx)) return 'Carta repetida na troca.';
      seen.add(idx);
    }
    for (const idx of indexes) s.hands[p][idx] = s.deck.splice(0, 1)[0];
    s.acted[p] = true;
    s.lastMove = { seat: p, action: 'discard', count: indexes.length };
    s.message = indexes.length
      ? `Jogador ${p + 1} trocou ${indexes.length} carta(s).`
      : `Jogador ${p + 1} não trocou nenhuma carta.`;
    const next = nextSeat(s, p, (q) => s.active[q] && !s.folded[q] && !s.acted[q]);
    if (next === -1) advance(s);
    else s.turn = next;
    return null;
  }

  if (s.allIn[p] || s.stacks[p] <= 0) return 'Você está all-in e não pode mais agir nesta mão.';
  const toCall = s.currentBet - s.bets[p];

  if (m.action === 'fold') {
    s.folded[p] = true;
    s.acted[p] = true;
    s.lastMove = { seat: p, action: 'fold' };
    s.message = `Jogador ${p + 1} correu.`;
  } else if (m.action === 'check') {
    if (toCall > 0) return `Há uma aposta de ${s.currentBet} na mesa: pague (call), aumente (raise) ou corra (fold).`;
    s.acted[p] = true;
    s.lastMove = { seat: p, action: 'check' };
    s.message = `Jogador ${p + 1} passou (check).`;
  } else if (m.action === 'call') {
    if (toCall <= 0) return 'Não há aposta para pagar: passe (check) ou aumente (raise).';
    const paid = putChips(s, p, toCall);
    s.acted[p] = true;
    s.lastMove = { seat: p, action: 'call', amount: paid, allIn: s.allIn[p] };
    s.message = s.allIn[p]
      ? `Jogador ${p + 1} pagou all-in com ${paid} fichas!`
      : `Jogador ${p + 1} pagou ${paid} fichas.`;
  } else if (m.action === 'raise') {
    const amount = Number(m.amount);
    if (!Number.isInteger(amount) || amount <= 0)
      return 'Informe um valor de raise válido (fichas adicionais, número inteiro).';
    if (amount > s.stacks[p])
      return `Raise acima do seu stack: você tem ${s.stacks[p]} fichas.`;
    const opponentCanAct = contenders(s).some((q) => q !== p && !s.allIn[q] && s.stacks[q] > 0);
    if (!opponentCanAct) return 'Ninguém pode pagar um aumento agora (adversários all-in ou fora da mão).';
    const newTotal = s.bets[p] + amount;
    const isAllIn = amount === s.stacks[p];
    if (newTotal <= s.currentBet && !isAllIn)
      return `Isso não é um raise: a aposta da rodada já está em ${s.currentBet}. Para aumentar, coloque pelo menos ${(s.currentBet + s.minRaise) - s.bets[p]} fichas.`;
    if (newTotal > s.currentBet && newTotal < s.currentBet + s.minRaise && !isAllIn)
      return `Raise abaixo do mínimo: coloque pelo menos ${(s.currentBet + s.minRaise) - s.bets[p]} fichas (ou all-in com ${s.stacks[p]}).`;
    const previousBet = s.currentBet;
    putChips(s, p, amount);
    s.acted[p] = true;
    s.lastMove = { seat: p, action: 'raise', amount, toAmount: newTotal, allIn: s.allIn[p] };
    if (newTotal > previousBet) {
      const increment = newTotal - previousBet;
      if (increment >= s.minRaise) s.minRaise = increment;
      s.currentBet = newTotal;
      // Quem já agiu precisa responder ao aumento (inclusive all-in curto:
      // simplificação documentada no topo do arquivo).
      for (const q of contenders(s)) if (q !== p) s.acted[q] = false;
      s.message = s.allIn[p]
        ? `Jogador ${p + 1} foi ALL-IN: aposta da rodada em ${newTotal} fichas!`
        : `Jogador ${p + 1} aumentou para ${newTotal} fichas na rodada.`;
    } else {
      // All-in com menos que a aposta atual: é um call all-in.
      s.message = `Jogador ${p + 1} foi all-in com ${amount} fichas para pagar.`;
    }
  } else {
    return 'Jogada inválida. Use fold, check, call ou raise.';
  }

  if (contenders(s).length === 1) { endHandByFold(s); return null; }
  if (!anyNeedsAction(s)) { advance(s); return null; }
  s.turn = nextSeat(s, p, (q) => needsAction(s, q));
  return null;
}

function viewState(s, p) {
  const v = clone(s);
  v.myHand = (s.hands[p] || []).slice();
  v.handCounts = s.hands.map((h) => h.length);
  v.deckCount = s.deck ? s.deck.length : 0;
  v.toCall = Number.isInteger(p) && s.bets[p] !== undefined
    ? Math.max(0, s.currentBet - s.bets[p]) : 0;
  delete v.hands;
  delete v.deck;
  // Mãos alheias só aparecem no showdown (fase handEnd com revealedHands).
  if (!(s.phase === 'handEnd' && s.revealedHands)) v.revealedHands = null;
  if (s.phase !== 'handEnd') v.lastHand = null;
  return v;
}

// ------------------------------------------------------------------ BOT
// O bot enxerga só a própria mão e a mesa (board), como um jogador humano.
function botStrength(s, p) {
  const hole = s.hands[p] || [];
  const board = s.board || [];
  const byCategory = [0.16, 0.46, 0.66, 0.79, 0.87, 0.92, 0.96, 0.985, 0.995];
  if (s.game === 'draw5' || board.length >= 3) {
    const best = bestHand(hole, board, s.game);
    return Math.min(0.99, byCategory[best.category] + (best.score[1] || 0) / 500);
  }
  // Antes do flop: pares, cartas altas, mesmo naipe e cartas conectadas.
  const values = hole.map((c) => rankValue(c.r)).sort((a, b) => b - a);
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  const pairs = [...counts.entries()].filter(([, c]) => c >= 2).map(([v]) => v);
  let strength = 0.18 + (values[0] / 14) * 0.3 + ((values[1] || 0) / 14) * 0.12;
  if (pairs.length) strength = Math.max(strength, 0.52 + (Math.max(...pairs) / 14) * 0.38);
  if (pairs.length >= 2) strength += 0.08;
  const suitCounts = new Map();
  for (const c of hole) suitCounts.set(c.s, (suitCounts.get(c.s) || 0) + 1);
  if (Math.max(...suitCounts.values()) >= 2) strength += 0.04;
  if (s.game === 'holdem' && Math.abs(values[0] - values[1]) === 1) strength += 0.03;
  return Math.min(0.97, strength);
}

function botDiscard(s, p) {
  const hole = s.hands[p];
  const values = hole.map((c) => rankValue(c.r));
  const ev = evaluate5(hole);
  if (ev.category >= 4) return []; // straight ou melhor: não troca nada
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  const grouped = [...counts.entries()].filter(([, c]) => c >= 2).map(([v]) => v);
  if (grouped.length) {
    // Segura par/trinca/dois pares e troca o resto (no máximo 3).
    return hole.map((c, i) => (grouped.includes(values[i]) ? -1 : i))
      .filter((i) => i >= 0).slice(0, 3);
  }
  // Quatro do mesmo naipe: troca a carta de outro naipe.
  const suitCounts = new Map();
  for (const c of hole) suitCounts.set(c.s, (suitCounts.get(c.s) || 0) + 1);
  const flushSuit = [...suitCounts.entries()].find(([, c]) => c === 4);
  if (flushSuit) return [hole.findIndex((c) => c.s !== flushSuit[0])];
  // Quatro em sequência (janela de 5 com 4 valores distintos): troca a de fora.
  const unique = [...new Set(values)].sort((a, b) => a - b);
  for (let low = 2; low <= 10; low++) {
    const inWindow = unique.filter((v) => v >= low && v <= low + 4);
    if (inWindow.length === 4) {
      const idx = hole.findIndex((c) => !inWindow.includes(rankValue(c.r)));
      if (idx >= 0) return [idx];
    }
  }
  // Sem jogo: segura as cartas altas (J+) ou as duas maiores, troca até 3.
  const order = hole.map((c, i) => ({ i, v: values[i] })).sort((a, b) => b.v - a.v);
  const keep = new Set(order.filter((o) => o.v >= 11).slice(0, 2).map((o) => o.i));
  if (!keep.size) order.slice(0, 2).forEach((o) => keep.add(o.i));
  return hole.map((_, i) => i).filter((i) => !keep.has(i)).slice(0, 3);
}

function botMove(s, p) {
  const moves = legalMoves(s, p);
  if (!moves.length) return null;
  if (s.phase === 'handEnd') return { action: 'nextHand' };
  if (s.phase === 'draw') return { action: 'discard', indexes: botDiscard(s, p) };
  const strength = botStrength(s, p) + (Math.random() - 0.5) * 0.08;
  const toCall = s.currentBet - s.bets[p];
  const raises = moves.filter((m) => m.action === 'raise');
  const minRaiseMove = raises[0] || null;
  const allInMove = raises.find((m) => m.allIn) || null;
  if (toCall <= 0) {
    if (minRaiseMove && strength > 0.74 && Math.random() < 0.85)
      return strength > 0.95 && allInMove && Math.random() < 0.4
        ? { action: 'raise', amount: allInMove.amount }
        : { action: 'raise', amount: minRaiseMove.amount };
    return { action: 'check' };
  }
  const potOdds = toCall / (s.pot + toCall);
  if (minRaiseMove && strength > 0.86 && Math.random() < 0.8)
    return strength > 0.96 && allInMove && Math.random() < 0.5
      ? { action: 'raise', amount: allInMove.amount }
      : { action: 'raise', amount: minRaiseMove.amount };
  if (strength >= potOdds + 0.1 || (toCall <= s.bigBlind && strength > 0.34))
    return { action: 'call' };
  return { action: 'fold' };
}

function makeEngine(game) {
  const cfg = VARIANTS[game];
  return {
    create(playerCount = 2, options = {}) {
      const n = Math.min(6, Math.max(2, Math.floor(playerCount) || 2));
      const startingStack = Number.isInteger(options.stack) && options.stack > 0
        ? options.stack
        : Number.isInteger(options.startingStack) && options.startingStack > 0
          ? options.startingStack : 1000;
      const stacks = Array.isArray(options.stacks) && options.stacks.length === n
        ? options.stacks.map((v) => Math.max(0, Math.floor(v) || 0))
        : Array(n).fill(startingStack);
      const s = {
        turn: 0, finished: false, winner: null, draw: false, moveCount: 0,
        message: '', lastMove: null,
        game, variant: game,
        active: Array(n).fill(true),
        hands: Array.from({ length: n }, () => []),
        stacks,
        bets: Array(n).fill(0),
        committed: Array(n).fill(0),
        pot: 0,
        board: [],
        phase: cfg.phases[0],
        dealer: Number.isInteger(options.dealer) ? ((options.dealer % n) + n) % n : 0,
        currentBet: 0,
        minRaise: 20,
        folded: Array(n).fill(false),
        allIn: Array(n).fill(false),
        acted: Array(n).fill(false),
        handNumber: 1,
        maxHands: Number.isInteger(options.maxHands) && options.maxHands > 0 ? options.maxHands : 30,
        startingStack,
        smallBlind: Number.isInteger(options.smallBlind) && options.smallBlind > 0 ? options.smallBlind : 10,
        bigBlind: Number.isInteger(options.bigBlind) && options.bigBlind > 0 ? options.bigBlind : 20,
        smallBlindSeat: null,
        bigBlindSeat: null,
        deck: [],
        revealedHands: null,
        lastHand: null,
        help: cfg.help,
      };
      s.minRaise = s.bigBlind;
      startHand(s);
      return s;
    },
    legal: legalMoves,
    apply: applyMove,
    view: viewState,
    bot: botMove,
  };
}

const holdem = makeEngine('holdem');
const omaha = makeEngine('omaha');
const draw5 = makeEngine('draw5');

module.exports = {
  holdem, omaha, draw5,
  _test: {
    evaluate5, bestHand, compareScores, distributePots,
    CATEGORY_NAMES, rankValue,
  },
};
