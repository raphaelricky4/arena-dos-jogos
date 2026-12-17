// Arena dos Jogos — CARTAS de vazas/captura: Sueca, Copas (Hearts) e Escopa.
// Motores validados no servidor, no mesmo contrato de lib/cards-pool.js:
//   { create(playerCount, options), legal(s,p), apply(s,p,m)->erro|null,
//     view(s,p), bot(s,p) }
// Tudo gratuito, valendo pontos da Arena. Sem dinheiro, carteira ou apostas.
// Estado 100% JSON: turn, finished, winner, draw, message, lastMove, active[],
// hands, phase, help (regras/simplificações) e winningSeats nas duplas.
// view(s,p) esconde as mãos alheias (myHand + handCounts) e qualquer outra
// informação oculta (cartas passadas no Copas, monte/capturas na Escopa).
// bot(s,p) só usa a própria mão e informação pública (vaza/mesa/placar).
'use strict';

const clone = (o) => JSON.parse(JSON.stringify(o));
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
  s.phase = 'finished';
  s.message = message || (winner === null ? 'Empate!' : 'Fim de partida!');
}
// Fim de mão (sem fim de partida): anfitrião (1º assento ativo) puxa a próxima,
// como no truco — é ele quem o servidor deixa clicar em "Próxima mão".
function toHandEnd(s, message) {
  s.phase = 'handEnd';
  s.turn = (s.active || []).findIndex((a) => a !== false);
  if (s.turn < 0) s.turn = 0;
  s.message = message;
}
function viewHidden(s, p) {
  const v = clone(s);
  v.myHand = (s.hands && s.hands[p]) ? clone(s.hands[p]) : [];
  v.handCounts = (s.hands || []).map((h) => h.length);
  delete v.hands;
  return v;
}

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS52 = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
function deck52() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS52) d.push({ r, s });
  return shuffle(d);
}
const cardName = (c) => `${c.r}${c.s}`;
// Ordena a mão p/ exibição: por naipe, força decrescente dentro do naipe.
function sortHand(hand, strength) {
  hand.sort((a, b) => SUITS.indexOf(a.s) - SUITS.indexOf(b.s) || strength(b) - strength(a));
  return hand;
}

// ------------------------------------------------------------------ SUECA
// Dupla 2x2 (0+2 contra 1+3), baralho de 40 (A,7,K,J,Q,6,5,4,3,2), 10 cartas
// cada. Trunfo = naipe da última carta do carteador (a carta fica na mão dele
// e é mostrada a todos). Seguir o naipe é obrigatório (renúncia recusada).
// Força A>7>K>J>Q>6>5>4>3>2. Pontos A=11, 7=10, K=4, J=3, Q=2 (total 120).
// Mão: 61+ pontos vence e vale 1 jogo; 91+ vale 2 jogos; 120 (capote) vale 4;
// 60x60 ninguém marca. Partida até 4 jogos ganhos.
const SUECA_RANKS = ['2', '3', '4', '5', '6', 'Q', 'J', 'K', '7', 'A']; // fraco -> forte
const SUECA_POINTS = { A: 11, '7': 10, K: 4, J: 3, Q: 2 };
const suecaStrength = (c) => SUECA_RANKS.indexOf(c.r);
const suecaPoints = (c) => SUECA_POINTS[c.r] || 0;
function suecaDeck() {
  const d = [];
  for (const s of SUITS) for (const r of SUECA_RANKS) d.push({ r, s });
  return shuffle(d);
}
function suecaHandGames(winnerPoints) {
  if (winnerPoints >= 120) return 4;
  if (winnerPoints >= 91) return 2;
  if (winnerPoints >= 61) return 1;
  return 0;
}
// Quem está ganhando a vaza (trick = [{seat, card}]): trunfo mais forte, senão
// carta mais forte do naipe de saída.
function suecaTrickWinner(trick, trumpSuit) {
  let best = trick[0];
  for (const t of trick.slice(1)) {
    const tTrump = t.card.s === trumpSuit, bTrump = best.card.s === trumpSuit;
    if (tTrump && !bTrump) best = t;
    else if (tTrump === bTrump && t.card.s === best.card.s &&
      suecaStrength(t.card) > suecaStrength(best.card)) best = t;
  }
  return best;
}
function suecaDeal(s) {
  const deck = suecaDeck();
  s.hands = [0, 1, 2, 3].map(() => deck.splice(0, 10));
  // Última carta do carteador define (e mostra) o trunfo; continua na mão dele.
  s.trumpCard = clone(s.hands[s.dealer][s.hands[s.dealer].length - 1]);
  s.trumpSuit = s.trumpCard.s;
  s.hands.forEach((h) => sortHand(h, suecaStrength));
  s.trick = [];
  s.lastTrick = null;
  s.playedCards = [];
  s.trickNumber = 1;
  s.handPoints = [0, 0]; // pontos de cartas capturados nesta mão, por dupla
  s.tricksWon = [0, 0];
  s.leader = (s.dealer + 1) % 4;
  s.turn = s.leader;
  s.phase = 'play';
  s.message = `Trunfo: ${cardName(s.trumpCard)} (naipe ${s.trumpSuit}). ` +
    'Seguir o naipe é obrigatório. Mão vale 1 jogo (91+ vale 2, 120 vale 4).';
}
function suecaEndHand(s) {
  const [a, b] = s.handPoints;
  const winnerTeam = a === b ? null : (a > b ? 0 : 1);
  const games = winnerTeam === null ? 0 : suecaHandGames(Math.max(a, b));
  if (winnerTeam !== null) s.score[winnerTeam] += games;
  s.lastHand = { points: [a, b], winnerTeam, games, score: s.score.slice() };
  s.dealer = (s.dealer + 1) % 4;
  const resumo = `Mão fechada: ${a} × ${b} pontos de cartas.`;
  if (winnerTeam !== null && s.score[winnerTeam] >= s.targetGames) {
    s.winningSeats = winnerTeam === 0 ? [0, 2] : [1, 3];
    finish(s, s.winningSeats[0],
      `🏆 ${resumo} A dupla vencedora fez ${s.score[winnerTeam]} jogos e levou a sueca!`);
    return;
  }
  toHandEnd(s, winnerTeam === null
    ? `${resumo} Empate em 60×60: ninguém marca jogo. Jogos: ${s.score[0]} × ${s.score[1]}. Toque em "Próxima mão".`
    : `${resumo} +${games} jogo(s) para a dupla vencedora da mão. Jogos: ${s.score[0]} × ${s.score[1]}. Toque em "Próxima mão".`);
}
const sueca = {
  create(playerCount, options = {}) {
    const s = {
      ...base(), game: 'sueca', score: [0, 0], targetGames: 4,
      dealer: ((options.dealer || 0) % 4 + 4) % 4, handNumber: 1,
      active: [true, true, true, true], winningSeats: null, lastHand: null,
      help: 'Sueca em dupla (0+2 × 1+3): 10 cartas cada, trunfo é o naipe da última carta do carteador ' +
        '(mostrada a todos). Seguir o naipe é obrigatório. Força A>7>K>J>Q>6>5>4>3>2; ' +
        'pontos A=11, 7=10, K=4, J=3, Q=2 (120 no total). 61+ pontos vence a mão (1 jogo), ' +
        '91+ vale 2 jogos, 120 vale 4; 60×60 ninguém marca. Partida até 4 jogos. ' +
        'Sem renúncia combinada nem sinais: o servidor recusa não seguir o naipe.',
    };
    suecaDeal(s);
    return s;
  },
  legal(s, p) {
    if (s.finished) return [];
    if (s.phase === 'handEnd') return [{ action: 'nextHand' }];
    if (s.phase !== 'play' || s.turn !== p || !s.hands[p]) return [];
    const led = s.trick.length ? s.trick[0].card.s : null;
    const mustFollow = led && s.hands[p].some((c) => c.s === led);
    return s.hands[p]
      .map((card, index) => ({ action: 'play', index, card }))
      .filter((m) => !mustFollow || m.card.s === led);
  },
  apply(s, p, m) {
    if (s.finished) return 'A partida acabou.';
    if (s.phase === 'handEnd') {
      if (!m || m.action !== 'nextHand') return 'A mão acabou. Puxe a próxima mão.';
      s.handNumber += 1;
      suecaDeal(s);
      return null;
    }
    if (s.turn !== p) return 'Não é a sua vez.';
    if (!m || m.action !== 'play') return 'Jogada inválida: jogue uma carta.';
    const idx = Number(m.index);
    if (!Number.isInteger(idx) || !s.hands[p] || !s.hands[p][idx]) return 'Carta inválida.';
    const card = s.hands[p][idx];
    const led = s.trick.length ? s.trick[0].card.s : null;
    if (led && card.s !== led && s.hands[p].some((c) => c.s === led))
      return `Renúncia recusada: você tem carta de ${led} e precisa seguir o naipe.`;
    s.hands[p].splice(idx, 1);
    s.trick.push({ seat: p, card });
    s.playedCards.push({ seat: p, card });
    s.lastMove = { seat: p, action: 'play', card };
    if (s.trick.length < 4) {
      s.turn = (p + 1) % 4;
      s.message = '';
      return null;
    }
    const win = suecaTrickWinner(s.trick, s.trumpSuit);
    const pts = s.trick.reduce((a, t) => a + suecaPoints(t.card), 0);
    const team = win.seat % 2;
    s.handPoints[team] += pts;
    s.tricksWon[team] += 1;
    s.lastTrick = { cards: s.trick.slice(), winnerSeat: win.seat, winnerTeam: team, points: pts };
    s.trick = [];
    if (s.hands.every((h) => h.length === 0)) { suecaEndHand(s); return null; }
    s.trickNumber += 1;
    s.leader = win.seat;
    s.turn = win.seat;
    s.message = `Vaza de ${pts} ponto(s) para a dupla do assento ${win.seat + 1}. ` +
      `Pontos da mão: ${s.handPoints[0]} × ${s.handPoints[1]}.`;
    return null;
  },
  view(s, p) { return viewHidden(s, p); },
  bot(s, p) {
    const moves = sueca.legal(s, p);
    if (!moves.length) return null;
    if (s.phase === 'handEnd') return { action: 'nextHand' };
    const trickPts = s.trick.reduce((a, t) => a + suecaPoints(t.card), 0);
    const current = s.trick.length ? suecaTrickWinner(s.trick, s.trumpSuit) : null;
    const partnerWinning = current && current.seat % 2 === p % 2;
    const lastToPlay = s.trick.length === 3;
    let best = null;
    for (const mv of moves) {
      const c = mv.card;
      const isTrump = c.s === s.trumpSuit;
      let score = 0;
      if (!s.trick.length) {
        // Saindo: Ás/7 fora do trunfo costuma fazer a vaza; guardar trunfo.
        if (!isTrump && (c.r === 'A' || c.r === '7')) score += 30 + suecaPoints(c);
        else if (!isTrump) score += 10 - suecaStrength(c); // carta baixa p/ sondar
        else score -= 25 + suecaPoints(c); // não sair de trunfo à toa
      } else if (partnerWinning) {
        // Parceiro ganhando: carregar pontos, sem gastar trunfo.
        score += suecaPoints(c) * 3 - suecaStrength(c) * 0.1 - (isTrump ? 40 : 0);
      } else {
        const wouldWin = suecaTrickWinner([...s.trick, { seat: p, card: c }], s.trumpSuit).seat === p;
        if (wouldWin) {
          // Ganhar barato: vale mais se a vaza tem pontos ou é a última carta.
          score += 20 + trickPts * 2 + (lastToPlay ? 15 : 0)
            - suecaPoints(c) * 1.5 - suecaStrength(c) * 0.5 - (isTrump ? 12 : 0);
          if (!lastToPlay && trickPts === 0 && suecaPoints(c) >= 10) score -= 35; // não gastar Ás/7 em vaza vazia
        } else {
          score -= suecaPoints(c) * 3 + (isTrump ? 40 : 0) + suecaStrength(c) * 0.1;
        }
      }
      if (!best || score > best.score) best = { mv, score };
    }
    return { action: 'play', index: best.mv.index };
  },
};

// ------------------------------------------------------------------ COPAS (HEARTS)
// 4 jogadores individual, 13 cartas cada. Antes da rodada, passar 3 cartas
// (simultâneo): a direção gira a cada rodada — esquerda, direita, frente,
// sem passar, e repete. 2♣ sai primeiro, seguir o naipe é obrigatório e
// copas (♥) só pode sair depois de "aberta" (um ♥ descartado numa vaza de
// outro naipe; Q♠ descartada NÃO abre copas). Pontos: cada ♥ = 1, Q♠ = 13
// (26 por rodada). Atirar na lua (pegar os 26): −26 para quem atirou, 0 para
// os outros (escolha documentada; alternativa seria +26 p/ os outros).
// Partida até alguém passar de 100: vence a menor pontuação; empate na menor
// é draw. Simplificação: sem proibição de pontos na 1ª vaza.
//
// FASE DE PASSAR (servidor/bots): state.phase === 'pass',
// state.pendingPass = assentos que ainda não passaram, state.turn = primeiro
// pendente. legal(s,p) retorna as ações de passar de qualquer assento
// pendente (não só do turn) e bot(s,p) funciona para cada pendente. Para os
// bots passarem "na hora" mesmo se o 1º pendente for humano, o servidor deve
// avançar todo assento bot presente em pendingPass (botShouldAct do Copas:
// phase 'pass' && pendingPass.includes(botSeat)), chamando bot(s, assento);
// com turn = primeiro pendente, um laço só-por-turn também avança os bots
// quando eles são os primeiros da fila. As cartas escolhidas ficam em
// state.passBuffer (oculto no view) e só são entregues quando todos passam.
const COPAS_PASS_CYCLE = [
  { offset: 1, label: 'esquerda' },
  { offset: 3, label: 'direita' },
  { offset: 2, label: 'frente' },
  { offset: 0, label: 'sem passar' },
];
const copasPoints = (c) => (c.s === '♥' ? 1 : (c.r === 'Q' && c.s === '♠' ? 13 : 0));
const copasStrength = (c) => (c.r === 'A' ? 13 : RANKS52.indexOf(c.r)); // Ás é a mais forte
function copasTrickWinner(trick) {
  const led = trick[0].card.s;
  let best = trick[0];
  for (const t of trick.slice(1))
    if (t.card.s === led && copasStrength(t.card) > copasStrength(best.card)) best = t;
  return best;
}
function copasStartPlay(s) {
  s.phase = 'play';
  s.pendingPass = [];
  s.trick = [];
  s.trickNumber = 1;
  s.heartsBroken = false;
  s.leader = s.hands.findIndex((h) => h.some((c) => c.r === '2' && c.s === '♣'));
  s.turn = s.leader;
  s.message = 'Quem tem o 2♣ sai. Copas só abre depois de um ♥ descartado.';
}
function copasDeal(s) {
  const deck = deck52();
  s.hands = [0, 1, 2, 3].map(() => sortHand(deck.splice(0, 13), copasStrength));
  s.roundPoints = [0, 0, 0, 0];
  s.takenCounts = [0, 0, 0, 0];
  s.playedCards = [];
  s.lastTrick = null;
  s.passBuffer = [null, null, null, null];
  s.hasPassed = [false, false, false, false];
  const dir = COPAS_PASS_CYCLE[(s.handNumber - 1) % 4];
  s.passOffset = dir.offset;
  s.passDirection = dir.label;
  if (dir.offset === 0) {
    copasStartPlay(s);
    s.message = 'Rodada sem passar cartas. Quem tem o 2♣ sai.';
  } else {
    s.phase = 'pass';
    s.pendingPass = [0, 1, 2, 3];
    s.turn = 0; // primeiro pendente (ver nota da fase de passar acima)
    s.trick = [];
    s.trickNumber = 0;
    s.heartsBroken = false;
    s.message = `Passe 3 cartas para a ${dir.label}. Todos escolhem ao mesmo tempo.`;
  }
}
function copasEndHand(s) {
  const raw = s.roundPoints.slice();
  const moonSeat = raw.findIndex((v) => v === 26);
  const adjusted = moonSeat >= 0 ? raw.map((_, i) => (i === moonSeat ? -26 : 0)) : raw.slice();
  for (let i = 0; i < 4; i++) s.score[i] += adjusted[i];
  s.lastHand = { roundPoints: raw, adjusted, moonSeat: moonSeat >= 0 ? moonSeat : null, score: s.score.slice() };
  const resumo = moonSeat >= 0
    ? `🌙 O assento ${moonSeat + 1} atirou na lua (26 pontos): −26 para ele, 0 para os outros.`
    : `Rodada fechada: ${raw.join(' × ')} pontos.`;
  if (s.score.some((v) => v > 100)) {
    const best = Math.min(...s.score);
    const winners = s.score.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0);
    if (winners.length === 1)
      finish(s, winners[0], `🏆 ${resumo} Alguém passou de 100 e o assento ${winners[0] + 1} venceu com ${best} pontos (menor pontuação). Placar: ${s.score.join(' × ')}.`);
    else
      finish(s, null, `${resumo} Alguém passou de 100 e houve empate na menor pontuação (${best}). Placar: ${s.score.join(' × ')}.`);
    return;
  }
  toHandEnd(s, `${resumo} Placar: ${s.score.join(' × ')} (até alguém passar de 100). Toque em "Próxima mão".`);
}
const copas = {
  create(playerCount, options = {}) {
    const s = {
      ...base(), game: 'copas', score: [0, 0, 0, 0], handNumber: 1,
      active: [true, true, true, true], winningSeats: null, lastHand: null,
      help: 'Copas (Hearts), 4 jogadores individual: passe 3 cartas (direção gira: esquerda, direita, ' +
        'frente, sem passar). 2♣ sai primeiro, seguir o naipe é obrigatório e copas só sai depois de ' +
        'aberta (♥ descartado em outra vaza; Q♠ não abre). Cada ♥ vale 1 ponto e a Q♠ vale 13 (26 por ' +
        'rodada) — pontos são ruins! Atirar na lua (26) dá −26 para quem atirou. Partida até alguém ' +
        'passar de 100; vence a menor pontuação. Simplificação: pontos podem cair já na 1ª vaza.',
    };
    copasDeal(s);
    return s;
  },
  legal(s, p) {
    if (s.finished) return [];
    if (s.phase === 'handEnd') return [{ action: 'nextHand' }];
    if (s.phase === 'pass') {
      if (!s.pendingPass.includes(p) || !s.hands[p]) return [];
      // Todas as combinações de 3 cartas (C(13,3)=286). A interface só precisa
      // saber que a ação existe e deixar o jogador escolher as 3.
      const moves = [];
      const n = s.hands[p].length;
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
        moves.push({ action: 'pass', indexes: [a, b, c] });
      return moves;
    }
    if (s.phase !== 'play' || s.turn !== p || !s.hands[p]) return [];
    const hand = s.hands[p];
    if (s.trickNumber === 1 && s.trick.length === 0)
      return hand.map((card, index) => ({ action: 'play', index, card }))
        .filter((m) => m.card.r === '2' && m.card.s === '♣');
    if (s.trick.length) {
      const led = s.trick[0].card.s;
      const follow = hand.map((card, index) => ({ action: 'play', index, card }))
        .filter((m) => m.card.s === led);
      if (follow.length) return follow;
      return hand.map((card, index) => ({ action: 'play', index, card }));
    }
    // Saindo: copas só depois de aberta, salvo se só tiver copas na mão.
    const moves = hand.map((card, index) => ({ action: 'play', index, card }));
    if (!s.heartsBroken && hand.some((c) => c.s !== '♥'))
      return moves.filter((m) => m.card.s !== '♥');
    return moves;
  },
  apply(s, p, m) {
    if (s.finished) return 'A partida acabou.';
    if (s.phase === 'handEnd') {
      if (!m || m.action !== 'nextHand') return 'A rodada acabou. Puxe a próxima mão.';
      s.handNumber += 1;
      copasDeal(s);
      return null;
    }
    if (s.phase === 'pass') {
      if (!m || m.action !== 'pass') return 'Escolha 3 cartas para passar.';
      if (!s.pendingPass.includes(p)) return 'Você já passou suas cartas. Aguardando os outros.';
      const idxs = Array.isArray(m.indexes) ? m.indexes.map(Number) : [];
      if (idxs.length !== 3 || new Set(idxs).size !== 3 ||
        idxs.some((i) => !Number.isInteger(i) || !s.hands[p][i]))
        return 'Passe exatamente 3 cartas diferentes da sua mão.';
      const chosen = idxs.slice().sort((a, b) => b - a).map((i) => s.hands[p].splice(i, 1)[0]);
      s.passBuffer[p] = chosen;
      s.hasPassed[p] = true;
      s.pendingPass = s.pendingPass.filter((q) => q !== p);
      s.lastMove = { seat: p, action: 'pass' }; // sem revelar as cartas
      if (s.pendingPass.length) {
        s.turn = s.pendingPass[0];
        s.message = `Aguardando passar: assento(s) ${s.pendingPass.map((q) => q + 1).join(', ')}.`;
        return null;
      }
      // Todos passaram: entrega simultânea na direção da rodada.
      for (let q = 0; q < 4; q++) {
        const receiver = (q + s.passOffset) % 4;
        s.hands[receiver].push(...s.passBuffer[q]);
      }
      s.passBuffer = [null, null, null, null];
      s.hands.forEach((h) => sortHand(h, copasStrength));
      copasStartPlay(s);
      return null;
    }
    if (s.turn !== p) return 'Não é a sua vez.';
    if (!m || m.action !== 'play') return 'Jogada inválida: jogue uma carta.';
    const idx = Number(m.index);
    if (!Number.isInteger(idx) || !s.hands[p] || !s.hands[p][idx]) return 'Carta inválida.';
    const card = s.hands[p][idx];
    if (s.trickNumber === 1 && s.trick.length === 0 && !(card.r === '2' && card.s === '♣'))
      return 'A primeira carta da rodada é o 2♣.';
    if (s.trick.length) {
      const led = s.trick[0].card.s;
      if (card.s !== led && s.hands[p].some((c) => c.s === led))
        return `Você tem carta de ${led} e precisa seguir o naipe.`;
    } else if (card.s === '♥' && !s.heartsBroken && s.hands[p].some((c) => c.s !== '♥')) {
      return 'Copas ainda não abriu: só pode sair depois que um ♥ for descartado.';
    }
    s.hands[p].splice(idx, 1);
    if (card.s === '♥' && s.trick.length && s.trick[0].card.s !== '♥') s.heartsBroken = true;
    s.trick.push({ seat: p, card });
    s.playedCards.push({ seat: p, card });
    s.lastMove = { seat: p, action: 'play', card };
    if (s.trick.length < 4) {
      s.turn = (p + 1) % 4;
      s.message = '';
      return null;
    }
    const win = copasTrickWinner(s.trick);
    const pts = s.trick.reduce((a, t) => a + copasPoints(t.card), 0);
    if (s.trick.some((t) => t.card.s === '♥')) s.heartsBroken = true;
    s.roundPoints[win.seat] += pts;
    s.takenCounts[win.seat] += 4;
    s.lastTrick = { cards: s.trick.slice(), winnerSeat: win.seat, points: pts };
    s.trick = [];
    if (s.hands.every((h) => h.length === 0)) { copasEndHand(s); return null; }
    s.trickNumber += 1;
    s.leader = win.seat;
    s.turn = win.seat;
    s.message = pts
      ? `Vaza de ${pts} ponto(s) para o assento ${win.seat + 1}. Rodada: ${s.roundPoints.join(' × ')}.`
      : `Vaza limpa para o assento ${win.seat + 1}. Rodada: ${s.roundPoints.join(' × ')}.`;
    return null;
  },
  view(s, p) {
    const v = viewHidden(s, p);
    v.myPassedCards = (s.passBuffer && s.passBuffer[p]) ? clone(s.passBuffer[p]) : [];
    delete v.passBuffer; // cartas passadas pelos outros são segredo até a entrega
    return v;
  },
  bot(s, p) {
    if (s.finished) return null;
    if (s.phase === 'handEnd') return { action: 'nextHand' };
    if (s.phase === 'pass') {
      if (!s.pendingPass.includes(p)) return null;
      const hand = s.hands[p];
      const suitCount = {};
      hand.forEach((c) => { suitCount[c.s] = (suitCount[c.s] || 0) + 1; });
      const hasQueenSpades = hand.some((c) => c.r === 'Q' && c.s === '♠');
      const danger = (c) => {
        let d = copasStrength(c);
        if (c.r === 'Q' && c.s === '♠') d += 200;
        else if (c.s === '♠' && (c.r === 'A' || c.r === 'K')) d += hasQueenSpades ? 20 : 120;
        else if (c.s === '♥') d += 30;
        if (suitCount[c.s] <= 3 && c.s !== '♠') d += 25; // tentar secar um naipe
        return d;
      };
      const indexes = hand.map((c, i) => ({ i, d: danger(c) }))
        .sort((a, b) => b.d - a.d).slice(0, 3).map((x) => x.i).sort((a, b) => a - b);
      return { action: 'pass', indexes };
    }
    const moves = copas.legal(s, p);
    if (!moves.length) return null;
    const queenOut = s.playedCards.some((t) => t.card.r === 'Q' && t.card.s === '♠');
    const trickPts = s.trick.reduce((a, t) => a + copasPoints(t.card), 0);
    const current = s.trick.length ? copasTrickWinner(s.trick) : null;
    let best = null;
    for (const mv of moves) {
      const c = mv.card;
      let score = 0;
      if (!s.trick.length) {
        // Saindo: carta baixa e segura; evitar espadas se a Q♠ ainda está viva
        // e não segurar A/K♠... (quem sai de espadas pode puxar a Q♠ p/ si).
        score -= copasStrength(c) * 2 + copasPoints(c) * 20;
        if (c.s === '♠' && !queenOut) score -= 25;
        if (c.s === '♥') score -= 10;
      } else if (c.s === s.trick[0].card.s) {
        const wouldWin = copasTrickWinner([...s.trick, { seat: p, card: c }]).seat === p;
        if (wouldWin) {
          score -= 30 + trickPts * 4 + copasStrength(c);
          if (c.s === '♠' && !queenOut && copasStrength(c) > copasStrength({ r: 'Q' })) score -= 80;
        } else {
          score += 40 - copasStrength(c) * 0.5; // passar por baixo, de preferência alto
          if (c.s === '♠' && (c.r === 'A' || c.r === 'K') && !queenOut) score -= 60;
        }
      } else {
        // Seco no naipe: descartar o perigo (Q♠, A/K♠, copas altas).
        if (c.r === 'Q' && c.s === '♠') score += 200;
        else if (c.s === '♠' && (c.r === 'A' || c.r === 'K')) score += 120;
        else score += copasPoints(c) * 30 + copasStrength(c);
      }
      if (!best || score > best.score) best = { mv, score };
    }
    return { action: 'play', index: best.mv.index };
  },
};

// ------------------------------------------------------------------ ESCOPA
// 2 jogadores ou 4 em dupla (0+2 × 1+3; create(2) ou create(4)). Baralho de
// 40 (A..7, J, Q, K com valores J=8, Q=9, K=10). 3 cartas na mão, 4 na mesa.
// Jogar uma carta capturando um subconjunto da mesa que some 15 com ela
// ({action:'play', index, capture:[índices da mesa]}). Se houver QUALQUER
// captura possível com as cartas da mão, capturar é obrigatório (não pode
// descartar outra carta). Sem captura, a carta fica na mesa. Limpar a mesa
// (escopa) = 1 ponto na hora, inclusive na última jogada da mão
// (simplificação). Quando as mãos acabam, redistribui 3 p/ cada até o monte
// acabar; as cartas que sobrarem na mesa vão p/ quem capturou por último.
// Contagem da mão: mais cartas 1, mais ouros (♦) 1, 7♦ (sete belo) 1,
// primiera 1 (completa: melhor carta de cada naipe, 7=21, 6=18, A=16, 5=15,
// 4=14, 3=13, 2=12, figuras=10; precisa ter carta dos 4 naipes) e 1 por
// escopa. Partida até 11 pontos (empate em 11+ joga outra mão).
// Simplificação: sem regra especial p/ a mesa inicial.
const ESCOPA_RANKS = ['A', '2', '3', '4', '5', '6', '7', 'J', 'Q', 'K'];
const escopaValue = (c) => ESCOPA_RANKS.indexOf(c.r) + 1;
const PRIMIERA_VALUES = { '7': 21, '6': 18, A: 16, '5': 15, '4': 14, '3': 13, '2': 12, K: 10, Q: 10, J: 10 };
function escopaDeck() {
  const d = [];
  for (const s of SUITS) for (const r of ESCOPA_RANKS) d.push({ r, s });
  return shuffle(d);
}
// Todos os subconjuntos (não vazios) da mesa que, somados à carta, dão 15.
// Valores positivos => poda por soma; devolve listas de índices da mesa.
function escopaCaptures(table, card) {
  const target = 15 - escopaValue(card);
  const out = [];
  const walk = (start, sum, picked) => {
    if (sum === target) { if (picked.length) out.push(picked.slice()); return; }
    if (sum > target) return;
    for (let i = start; i < table.length; i++) {
      picked.push(i);
      walk(i + 1, sum + escopaValue(table[i]), picked);
      picked.pop();
    }
  };
  if (target > 0) walk(0, 0, []);
  return out;
}
function escopaPrimiera(captured) {
  let total = 0;
  const bestBySuit = {};
  for (const suit of SUITS) {
    const ofSuit = captured.filter((c) => c.s === suit);
    if (!ofSuit.length) return { qualifies: false, score: 0, bestBySuit };
    const best = Math.max(...ofSuit.map((c) => PRIMIERA_VALUES[c.r]));
    bestBySuit[suit] = best;
    total += best;
  }
  return { qualifies: true, score: total, bestBySuit };
}
// Contagem completa da mão a partir das capturas dos dois lados.
function escopaScoreHand(captured, escopas) {
  const sides = [0, 1].map((side) => {
    const cards = captured[side];
    const ouros = cards.filter((c) => c.s === '♦').length;
    const seteBelo = cards.some((c) => c.r === '7' && c.s === '♦');
    const prim = escopaPrimiera(cards);
    return {
      cards: cards.length, ouros, seteBelo, primieraScore: prim.score,
      primieraQualifies: prim.qualifies, escopas: escopas[side],
      points: { cards: 0, ouros: 0, seteBelo: seteBelo ? 1 : 0, primiera: 0, escopas: escopas[side] },
    };
  });
  if (sides[0].cards !== sides[1].cards)
    sides[sides[0].cards > sides[1].cards ? 0 : 1].points.cards = 1;
  if (sides[0].ouros !== sides[1].ouros)
    sides[sides[0].ouros > sides[1].ouros ? 0 : 1].points.ouros = 1;
  const primWinner = sides[0].primieraQualifies && sides[1].primieraQualifies
    ? (sides[0].primieraScore === sides[1].primieraScore ? null
      : sides[0].primieraScore > sides[1].primieraScore ? 0 : 1)
    : sides[0].primieraQualifies ? 0 : sides[1].primieraQualifies ? 1 : null;
  if (primWinner !== null) sides[primWinner].points.primiera = 1;
  sides.forEach((sd) => {
    sd.total = Object.values(sd.points).reduce((a, v) => a + v, 0);
  });
  return sides;
}
const escopaSide = (s, seat) => (s.teamMode ? seat % 2 : seat);
function escopaDeal(s) {
  const deck = escopaDeck();
  s.table = deck.splice(0, 4);
  s.hands = Array.from({ length: s.playerCount }, () =>
    sortHand(deck.splice(0, 3), escopaValue));
  s.deck = deck;
  s.captured = [[], []]; // por lado (dupla ou jogador)
  s.capturedCounts = [0, 0];
  s.handEscopas = [0, 0];
  s.lastCapturer = null;
  s.phase = 'play';
  s.leader = (s.dealer + 1) % s.playerCount;
  s.turn = s.leader;
  s.message = `Mesa com 4 cartas. Capture somando 15 com a sua carta` +
    `${s.teamMode ? ' (duplas 0+2 × 1+3)' : ''}; limpar a mesa é escopa (+1). Partida até 11.`;
}
function escopaEndHand(s) {
  // Cartas restantes da mesa p/ quem capturou por último.
  let leftoverTo = null;
  if (s.table.length && s.lastCapturer !== null) {
    leftoverTo = escopaSide(s, s.lastCapturer);
    s.captured[leftoverTo].push(...s.table);
    s.capturedCounts[leftoverTo] += s.table.length;
    s.table = [];
  }
  const breakdown = escopaScoreHand(s.captured, s.handEscopas);
  const points = breakdown.map((b) => b.total);
  s.score[0] += points[0];
  s.score[1] += points[1];
  s.lastHand = { breakdown, points, leftoverTo, score: s.score.slice() };
  s.dealer = (s.dealer + 1) % s.playerCount;
  const resumo = `Mão contada: +${points[0]} × +${points[1]} ` +
    `(cartas ${breakdown[0].cards}×${breakdown[1].cards}, ouros ${breakdown[0].ouros}×${breakdown[1].ouros}, ` +
    `primiera ${breakdown[0].primieraScore}×${breakdown[1].primieraScore}, escopas ${breakdown[0].escopas}×${breakdown[1].escopas}).`;
  const leaderSide = s.score[0] === s.score[1] ? null : (s.score[0] > s.score[1] ? 0 : 1);
  if (leaderSide !== null && s.score[leaderSide] >= s.targetScore) {
    s.winningSeats = s.teamMode ? [leaderSide, leaderSide + 2] : [leaderSide];
    finish(s, s.winningSeats[0],
      `🏆 ${resumo} Placar final ${s.score[0]} × ${s.score[1]}: vitória na escopa!`);
    return;
  }
  toHandEnd(s, `${resumo} Placar: ${s.score[0]} × ${s.score[1]} (até 11). Toque em "Próxima mão".`);
}
const escopa = {
  create(playerCount, options = {}) {
    const n = playerCount === 4 ? 4 : 2;
    const s = {
      ...base(), game: 'escopa', playerCount: n, teamMode: n === 4,
      score: [0, 0], targetScore: 11,
      dealer: ((options.dealer || 0) % n + n) % n, handNumber: 1,
      active: Array(n).fill(true), winningSeats: null, lastHand: null,
      help: 'Escopa: 3 cartas na mão, 4 na mesa. Capture cartas da mesa que somem 15 com a sua ' +
        '(A=1 … 7=7, J=8, Q=9, K=10). Se houver captura possível, ela é obrigatória. ' +
        'Limpar a mesa é escopa (+1 na hora, inclusive na última jogada). Redistribui 3 até o monte ' +
        'acabar e o resto da mesa vai p/ quem capturou por último. Contagem: mais cartas 1, mais ouros 1, ' +
        '7♦ (sete belo) 1, primiera 1 (melhor carta de cada naipe: 7=21, 6=18, A=16, 5=15, 4=14, 3=13, ' +
        '2=12, figuras=10; precisa dos 4 naipes) e 1 por escopa. Partida até 11 pontos.',
    };
    escopaDeal(s);
    return s;
  },
  legal(s, p) {
    if (s.finished) return [];
    if (s.phase === 'handEnd') return [{ action: 'nextHand' }];
    if (s.phase !== 'play' || s.turn !== p || !s.hands[p]) return [];
    const capturesByCard = s.hands[p].map((card) => escopaCaptures(s.table, card));
    const anyCapture = capturesByCard.some((list) => list.length);
    const moves = [];
    s.hands[p].forEach((card, index) => {
      if (capturesByCard[index].length) {
        for (const capture of capturesByCard[index])
          moves.push({
            action: 'play', index, card, capture,
            captureCards: capture.map((i) => s.table[i]),
            escopa: capture.length === s.table.length,
          });
      } else if (!anyCapture) {
        moves.push({ action: 'play', index, card, capture: [], captureCards: [], escopa: false });
      }
    });
    return moves;
  },
  apply(s, p, m) {
    if (s.finished) return 'A partida acabou.';
    if (s.phase === 'handEnd') {
      if (!m || m.action !== 'nextHand') return 'A mão acabou. Puxe a próxima mão.';
      s.handNumber += 1;
      escopaDeal(s);
      return null;
    }
    if (s.turn !== p) return 'Não é a sua vez.';
    if (!m || m.action !== 'play') return 'Jogada inválida: jogue uma carta.';
    const idx = Number(m.index);
    if (!Number.isInteger(idx) || !s.hands[p] || !s.hands[p][idx]) return 'Carta inválida.';
    const card = s.hands[p][idx];
    const capture = m.capture === undefined ? [] :
      (Array.isArray(m.capture) ? m.capture.map(Number) : null);
    if (!capture || new Set(capture).size !== capture.length ||
      capture.some((i) => !Number.isInteger(i) || !s.table[i]))
      return 'Captura inválida: escolha cartas diferentes da mesa.';
    if (capture.length) {
      const sum = escopaValue(card) + capture.reduce((a, i) => a + escopaValue(s.table[i]), 0);
      if (sum !== 15)
        return `Captura inválida: ${cardName(card)} com as cartas escolhidas soma ${sum}, precisa somar 15.`;
    } else if (s.hands[p].some((c) => escopaCaptures(s.table, c).length)) {
      return 'Captura é obrigatória: há uma carta da sua mão que captura somando 15.';
    }
    s.hands[p].splice(idx, 1);
    const side = escopaSide(s, p);
    let capturedCards = [];
    let madeEscopa = false;
    if (capture.length) {
      capturedCards = capture.slice().sort((a, b) => b - a)
        .map((i) => s.table.splice(i, 1)[0]).reverse();
      s.captured[side].push(card, ...capturedCards);
      s.capturedCounts[side] += 1 + capturedCards.length;
      s.lastCapturer = p;
      if (s.table.length === 0) {
        madeEscopa = true;
        s.handEscopas[side] += 1;
      }
    } else {
      s.table.push(card);
    }
    s.lastMove = { seat: p, action: 'play', card, capture: capturedCards, escopa: madeEscopa };
    const next = (p + 1) % s.playerCount;
    if (s.hands.every((h) => h.length === 0)) {
      if (s.deck.length) {
        for (let q = 0; q < s.playerCount; q++)
          s.hands[q] = sortHand(s.deck.splice(0, 3), escopaValue);
        s.turn = next;
        s.message = madeEscopa
          ? '🎉 ESCOPA! +1 ponto. Novas cartas distribuídas (3 para cada).'
          : 'Novas cartas distribuídas (3 para cada).';
        return null;
      }
      escopaEndHand(s);
      return null;
    }
    s.turn = next;
    s.message = madeEscopa
      ? `🎉 ESCOPA! O assento ${p + 1} limpou a mesa (+1 ponto).`
      : capture.length
        ? `Assento ${p + 1} capturou ${capturedCards.length} carta(s) da mesa.`
        : '';
    return null;
  },
  view(s, p) {
    const v = viewHidden(s, p);
    v.deckCount = s.deck.length;
    delete v.deck; // ordem do monte é segredo
    if (s.phase === 'handEnd' || s.finished) v.revealedCaptured = clone(s.captured);
    delete v.captured; // durante a mão, só as contagens públicas (capturedCounts)
    return v;
  },
  bot(s, p) {
    const moves = escopa.legal(s, p);
    if (!moves.length) return null;
    if (s.phase === 'handEnd') return { action: 'nextHand' };
    let best = null;
    for (const mv of moves) {
      let score = 0;
      if (mv.capture.length) {
        const taken = [mv.card, ...mv.captureCards];
        score += 50 + mv.capture.length * 6; // capturar rende cartas
        if (mv.escopa) score += 80;
        score += taken.filter((c) => c.s === '♦').length * 8;
        if (taken.some((c) => c.r === '7' && c.s === '♦')) score += 45; // sete belo
        score += taken.reduce((a, c) => a + PRIMIERA_VALUES[c.r], 0) * 0.4;
        // Mesa que sobra somando 5..14 pode virar escopa do próximo jogador.
        const left = s.table.filter((_, i) => !mv.capture.includes(i));
        const leftSum = left.reduce((a, c) => a + escopaValue(c), 0);
        if (left.length && leftSum >= 5 && leftSum <= 14) score -= 18;
      } else {
        // Descartar: guardar 7♦/ouros/7s; preferir figura (primiera baixa) e
        // não deixar a mesa somando 5..14 (escopa fácil p/ o próximo).
        const c = mv.card;
        score -= PRIMIERA_VALUES[c.r] * 0.6 + (c.s === '♦' ? 15 : 0) +
          (c.r === '7' && c.s === '♦' ? 60 : 0);
        const tableSum = s.table.reduce((a, t) => a + escopaValue(t), 0) + escopaValue(c);
        if (tableSum >= 5 && tableSum <= 14) score -= 18;
      }
      if (!best || score > best.score) best = { mv, score };
    }
    return { action: 'play', index: best.mv.index, capture: best.mv.capture.slice() };
  },
};

module.exports = {
  sueca, copas, escopa,
  _test: {
    suecaStrength, suecaPoints, suecaHandGames, suecaTrickWinner,
    copasPoints, copasTrickWinner, COPAS_PASS_CYCLE,
    escopaValue, escopaCaptures, escopaPrimiera, escopaScoreHand,
  },
};
