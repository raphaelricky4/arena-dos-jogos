// Arena dos Jogos — Truco Mineiro e Truco Gaúcho (gaudério).
// Motores validados no servidor, mesmo contrato de lib/cards-pool.js:
// { create(playerCount, options), legal(s,p), apply(s,p,m), view(s,p), bot(s,p) }.
// Tudo gratuito, valendo pontos da Arena. Sem dinheiro, carteira ou apostas.
// Os pontos da partida quem cuida é o servidor; o motor só define
// winner / winningSeats / draw ao terminar.
//
// Regras comuns aos dois: dupla 2x2 (assentos 0+2 contra 1+3), 3 cartas por
// jogador, baralho de 40 cartas (4,5,6,7,Q,J,K,A,2,3), melhor de 3 vazas com
// canga (empate de vaza), truco 3 → seis 6 → nove 9 → doze 12 com
// aceitar / correr / aumentar, placar até 12. Ao fim de cada mão a fase fica
// 'handEnd' e o anfitrião (primeiro assento ativo) puxa a próxima com
// { action: 'nextHand' }.
// Simplificação documentada (igual ao truco paulista): mão de onze — com uma
// dupla em 11 (ou as duas), a mão vale 3 e não pode pedir truco.
//
// Truco Mineiro: SEM vira; manilhas FIXAS, da maior para a menor:
//   4♣ (zap) > 7♥ (copas) > A♠ (espadilha) > 7♦ (pica-fumo)
//   > 3 > 2 > A > K > J > Q > 7 > 6 > 5 > 4 (cartas comuns empatam por valor).
//
// Truco Gaúcho (gaudério): manilhas FIXAS, da maior para a menor:
//   A♠ > A♣ > 7♠ > 7♦ > 3 > 2 > A♥/A♦ > K > J > Q > 7♥/7♣ > 6 > 5 > 4.
// SIMPLIFICAÇÃO DESTA VERSÃO: flor e envido estão FORA — não há canto de
// flor nem de envido; vale só a disputa das vazas e o truco. Isso também
// está dito no campo `help` do estado e na mensagem inicial da partida.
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
  s.message = message || (winner === null ? 'Empate!' : 'Fim de partida!');
}

const SUITS = ['♠', '♥', '♦', '♣'];
// Ordem das cartas comuns (sem manilha), da mais fraca para a mais forte.
// Vale para os dois jogos: nos dois, depois das manilhas fixas, a sequência é
// 3 > 2 > A > K > J > Q > 7 > 6 > 5 > 4, com empate entre cartas de mesmo
// valor (ex.: no gaúcho A♥ empata com A♦ e 7♥ empata com 7♣).
const RANKS = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];
const cardKey = (c) => `${c.r}${c.s}`;

function deck40() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push({ r, s });
  return shuffle(d);
}

// Manilhas fixas: carta -> força (acima de qualquer carta comum, que vale
// no máximo o índice de '3' em RANKS).
const MINEIRO_MANILHAS = { '4♣': 103, '7♥': 102, 'A♠': 101, '7♦': 100 };
const GAUCHO_MANILHAS = { 'A♠': 103, 'A♣': 102, '7♠': 101, '7♦': 100 };

function strengthWith(manilhas) {
  return (card) => {
    const m = manilhas[cardKey(card)];
    return m !== undefined ? m : RANKS.indexOf(card.r);
  };
}
const mineiroStrength = strengthWith(MINEIRO_MANILHAS);
const gauchoStrength = strengthWith(GAUCHO_MANILHAS);

const MINEIRO_HELP =
  'Truco Mineiro em dupla (você + parceiro contra a outra dupla). ' +
  'Cada um recebe 3 cartas do baralho de 40 e a mão é melhor de 3 vazas: ' +
  'quem faz 2 vazas leva a mão. Não tem vira: as manilhas são fixas — ' +
  '4♣ (zap) é a maior, depois 7♥, A♠ (espadilha) e 7♦ (pica-fumo). ' +
  'Depois vêm 3, 2, A, K, J, Q, 7, 6, 5 e 4 (cartas de mesmo valor empatam). ' +
  'Vaza empatada canga: se a 1ª cangar, quem fizer a 2ª leva a mão; ' +
  'se cangar tudo, leva quem começou a mão. ' +
  'A mão vale 1; peça truco para valer 3, e a outra dupla pode aceitar, ' +
  'correr (vocês levam o valor anterior) ou aumentar para 6, depois 9 e 12. ' +
  'Quem chegar a 12 pontos vence. Com uma dupla em 11 (mão de onze), ' +
  'a mão já vale 3 e não pode pedir truco.';

const GAUCHO_HELP =
  'Truco Gaúcho (gaudério) em dupla (você + parceiro contra a outra dupla). ' +
  'Cada um recebe 3 cartas do baralho de 40 e a mão é melhor de 3 vazas: ' +
  'quem faz 2 vazas leva a mão. As manilhas são fixas — ' +
  'A♠ é a maior, depois A♣, 7♠ e 7♦. ' +
  'Depois vêm 3, 2, A♥/A♦, K, J, Q, 7♥/7♣, 6, 5 e 4 ' +
  '(cartas de mesmo valor empatam). ' +
  'Vaza empatada canga: se a 1ª cangar, quem fizer a 2ª leva a mão; ' +
  'se cangar tudo, leva quem começou a mão. ' +
  'A mão vale 1; peça truco para valer 3, e a outra dupla pode aceitar, ' +
  'correr (vocês levam o valor anterior) ou aumentar para 6, depois 9 e 12. ' +
  'Quem chegar a 12 pontos vence. Com uma dupla em 11 (mão de onze), ' +
  'a mão já vale 3 e não pode pedir truco. ' +
  'Nesta versão não tem flor nem envido: vale só a disputa das vazas e o truco.';

// Quem leva a mão a partir dos resultados das vazas (0, 1 ou null = canga).
function handWinner(s) {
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

function makeTruco(cfg) {
  const strength = cfg.strength;

  function deal(s) {
    const deck = deck40();
    s.hands = [0, 1, 2, 3].map(() => deck.splice(0, 3));
    s.trick = [];
    s.trickResults = [];
    s.lastTrick = null;
    s.leader = (s.dealer + 1) % 4;
    s.turn = s.leader;
    s.phase = 'play';
    s.pendingRaise = null;
    s.lastRaiserTeam = null;
    s.maoDeOnze = s.score[0] === 11 || s.score[1] === 11;
    s.stake = s.maoDeOnze ? 3 : 1;
    s.message = s.maoDeOnze
      ? `Mão de onze! Esta mão vale 3 e não pode pedir truco. Manilhas fixas: ${cfg.manilhaLabel}.`
      : `${cfg.name}: manilhas fixas ${cfg.manilhaLabel}. Boa mão!`;
    if (s.handNumber === 1 && cfg.firstHandNote) s.message += ` ${cfg.firstHandNote}`;
  }

  function endHand(s, team, reason) {
    s.score[team] = Math.min(12, s.score[team] + s.stake);
    s.lastHand = { winnerTeam: team, points: s.stake, reason, score: s.score.slice() };
    if (s.score[team] >= 12) {
      s.winningSeats = team === 0 ? [0, 2] : [1, 3];
      finish(s, s.winningSeats[0], `🏆 A dupla vencedora fez ${s.score[team]} pontos e levou o ${cfg.name.toLowerCase()}!`);
      return;
    }
    s.phase = 'handEnd';
    s.dealer = (s.dealer + 1) % 4;
    // Anfitrião (primeiro assento ativo) puxa a próxima mão.
    s.turn = (s.active || []).findIndex((a) => a !== false);
    if (s.turn < 0) s.turn = s.dealer;
    s.message = `${reason} Placar: ${s.score[0]} × ${s.score[1]}. Toque em "Próxima mão".`;
  }

  const engine = {
    create(playerCount, options = {}) {
      const s = {
        ...base(),
        game: cfg.id,
        help: cfg.help,
        score: [0, 0],
        dealer: ((options.dealer || 0) % 4 + 4) % 4,
        handNumber: 1,
        active: [true, true, true, true],
        hands: [[], [], [], []],
        trick: [],
        trickResults: [],
        lastTrick: null,
        leader: 0,
        phase: 'play',
        stake: 1,
        pendingRaise: null,
        lastRaiserTeam: null,
        maoDeOnze: false,
        lastHand: null,
        winningSeats: null,
      };
      deal(s);
      return s;
    },

    legal(s, p) {
      if (s.finished) return [];
      if (s.active && s.active[p] === false) return [];
      if (s.phase === 'handEnd') return s.turn === p ? [{ action: 'nextHand' }] : [];
      if (s.turn !== p) return [];
      if (s.pendingRaise) {
        const moves = [{ action: 'accept' }, { action: 'fold' }];
        if (s.pendingRaise.proposed < 12) moves.push({ action: 'reraise' });
        return moves;
      }
      const moves = s.hands[p].map((card, index) => ({ action: 'play', index, card }));
      if (!s.maoDeOnze && s.stake < 12 && s.lastRaiserTeam !== p % 2) moves.push({ action: 'raise' });
      return moves;
    },

    apply(s, p, m) {
      const err = applyInner(s, p, m || {});
      if (!err) s.moveCount = (s.moveCount || 0) + 1;
      return err;
    },

    view(s, p) {
      const v = clone(s);
      v.myHand = s.hands[p] ? clone(s.hands[p]) : [];
      v.handCounts = s.hands.map((h) => h.length);
      delete v.hands;
      delete v.playerIds;
      return v;
    },

    // Bot simples: só olha a própria mão e a mesa pública (vaza atual).
    bot(s, p) {
      const moves = engine.legal(s, p);
      if (!moves.length) return null;
      if (s.phase === 'handEnd') return { action: 'nextHand' };
      const hand = s.hands[p] || [];
      const handPower = hand.reduce((a, c) => a + strength(c), 0);
      const hasManilha = hand.some((c) => strength(c) >= 100);
      if (s.pendingRaise) {
        const proposed = s.pendingRaise.proposed;
        if (handPower >= 105 && proposed < 12 && Math.random() < 0.5) return { action: 'reraise' };
        // Aceita truco com mão razoável; para seis/nove/doze exige mais força.
        const need = proposed === 3 ? 0 : proposed === 6 ? 16 : proposed === 9 ? 100 : 105;
        if (handPower >= need || hasManilha) return { action: 'accept' };
        return { action: 'fold' };
      }
      const raise = moves.find((mv) => mv.action === 'raise');
      if (raise && handPower >= 108 && Math.random() < 0.65) return raise;
      const plays = moves.filter((mv) => mv.action === 'play')
        .sort((a, b) => strength(a.card) - strength(b.card));
      // Se o parceiro já está ganhando a vaza, joga a menor; se dá p/ ganhar barato, ganha.
      const trickBest = s.trick.length ? Math.max(...s.trick.map((t) => strength(t.card))) : -1;
      const partnerWinning = s.trick.some((t) => t.seat % 2 === p % 2 && strength(t.card) === trickBest);
      if (partnerWinning) return plays[0];
      return plays.find((mv) => strength(mv.card) > trickBest) || plays[0];
    },
  };

  function applyInner(s, p, m) {
    if (s.finished) return 'A partida acabou.';
    if (s.active && s.active[p] === false) return 'Você saiu desta partida.';
    if (s.phase === 'handEnd') {
      if (m.action !== 'nextHand') return 'A mão acabou. Puxe a próxima mão.';
      if (s.turn !== p) return 'Aguardando o anfitrião puxar a próxima mão.';
      s.lastMove = { seat: p, action: 'nextHand' };
      s.handNumber += 1;
      deal(s);
      return null;
    }
    if (s.pendingRaise) {
      if (s.turn !== p) return 'Aguardando a resposta da outra dupla.';
      const pr = s.pendingRaise;
      if (m.action === 'accept') {
        s.stake = pr.proposed;
        s.lastRaiserTeam = pr.byTeam;
        s.pendingRaise = null;
        // A vez volta para quem ia jogar a carta quando o truco foi pedido
        // (resumeSeat), não para quem aumentou por último: numa cadeia
        // truco → seis → aceitar, voltar para o último a aumentar faria um
        // assento jogar duas vezes na mesma vaza e outro ficar sem carta.
        s.turn = pr.resumeSeat !== undefined ? pr.resumeSeat : pr.bySeat;
        s.lastMove = { seat: p, action: 'accept' };
        s.message = `Aceito! A mão agora vale ${s.stake}.`;
        return null;
      }
      if (m.action === 'fold') {
        const team = pr.byTeam;
        const points = s.stake; // correr entrega o valor anterior ao pedido
        s.pendingRaise = null;
        s.lastMove = { seat: p, action: 'fold' };
        endHand(s, team, `A outra dupla correu. +${points} para a dupla que pediu.`);
        return null;
      }
      if (m.action === 'reraise') {
        if (pr.proposed >= 12) return 'Já está no doze!';
        const next = pr.proposed === 3 ? 6 : pr.proposed === 6 ? 9 : 12;
        s.stake = pr.proposed;
        s.lastRaiserTeam = pr.byTeam;
        s.pendingRaise = {
          byTeam: p % 2, bySeat: p, proposed: next,
          resumeSeat: pr.resumeSeat !== undefined ? pr.resumeSeat : pr.bySeat,
        };
        s.turn = (p + 1) % 4;
        s.lastMove = { seat: p, action: 'reraise' };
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
      s.lastMove = { seat: p, action: 'raise' };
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
    // Fecha a vaza: maior força leva; empate entre duplas canga.
    const strengths = s.trick.map((t) => strength(t.card));
    const best = Math.max(...strengths);
    const winners = s.trick.filter((t, i) => strengths[i] === best);
    const teams = [...new Set(winners.map((t) => t.seat % 2))];
    const trickWinner = teams.length === 1 ? teams[0] : null;
    s.trickResults.push(trickWinner);
    s.lastTrick = { cards: s.trick.slice(), winnerTeam: trickWinner };
    const winnerTeam = handWinner(s);
    if (winnerTeam !== null) {
      endHand(s, winnerTeam, trickWinner === null ? 'Mão decidida na canga!' : 'Mão fechada!');
      return null;
    }
    s.leader = trickWinner === null ? s.leader : winners[0].seat;
    s.turn = s.leader;
    s.trick = [];
    s.message = trickWinner === null ? 'Cangou! Próxima vaza decide.' : 'Vaza fechada. Quem fez começa a próxima.';
    return null;
  }

  return engine;
}

const trucoMineiro = makeTruco({
  id: 'trucoMineiro',
  name: 'Truco Mineiro',
  strength: mineiroStrength,
  manilhaLabel: '4♣ (zap) > 7♥ > A♠ (espadilha) > 7♦ (pica-fumo)',
  help: MINEIRO_HELP,
  firstHandNote: null,
});

const trucoGaucho = makeTruco({
  id: 'trucoGaucho',
  name: 'Truco Gaúcho',
  strength: gauchoStrength,
  manilhaLabel: 'A♠ > A♣ > 7♠ > 7♦',
  help: GAUCHO_HELP,
  // Flor e envido fora nesta versão — dito já na mensagem inicial.
  firstHandNote: 'Nesta versão não tem flor nem envido: vale só as vazas e o truco.',
});

module.exports = {
  trucoMineiro,
  trucoGaucho,
  _test: {
    mineiroStrength,
    gauchoStrength,
    MINEIRO_MANILHAS,
    GAUCHO_MANILHAS,
    RANKS,
    SUITS,
    deck40,
    handWinner,
    cardKey,
  },
};
