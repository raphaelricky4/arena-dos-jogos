// Arena dos Jogos — Fase 1 CARTAS + SINUCA (motores validados no servidor).
// Tudo gratuito, valendo pontos da Arena. Sem dinheiro, carteira ou apostas.
'use strict';

const clone = (o) => JSON.parse(JSON.stringify(o));
const rnd = (n) => Math.floor(Math.random() * n);
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function base() {
  return { turn: 0, finished: false, winner: null, draw: false, moveCount: 0, message: '', lastMove: null };
}
function finish(s, winner, message) {
  s.finished = true;
  s.draw = winner === null;
  s.winner = winner;
  s.message = message || (winner === null ? 'Empate!' : 'Fim de partida!');
}

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS52 = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
function deck52() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS52) d.push({ r, s });
  return shuffle(d);
}
const cardKey = (c) => `${c.r}${c.s}`;

// ------------------------------------------------------------------ TRUCO PAULISTA
// 4 jogadores em dupla (0+2 contra 1+3), baralho de 40 cartas, vira define as
// manilhas. Mão vale 1; truco 3, seis 6, nove 9, doze 12. Placar até 12.
// Simplificação documentada: com uma dupla em 11 (mão de onze), a mão vale 3
// e não pode pedir truco; com as duas em 11, idem (sem mão de ferro coberta).
const TRUCO_RANKS = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];
const TRUCO_SUIT_POWER = { '♦': 0, '♠': 1, '♥': 2, '♣': 3 }; // ouros < espadas < copas < paus
function trucoDeck() {
  const d = [];
  for (const s of SUITS) for (const r of TRUCO_RANKS) d.push({ r, s });
  return shuffle(d);
}
function trucoStrength(card, manilhaRank) {
  if (card.r === manilhaRank) return 100 + TRUCO_SUIT_POWER[card.s];
  return TRUCO_RANKS.indexOf(card.r);
}
function trucoDeal(s) {
  const deck = trucoDeck();
  s.hands = [0, 1, 2, 3].map(() => deck.splice(0, 3));
  s.vira = deck[0];
  s.manilha = TRUCO_RANKS[(TRUCO_RANKS.indexOf(s.vira.r) + 1) % TRUCO_RANKS.length];
  s.trick = [];
  s.trickResults = [];
  s.leader = (s.dealer + 1) % 4;
  s.turn = s.leader;
  s.phase = 'play';
  s.pendingRaise = null;
  s.lastRaiserTeam = null;
  s.maoDeOnze = s.score[0] === 11 || s.score[1] === 11;
  s.stake = s.maoDeOnze ? 3 : 1;
  s.message = s.maoDeOnze
    ? `Mão de onze! Esta mão vale 3 e não pode pedir truco. Vira: ${s.vira.r}${s.vira.s} — manilha é ${s.manilha}.`
    : `Vira: ${s.vira.r}${s.vira.s} — manilha é ${s.manilha}. Boa mão!`;
}
function trucoHandWinner(s) {
  const r = s.trickResults;
  const wins = [r.filter((x) => x === 0).length, r.filter((x) => x === 1).length];
  if (wins[0] === 2) return 0;
  if (wins[1] === 2) return 1;
  if (r.length < 3) {
    // Canga na 1ª: quem fizer a 2ª leva a mão. Canga nas duas primeiras: a 3ª decide.
    if (r[0] === null && r.length === 2 && r[1] !== null) return r[1];
    return null;
  }
  if (wins[0] !== wins[1]) return wins[0] > wins[1] ? 0 : 1;
  if (r[0] !== null) return r[0]; // 1x1 e 3ª cangada: vale a 1ª vaza
  return s.leader % 2; // tudo cangado: a mão (quem começou) leva
}
function trucoEndHand(s, team, reason) {
  s.score[team] = Math.min(12, s.score[team] + s.stake);
  s.lastHand = { winnerTeam: team, points: s.stake, reason, score: s.score.slice() };
  if (s.score[team] >= 12) {
    s.winningSeats = team === 0 ? [0, 2] : [1, 3];
    finish(s, s.winningSeats[0], `🏆 A dupla vencedora fez ${s.score[team]} pontos e levou o truco!`);
    return;
  }
  s.phase = 'handEnd';
  s.dealer = (s.dealer + 1) % 4;
  s.turn = (s.active || []).findIndex((a) => a !== false); if (s.turn < 0) s.turn = s.dealer; // anfitrião puxa a próxima mão
  s.message = `${reason} Placar: ${s.score[0]} × ${s.score[1]}. Toque em "Próxima mão".`;
}
const truco = {
  create(playerCount, options = {}) {
    const s = {
      ...base(), game: 'truco', score: [0, 0], dealer: options.dealer || 0,
      handNumber: 1, active: [true, true, true, true], lastHand: null,
    };
    trucoDeal(s);
    return s;
  },
  legal(s, p) {
    if (s.finished) return [];
    if (s.phase === 'handEnd') return [{ action: 'nextHand' }];
    if (s.pendingRaise) {
      if (s.turn !== p) return [];
      const moves = [{ action: 'accept' }, { action: 'fold' }];
      if (s.pendingRaise.proposed < 12) moves.push({ action: 'reraise' });
      return moves;
    }
    if (s.turn !== p) return [];
    const moves = s.hands[p].map((card, index) => ({ action: 'play', index, card }));
    if (!s.maoDeOnze && s.stake < 12 && s.lastRaiserTeam !== p % 2) moves.push({ action: 'raise' });
    return moves;
  },
  apply(s, p, m) {
    if (s.finished) return 'A partida acabou.';
    if (s.phase === 'handEnd') {
      if (m.action !== 'nextHand') return 'A mão acabou. Puxe a próxima mão.';
      s.handNumber += 1;
      trucoDeal(s);
      return null;
    }
    if (s.pendingRaise) {
      if (s.turn !== p) return 'Aguardando a resposta da outra dupla.';
      const pr = s.pendingRaise;
      if (m.action === 'accept') {
        s.stake = pr.proposed;
        s.lastRaiserTeam = pr.byTeam;
        s.pendingRaise = null;
        s.turn = pr.resumeSeat !== undefined ? pr.resumeSeat : pr.bySeat; // volta p/ quem ia jogar a carta
        s.message = `Aceito! A mão agora vale ${s.stake}.`;
        return null;
      }
      if (m.action === 'fold') {
        const team = pr.byTeam;
        s.pendingRaise = null;
        trucoEndHand(s, team, `A outra dupla correu. +${s.stake} para a dupla que pediu.`);
        return null;
      }
      if (m.action === 'reraise') {
        if (pr.proposed >= 12) return 'Já está no doze!';
        const next = pr.proposed === 3 ? 6 : pr.proposed === 6 ? 9 : 12;
        s.stake = pr.proposed;
        s.lastRaiserTeam = pr.byTeam;
        s.pendingRaise = { byTeam: p % 2, bySeat: p, proposed: next, resumeSeat: pr.resumeSeat !== undefined ? pr.resumeSeat : pr.bySeat };
        s.turn = (p + 1) % 4;
        s.message = `Pediu ${next}! A outra dupla aceita, corre ou aumenta?`;
        return null;
      }
      return 'Responda: aceitar, correr ou aumentar.';
    }
    if (s.turn !== p) return 'Não é a sua vez.';
    if (m.action === 'raise') {
      if (s.maoDeOnze) return 'Na mão de onze não pode pedir truco.';
      if (s.stake >= 12) return 'Já está no doze!';
      if (s.lastRaiserTeam === p % 2) return 'Sua dupla pediu por último. Aguarde a outra dupla aumentar.';
      const proposed = s.stake === 1 ? 3 : s.stake === 3 ? 6 : s.stake === 6 ? 9 : 12;
      s.pendingRaise = { byTeam: p % 2, bySeat: p, proposed, resumeSeat: p };
      s.turn = (p + 1) % 4;
      s.message = proposed === 3 ? 'TRUCO! A outra dupla aceita, corre ou pede seis?' : `Pediu ${proposed}! Aceita, corre ou aumenta?`;
      return null;
    }
    if (m.action !== 'play') return 'Jogada inválida.';
    const idx = Number(m.index);
    if (!Number.isInteger(idx) || !s.hands[p][idx]) return 'Carta inválida.';
    const [card] = s.hands[p].splice(idx, 1);
    s.trick.push({ seat: p, card });
    s.lastMove = { seat: p, card };
    if (s.trick.length < 4) {
      s.turn = (p + 1) % 4;
      s.message = '';
      return null;
    }
    // Fecha a vaza.
    const strengths = s.trick.map((t) => trucoStrength(t.card, s.manilha));
    const best = Math.max(...strengths);
    const winners = s.trick.filter((t, i) => strengths[i] === best);
    const teams = [...new Set(winners.map((t) => t.seat % 2))];
    const trickWinner = teams.length === 1 ? teams[0] : null;
    s.trickResults.push(trickWinner);
    s.lastTrick = { cards: s.trick.slice(), winnerTeam: trickWinner };
    const handWinner = trucoHandWinner(s);
    if (handWinner !== null) {
      trucoEndHand(s, handWinner, trickWinner === null ? 'Mão decidida na canga!' : 'Mão fechada!');
      return null;
    }
    s.leader = trickWinner === null ? s.leader : winners[0].seat;
    s.turn = s.leader;
    s.trick = [];
    s.message = trickWinner === null ? 'Cangou! Próxima vaza decide.' : 'Vaza fechada. Quem fez começa a próxima.';
    return null;
  },
  view(s, p) {
    const v = clone(s);
    v.myHand = s.hands[p] || [];
    v.handCounts = s.hands.map((h) => h.length);
    delete v.hands;
    return v;
  },
  bot(s, p) {
    const moves = truco.legal(s, p);
    if (!moves.length) return null;
    if (s.phase === 'handEnd') return { action: 'nextHand' };
    const handPower = (s.hands[p] || []).reduce((a, c) => a + trucoStrength(c, s.manilha), 0);
    if (s.pendingRaise) {
      if (handPower >= 105 && s.pendingRaise.proposed < 12 && Math.random() < 0.5) return { action: 'reraise' };
      if (handPower >= 18 || s.pendingRaise.proposed === 3) return { action: 'accept' };
      return { action: 'fold' };
    }
    const raise = moves.find((m) => m.action === 'raise');
    if (raise && handPower >= 108 && Math.random() < 0.65) return raise;
    const plays = moves.filter((m) => m.action === 'play')
      .sort((a, b) => trucoStrength(a.card, s.manilha) - trucoStrength(b.card, s.manilha));
    // Se o parceiro já está ganhando a vaza, joga a menor; se dá p/ ganhar barato, ganha.
    const trickBest = s.trick.length ? Math.max(...s.trick.map((t) => trucoStrength(t.card, s.manilha))) : -1;
    const partnerWinning = s.trick.some((t) => t.seat % 2 === p % 2 && trucoStrength(t.card, s.manilha) === trickBest);
    if (partnerWinning) return plays[0];
    return plays.find((m) => trucoStrength(m.card, s.manilha) > trickBest) || plays[0];
  },
};

// ------------------------------------------------------------------ BLACKJACK (21)
// Contra a banca (computador). Aposta em fichas de pontos da sessão (sem
// dinheiro): saldo inicial 500, apostas 10/25/50/100. Banca para em todo 17.
// Blackjack natural paga 3:2 nas fichas. Pode dobrar na primeira decisão.
function bjValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards) {
    if (c.r === 'A') { total += 11; aces++; }
    else if (['K', 'Q', 'J'].includes(c.r)) total += 10;
    else total += Number(c.r);
  }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}
function bjDeal(s) {
  s.deck = deck52();
  s.playerCards = [s.deck.pop(), s.deck.pop()];
  s.dealerCards = [s.deck.pop(), s.deck.pop()];
  s.phase = 'play';
  s.doubled = false;
  s.message = 'Sua vez: pedir carta ou parar?';
  if (bjValue(s.playerCards) === 21) bjSettle(s);
}
function bjSettle(s) {
  while (bjValue(s.dealerCards) < 17) s.dealerCards.push(s.deck.pop());
  const pv = bjValue(s.playerCards), dv = bjValue(s.dealerCards);
  const playerBJ = s.playerCards.length === 2 && pv === 21;
  const dealerBJ = s.dealerCards.length === 2 && dv === 21;
  s.phase = 'done';
  if (pv > 21) { s.result = 'lose'; finish(s, 1, `Você estourou com ${pv}. A banca levou ${s.bet} fichas.`); }
  else if (playerBJ && !dealerBJ) {
    const gain = Math.floor(s.bet * 1.5);
    s.balance += s.bet + gain;
    s.result = 'blackjack';
    finish(s, 0, `🂡 BLACKJACK! Você ganhou ${gain} fichas (paga 3:2).`);
  } else if (dealerBJ && !playerBJ) { s.result = 'lose'; finish(s, 1, `Blackjack da banca. Você perdeu ${s.bet} fichas.`); }
  else if (dv > 21 || pv > dv) {
    s.balance += s.bet * 2;
    s.result = 'win';
    finish(s, 0, dv > 21 ? `A banca estourou com ${dv}! Você ganhou ${s.bet} fichas.` : `Você fez ${pv} contra ${dv} da banca. Ganhou ${s.bet} fichas!`);
  } else if (pv === dv) {
    s.balance += s.bet;
    s.result = 'push';
    finish(s, null, `Empate em ${pv}. Suas ${s.bet} fichas voltaram.`);
  } else { s.result = 'lose'; finish(s, 1, `Banca fez ${dv} contra seus ${pv}. Você perdeu ${s.bet} fichas.`); }
}
const blackjack = {
  create(playerCount, options = {}) {
    return {
      ...base(), game: 'blackjack', phase: 'bet', balance: options.balance ?? 500,
      bet: 0, playerCards: [], dealerCards: [], deck: [], result: null, doubled: false,
      message: 'Escolha sua aposta em fichas de pontos (sem dinheiro) para receber as cartas.',
    };
  },
  legal(s, p) {
    if (s.finished || p !== 0) return [];
    if (s.phase === 'bet') return [10, 25, 50, 100].filter((v) => v <= s.balance).map((amount) => ({ action: 'bet', amount }));
    if (s.phase === 'play') {
      const moves = [{ action: 'hit' }, { action: 'stand' }];
      if (s.playerCards.length === 2 && s.balance >= s.bet) moves.push({ action: 'double' });
      return moves;
    }
    return [];
  },
  apply(s, p, m) {
    if (p !== 0) return 'Você joga contra a banca.';
    if (s.finished) return 'A mão acabou. Jogue novamente para outra mão.';
    if (s.phase === 'bet') {
      const amount = Number(m.amount);
      if (m.action !== 'bet' || ![10, 25, 50, 100].includes(amount)) return 'Aposta inválida. Use 10, 25, 50 ou 100 fichas.';
      if (amount > s.balance) return 'Fichas insuficientes para essa aposta.';
      s.bet = amount;
      s.balance -= amount;
      bjDeal(s);
      return null;
    }
    if (s.phase !== 'play') return 'Aguarde a próxima mão.';
    if (m.action === 'hit') {
      s.playerCards.push(s.deck.pop());
      const v = bjValue(s.playerCards);
      if (v > 21) bjSettle(s);
      else if (v === 21) bjSettle(s);
      else s.message = `Você tem ${v}. Pedir outra ou parar?`;
      return null;
    }
    if (m.action === 'double') {
      if (s.playerCards.length !== 2 || s.balance < s.bet) return 'Não dá para dobrar agora.';
      s.balance -= s.bet;
      s.bet *= 2;
      s.doubled = true;
      s.playerCards.push(s.deck.pop());
      bjSettle(s);
      return null;
    }
    if (m.action === 'stand') { bjSettle(s); return null; }
    return 'Jogada inválida.';
  },
  view(s) {
    const v = clone(s);
    delete v.deck;
    v.playerValue = s.playerCards.length ? bjValue(s.playerCards) : null;
    v.dealerValue = s.phase === 'done' && s.dealerCards.length ? bjValue(s.dealerCards)
      : s.dealerCards.length ? bjValue([s.dealerCards[0]]) : null;
    if (s.phase !== 'done' && s.dealerCards.length === 2)
      v.dealerCards = [s.dealerCards[0], { hidden: true }];
    return v;
  },
  bot() { return null; },
};

// ------------------------------------------------------------------ PIFE
// 2 a 4 jogadores, 9 cartas. Na vez: compra do monte ou do descarte e
// descarta. Bate quem descartar e ficar com 9 cartas em 3 jogos: trinca
// (mesmo valor, naipes diferentes) ou sequência do mesmo naipe (Ás vale
// baixo A-2-3 ou alto Q-K-A, sem virar K-A-2). Sem carta coringa.
function pifeMeld(cards) {
  if (cards.length !== 3) return false;
  if (cards.every((c) => c.r === cards[0].r) && new Set(cards.map((c) => c.s)).size === 3) return true;
  if (!cards.every((c) => c.s === cards[0].s)) return false;
  const vals = cards.map((c) => RANKS52.indexOf(c.r) + 1).sort((a, b) => a - b);
  if (vals[1] === vals[0] + 1 && vals[2] === vals[1] + 1) return true;
  return vals.join(',') === '1,12,13'; // Q-K-A
}
function pifeCanBeat(cards) {
  if (cards.length !== 9) return false;
  const idx = cards.map((_, i) => i);
  const combos = [];
  for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) for (let c = b + 1; c < 9; c++) combos.push([a, b, c]);
  for (const first of combos) {
    if (!pifeMeld(first.map((i) => cards[i]))) continue;
    const rest = idx.filter((i) => !first.includes(i));
    for (const second of combos) {
      if (!second.every((i) => rest.includes(i))) continue;
      if (!pifeMeld(second.map((i) => cards[i]))) continue;
      const third = rest.filter((i) => !second.includes(i));
      if (pifeMeld(third.map((i) => cards[i]))) return true;
    }
  }
  return false;
}
function pifeDeadwood(cards) {
  // Heurística do bot: carta "solta" vale o número dela; pares/sequências valem pouco.
  return cards.reduce((sum, c, i) => {
    const linked = cards.some((o, j) => j !== i && (o.r === c.r ||
      (o.s === c.s && Math.abs(RANKS52.indexOf(o.r) - RANKS52.indexOf(c.r)) <= 2)));
    const v = c.r === 'A' ? 1 : ['K', 'Q', 'J'].includes(c.r) ? 10 : Number(c.r);
    return sum + (linked ? 1 : v);
  }, 0);
}
const pife = {
  create(playerCount = 2, options = {}) {
    const n = Math.min(4, Math.max(2, playerCount || 2));
    const deck = deck52();
    const hands = Array.from({ length: n }, () => deck.splice(0, 9));
    const discard = [deck.pop()];
    return {
      ...base(), game: 'pife', hands, stock: deck, discard, phase: 'draw',
      turn: options.dealer ? options.dealer % n : 0,
      active: Array(n).fill(true),
      message: 'Compre do monte ou pegue o descarte, depois descarte uma carta. Bata com 3 jogos (trincas ou sequências).',
    };
  },
  legal(s, p) {
    if (s.finished || s.turn !== p) return [];
    if (s.phase === 'draw') return [{ action: 'drawStock' }, { action: 'drawDiscard' }];
    return s.hands[p].map((card, index) => ({
      action: 'discard', index, card,
      canBeat: pifeCanBeat(s.hands[p].filter((_, i) => i !== index)),
    }));
  },
  apply(s, p, m) {
    if (s.finished) return 'A partida acabou.';
    if (s.turn !== p) return 'Não é a sua vez.';
    if (s.phase === 'draw') {
      if (m.action === 'drawDiscard') {
        if (!s.discard.length) return 'Não há descarte para pegar.';
        s.hands[p].push(s.discard.pop());
      } else if (m.action === 'drawStock') {
        if (!s.stock.length) {
          if (s.discard.length <= 1) return 'O monte acabou.';
          const top = s.discard.pop();
          s.stock = shuffle(s.discard);
          s.discard = [top];
        }
        s.hands[p].push(s.stock.pop());
      } else return 'Primeiro compre uma carta (monte ou descarte).';
      s.phase = 'discard';
      s.message = 'Agora descarte uma carta.';
      return null;
    }
    if (m.action !== 'discard') return 'Descarte uma carta para passar a vez.';
    const idx = Number(m.index);
    if (!Number.isInteger(idx) || !s.hands[p][idx]) return 'Carta inválida.';
    const remaining = s.hands[p].filter((_, i) => i !== idx);
    if (m.declare && !pifeCanBeat(remaining))
      return 'Batida inválida: suas 9 cartas ainda não formam 3 jogos (trincas ou sequências).';
    const [card] = s.hands[p].splice(idx, 1);
    s.discard.push(card);
    s.lastMove = { seat: p, card };
    if (m.declare || pifeCanBeat(s.hands[p])) {
      s.revealedHands = clone(s.hands);
      finish(s, p, '🃏 BATEU! Três jogos fechados no pife.');
      return null;
    }
    s.phase = 'draw';
    let next = (p + 1) % s.hands.length;
    while (s.active && s.active[next] === false && next !== p) next = (next + 1) % s.hands.length;
    s.turn = next;
    s.message = '';
    return null;
  },
  view(s, p) {
    const v = clone(s);
    v.myHand = s.hands[p] || [];
    v.handCounts = s.hands.map((h) => h.length);
    v.stockCount = s.stock.length;
    v.discardTop = s.discard[s.discard.length - 1] || null;
    v.discardCount = s.discard.length;
    delete v.hands;
    delete v.stock;
    delete v.discard;
    if (!s.finished) delete v.revealedHands;
    return v;
  },
  bot(s, p) {
    const moves = pife.legal(s, p);
    if (!moves.length) return null;
    if (s.phase === 'draw') {
      const top = s.discard[s.discard.length - 1];
      if (top && pifeDeadwood([...s.hands[p], top]) < pifeDeadwood(s.hands[p]) + 4)
        return { action: 'drawDiscard' };
      return { action: 'drawStock' };
    }
    let best = null;
    for (const mv of moves) {
      const rest = s.hands[p].filter((_, i) => i !== mv.index);
      if (mv.canBeat) return { action: 'discard', index: mv.index, declare: true };
      const score = pifeDeadwood(rest);
      if (!best || score < best.score) best = { mv, score };
    }
    return { action: 'discard', index: best.mv.index };
  },
};

// ------------------------------------------------------------------ PACIÊNCIA KLONDIKE
// Solo. Comprar 1 carta do monte. Tableau alternando cores em ordem
// decrescente; fundações por naipe do Ás ao Rei; Rei em coluna vazia.
// Desfazer, novo jogo, contador de movimentos e tempo.
const rankNum = (r) => RANKS52.indexOf(r) + 1;
const isRed = (c) => c.s === '♥' || c.s === '♦';
function klondikeDeal() {
  const deck = deck52();
  const tableau = [];
  for (let col = 0; col < 7; col++) {
    const pile = deck.splice(0, col + 1).map((c, i) => ({ ...c, up: i === col }));
    tableau.push(pile);
  }
  return {
    ...base(), game: 'klondike', stock: deck, waste: [], foundations: [[], [], [], []],
    tableau, moves: 0, startedAt: Date.now(), undoStack: [], won: false,
    message: 'Monte as 4 fundações do Ás ao Rei. Clique numa carta e depois no destino.',
  };
}
function klondikeSnapshot(s) {
  return clone({ stock: s.stock, waste: s.waste, foundations: s.foundations, tableau: s.tableau, moves: s.moves });
}
function klondikeCanTableau(card, destPile) {
  if (!destPile.length) return card.r === 'K';
  const top = destPile[destPile.length - 1];
  return top.up && isRed(top) !== isRed(card) && rankNum(top.r) === rankNum(card.r) + 1;
}
function klondikeCanFoundation(card, pile) {
  if (!pile.length) return card.r === 'A';
  const top = pile[pile.length - 1];
  return top.s === card.s && rankNum(card.r) === rankNum(top.r) + 1;
}
function klondikeSource(s, from) {
  if (!from) return null;
  if (from.type === 'waste') return s.waste.length ? { cards: [s.waste[s.waste.length - 1]], pile: s.waste } : null;
  if (from.type === 'foundation') {
    const pile = s.foundations[from.index];
    return pile?.length ? { cards: [pile[pile.length - 1]], pile } : null;
  }
  if (from.type === 'tableau') {
    const pile = s.tableau[from.index];
    if (!pile) return null;
    const start = Number(from.cardIndex);
    if (!Number.isInteger(start) || start < 0 || start >= pile.length || !pile[start].up) return null;
    const cards = pile.slice(start);
    for (let i = 1; i < cards.length; i++)
      if (!cards[i].up || isRed(cards[i]) === isRed(cards[i - 1]) || rankNum(cards[i - 1].r) !== rankNum(cards[i].r) + 1) return null;
    return { cards, pile, start };
  }
  return null;
}
const klondike = {
  create() { return klondikeDeal(); },
  legal(s) {
    if (s.finished) return [];
    return [{ action: 'draw' }, { action: 'undo' }, { action: 'newGame' }, { action: 'move' }];
  },
  apply(s, p, m) {
    if (p !== 0) return 'Paciência é solo.';
    if (m.action === 'newGame') {
      const keep = { round: s.round, session: s.session, playerIds: s.playerIds, lastResult: s.lastResult };
      Object.assign(s, klondikeDeal(), keep);
      return null;
    }
    if (s.finished) return 'Você já venceu! Jogue novamente para outra partida.';
    if (m.action === 'undo') {
      const prev = s.undoStack.pop();
      if (!prev) return 'Nada para desfazer.';
      Object.assign(s, prev);
      s.message = 'Jogada desfeita.';
      return null;
    }
    if (m.action === 'draw') {
      s.undoStack.push(klondikeSnapshot(s));
      if (s.undoStack.length > 80) s.undoStack.shift();
      if (s.stock.length) s.waste.push(s.stock.pop());
      else if (s.waste.length) { s.stock = s.waste.reverse(); s.waste = []; }
      else { s.undoStack.pop(); return 'Monte e descarte vazios.'; }
      s.moves += 1;
      return null;
    }
    if (m.action !== 'move') return 'Jogada inválida.';
    const src = klondikeSource(s, m.from);
    if (!src) return 'Carta de origem inválida.';
    const to = m.to || {};
    let destPile = null;
    if (to.type === 'foundation') {
      if (src.cards.length !== 1) return 'Para a fundação vai uma carta por vez.';
      destPile = s.foundations[to.index];
      if (!destPile || !klondikeCanFoundation(src.cards[0], destPile))
        return 'Fundação: mesmo naipe, do Ás ao Rei em ordem.';
    } else if (to.type === 'tableau') {
      destPile = s.tableau[to.index];
      if (!destPile || (m.from.type === 'tableau' && m.from.index === to.index)) return 'Destino inválido.';
      if (!klondikeCanTableau(src.cards[0], destPile))
        return 'No tableau: cores alternadas, ordem decrescente (Rei em coluna vazia).';
    } else return 'Destino inválido.';
    s.undoStack.push(klondikeSnapshot(s));
    if (s.undoStack.length > 80) s.undoStack.shift();
    src.pile.splice(src.pile.length - src.cards.length, src.cards.length);
    destPile.push(...src.cards);
    if (m.from.type === 'tableau') {
      const pile = s.tableau[m.from.index];
      if (pile.length && !pile[pile.length - 1].up) pile[pile.length - 1].up = true;
    }
    s.moves += 1;
    if (s.foundations.reduce((a, f) => a + f.length, 0) === 52) {
      s.won = true;
      finish(s, 0, `🏆 Você venceu a paciência em ${s.moves} movimentos!`);
    }
    return null;
  },
  view(s) {
    const v = clone(s);
    v.stockCount = s.stock.length;
    v.wasteTop = s.waste[s.waste.length - 1] || null;
    v.wasteCount = s.waste.length;
    v.undoCount = s.undoStack.length;
    delete v.stock;
    delete v.waste;
    delete v.undoStack;
    return v;
  },
  bot() { return null; },
};

// ------------------------------------------------------------------ SINUCA BOLA 8
// Mesa 1000x500, física determinística no servidor: colisão entre bolas,
// tabelas com restituição e atrito. O servidor guarda os quadros da tacada
// (lastShot.frames) e os dois aparelhos animam o mesmo resultado.
// Regras simplificadas e documentadas: mesa aberta até a 1ª bola encaçapada
// definir lisas/listadas; encaçapar bola do seu grupo continua a vez; falta
// (branca encaçapada, não acertar nenhuma bola ou acertar primeiro bola do
// adversário/8 antes da hora) passa a vez e o adversário coloca a branca
// onde quiser; bola 8 só por último (antes da hora ou com a branca = derrota;
// na saída, a 8 volta para a mesa). Sem anunciar caçapa.
const POOL = { W: 1000, H: 500, R: 14, pocketR: 27 };
const POOL_POCKETS = [
  { x: 0, y: 0 }, { x: 500, y: 0 }, { x: 1000, y: 0 },
  { x: 0, y: 500 }, { x: 500, y: 500 }, { x: 1000, y: 500 },
];
function poolRack() {
  const balls = [{ n: 0, x: 250, y: 250, pocketed: false }];
  const order = [1, 9, 2, 8, 10, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
  let k = 0;
  for (let row = 0; row < 5; row++)
    for (let i = 0; i <= row; i++) {
      balls.push({
        n: order[k++],
        x: 700 + row * (POOL.R * 2 * 0.87),
        y: 250 + (i - row / 2) * (POOL.R * 2 + 0.5),
        pocketed: false,
      });
    }
  return balls;
}
const poolGroupOf = (n) => (n >= 1 && n <= 7 ? 'lisas' : n >= 9 && n <= 15 ? 'listadas' : null);
function poolSimulate(ballsIn, angle, power) {
  const balls = ballsIn.map((b) => ({ ...b, vx: 0, vy: 0 }));
  const cue = balls.find((b) => b.n === 0);
  const speed = 180 + power * 1150;
  cue.vx = Math.cos(angle) * speed;
  cue.vy = Math.sin(angle) * speed;
  const dt = 1 / 240;
  const frames = [];
  const pocketed = [];
  let firstHit = null;
  for (let step = 0; step < 240 * 14; step++) {
    let moving = false;
    for (const b of balls) {
      if (b.pocketed) continue;
      if (Math.hypot(b.vx, b.vy) > 4) moving = true;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const damp = Math.pow(0.42, dt); // atrito do feltro
      b.vx *= damp; b.vy *= damp;
      if (Math.hypot(b.vx, b.vy) <= 4) { b.vx = 0; b.vy = 0; }
      // Tabelas
      if (b.x < POOL.R) { b.x = POOL.R; b.vx = Math.abs(b.vx) * 0.82; }
      if (b.x > POOL.W - POOL.R) { b.x = POOL.W - POOL.R; b.vx = -Math.abs(b.vx) * 0.82; }
      if (b.y < POOL.R) { b.y = POOL.R; b.vy = Math.abs(b.vy) * 0.82; }
      if (b.y > POOL.H - POOL.R) { b.y = POOL.H - POOL.R; b.vy = -Math.abs(b.vy) * 0.82; }
      // Caçapas
      for (const pk of POOL_POCKETS) {
        if (Math.hypot(b.x - pk.x, b.y - pk.y) < POOL.pocketR) {
          b.pocketed = true; b.vx = 0; b.vy = 0;
          pocketed.push(b.n);
          break;
        }
      }
    }
    // Colisões entre bolas (massas iguais, elástica)
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j];
      if (a.pocketed || b.pocketed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= POOL.R * 2) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = POOL.R * 2 - dist;
      a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2; b.y += ny * overlap / 2;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const rel = rvx * nx + rvy * ny;
      if (rel < 0) {
        a.vx += rel * nx; a.vy += rel * ny;
        b.vx -= rel * nx; b.vy -= rel * ny;
        if (firstHit === null) {
          if (a.n === 0) firstHit = b.n;
          else if (b.n === 0) firstHit = a.n;
        }
      }
    }
    if (step % 6 === 0)
      frames.push(balls.map((b) => [b.n, Math.round(b.x), Math.round(b.y), b.pocketed ? 1 : 0]));
    if (!moving && step > 10) break;
  }
  frames.push(balls.map((b) => [b.n, Math.round(b.x), Math.round(b.y), b.pocketed ? 1 : 0]));
  return {
    balls: balls.map(({ n, x, y, pocketed: pk }) => ({ n, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, pocketed: pk })),
    pocketed, firstHit, frames,
  };
}
function poolCleared(s, p) {
  const g = s.groups[p];
  if (!g) return false;
  return s.balls.every((b) => poolGroupOf(b.n) !== g || b.pocketed);
}
const sinuca8 = {
  create(playerCount, options = {}) {
    return {
      ...base(), game: 'sinuca8', balls: poolRack(), groups: [null, null],
      phase: 'aim', breakShot: true, shotSeq: 0, lastShot: null, fouls: [0, 0],
      turn: options.breaker || 0,
      message: 'Saída! Mire arrastando na mesa, ajuste a força e taque. Mesa aberta: a 1ª bola encaçapada define lisas/listadas.',
    };
  },
  legal(s, p) {
    if (s.finished || s.turn !== p) return [];
    if (s.phase === 'place') return [{ action: 'placeCue' }];
    return [{ action: 'shoot' }];
  },
  apply(s, p, m) {
    if (s.finished) return 'A partida acabou.';
    if (s.turn !== p) return 'Não é a sua vez.';
    if (s.phase === 'place') {
      if (m.action !== 'placeCue') return 'Coloque a bola branca na mesa (toque onde quer).';
      const x = Number(m.x), y = Number(m.y);
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < POOL.R || x > POOL.W - POOL.R || y < POOL.R || y > POOL.H - POOL.R)
        return 'Posição inválida para a branca.';
      if (s.balls.some((b) => b.n !== 0 && !b.pocketed && Math.hypot(b.x - x, b.y - y) < POOL.R * 2))
        return 'A branca não pode ficar encostada em outra bola.';
      const cue = s.balls.find((b) => b.n === 0);
      cue.x = x; cue.y = y; cue.pocketed = false;
      s.phase = 'aim';
      s.message = 'Branca colocada. Mire e taque!';
      return null;
    }
    if (m.action !== 'shoot') return 'Mire e taque.';
    const angle = Number(m.angle), power = Number(m.power);
    if (!Number.isFinite(angle) || !Number.isFinite(power) || power <= 0 || power > 1)
      return 'Tacada inválida (direção/força).';
    const wasBreak = s.breakShot;
    const clearedBefore = poolCleared(s, p);
    const sim = poolSimulate(s.balls, angle, power);
    s.balls = sim.balls;
    s.shotSeq += 1;
    const downsampled = sim.frames.length > 180;
    const frames = downsampled
      ? sim.frames.filter((_, i) => i % 2 === 0 || i === sim.frames.length - 1) : sim.frames;
    // Quadros a cada 6 passos de 1/240s = 25ms (50ms quando reduzidos):
    // o cliente interpola entre eles e anima a tacada suave a 60fps,
    // igual nos dois aparelhos.
    s.lastShot = { seq: s.shotSeq, by: p, angle, power, frames, frameMs: downsampled ? 50 : 25, pocketed: sim.pocketed };
    s.breakShot = false;
    const cuePocketed = sim.pocketed.includes(0);
    const eightPocketed = sim.pocketed.includes(8);
    const objectPocketed = sim.pocketed.filter((n) => n !== 0 && n !== 8);
    // Bola 8 na saída: volta para a mesa (regra simplificada documentada).
    if (eightPocketed && wasBreak) {
      const eight = s.balls.find((b) => b.n === 8);
      eight.pocketed = false; eight.x = 700; eight.y = 250;
      if (s.balls.some((b) => b.n !== 8 && !b.pocketed && Math.hypot(b.x - eight.x, b.y - eight.y) < POOL.R * 2)) eight.x = 500;
      s.message = 'A 8 caiu na saída e voltou para a mesa.';
    } else if (eightPocketed) {
      if (clearedBefore && !cuePocketed) {
        finish(s, p, '🎱 Bola 8 encaçapada por último. Vitória na sinuca!');
      } else {
        finish(s, 1 - p, cuePocketed
          ? 'A 8 caiu junto com a branca. Derrota!'
          : 'A bola 8 caiu antes da hora. Derrota!');
      }
      return null;
    }
    // Define grupos na mesa aberta.
    let assigned = null;
    if (!s.groups[p] && objectPocketed.length && !cuePocketed) {
      const g = poolGroupOf(objectPocketed[0]);
      s.groups[p] = g;
      s.groups[1 - p] = g === 'lisas' ? 'listadas' : 'lisas';
      assigned = g;
    }
    // Faltas.
    let foul = null;
    if (cuePocketed) foul = 'A branca caiu!';
    else if (sim.firstHit === null) foul = 'Não acertou nenhuma bola.';
    else if (!wasBreak && s.groups[p] && !clearedBefore && poolGroupOf(sim.firstHit) !== s.groups[p])
      foul = 'Acertou primeiro uma bola que não é do seu grupo.';
    else if (!wasBreak && clearedBefore && sim.firstHit !== 8)
      foul = 'Era para acertar a bola 8 primeiro.';
    const minePocketed = s.groups[p]
      ? objectPocketed.filter((n) => poolGroupOf(n) === s.groups[p]).length
      : objectPocketed.length;
    if (foul) {
      s.fouls[p] += 1;
      s.turn = 1 - p;
      s.phase = 'place';
      const cue = s.balls.find((b) => b.n === 0);
      cue.pocketed = true; // volta quando o adversário colocar
      s.message = `Falta: ${foul} Bola na mão do adversário — ele coloca a branca onde quiser.`;
      return null;
    }
    if (minePocketed > 0) {
      s.message = assigned
        ? `Você ficou com as ${assigned}! Encaçapou e continua na vez.`
        : poolCleared(s, p) ? 'Grupo limpo! Agora é a bola 8.' : 'Encaçapou! Continua na vez.';
      return null;
    }
    s.turn = 1 - p;
    s.message = objectPocketed.length
      ? 'Caiu bola do adversário. Passou a vez.'
      : 'Nada caiu. Passou a vez.';
    return null;
  },
  view(s) { return clone(s); },
  bot(s, p) {
    if (s.phase === 'place') {
      for (const [x, y] of [[250, 250], [200, 150], [200, 350], [350, 250], [150, 250]]) {
        const c = clone(s);
        if (!sinuca8.apply(c, p, { action: 'placeCue', x, y })) return { action: 'placeCue', x, y };
      }
      return { action: 'placeCue', x: 120, y: 120 };
    }
    const cue = s.balls.find((b) => b.n === 0);
    const cleared = poolCleared(s, p);
    const targets = s.balls.filter((b) => !b.pocketed && b.n !== 0 &&
      (cleared ? b.n === 8 : !s.groups[p] ? b.n !== 8 : poolGroupOf(b.n) === s.groups[p]));
    let best = null;
    for (const t of targets) for (const pk of POOL_POCKETS) {
      const dx = pk.x - t.x, dy = pk.y - t.y;
      const d = Math.hypot(dx, dy) || 1;
      const ghost = { x: t.x - (dx / d) * POOL.R * 2, y: t.y - (dy / d) * POOL.R * 2 };
      const angle = Math.atan2(ghost.y - cue.y, ghost.x - cue.x);
      const cut = Math.abs(Math.atan2(dy, dx) - angle);
      const score = Math.hypot(ghost.x - cue.x, ghost.y - cue.y) + d * 0.6 + cut * 500;
      if (!best || score < best.score) best = { angle, score, dist: Math.hypot(ghost.x - cue.x, ghost.y - cue.y) + d };
    }
    if (!best) return { action: 'shoot', angle: 0, power: 0.5 };
    const error = (Math.random() - 0.5) * 0.012; // mira simples, erra um pouquinho
    return {
      action: 'shoot',
      angle: best.angle + error,
      power: Math.min(0.95, Math.max(0.3, best.dist / 1400)),
    };
  },
};

module.exports = {
  truco, blackjack, pife, klondike, sinuca8,
  _test: { trucoStrength, bjValue, pifeCanBeat, pifeMeld, poolSimulate, poolGroupOf, klondikeCanTableau, klondikeCanFoundation },
};
