// Arena dos Jogos — motores dos jogos (validação no servidor).
// Fase 1 CARTAS + SINUCA fica em lib/cards-pool.js (arquitetura modular).
// Nenhum jogo envolve dinheiro: partidas valem apenas pontos.
'use strict';

const GAMES = ['velha', 'damas', 'domino', 'xadrez', 'ludo', 'bingo', 'truco', 'blackjack', 'pife', 'klondike', 'sinuca8',
  'trucoMineiro', 'trucoGaucho', 'holdem', 'omaha', 'draw5', 'buracoAberto', 'buracoFechado',
  'buracoSTBL', 'cacheta', 'canastra', 'sueca', 'copas', 'escopa', 'spider', 'freecell'];
const { truco, blackjack, pife, klondike, sinuca8, _test: cardsPoolTest } = require('./cards-pool');
const { trucoMineiro, trucoGaucho } = require('./cards-truco');
const { holdem, omaha, draw5 } = require('./cards-poker');
const { buracoAberto, buracoFechado, buracoSTBL, cacheta, canastra } = require('./cards-meld');
const { sueca, copas, escopa } = require('./cards-trick');
const { spider, freecell } = require('./cards-solitaire');
const LEAGUES = { Bronze: 30, Prata: 50, Ouro: 100, Diamante: 200, VIP: 500 };

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const rnd = (n) => Math.floor(Math.random() * n);
const clone = (o) => JSON.parse(JSON.stringify(o));

function base() {
  return { turn: 0, finished: false, winner: null, draw: false, moveCount: 0, message: '', lastMove: null };
}
function finish(s, winner) {
  s.finished = true;
  if (winner === null) { s.draw = true; s.message = 'Empate!'; }
  else { s.winner = winner; s.message = 'Fim de partida!'; }
}

// ---------------------------------------------------------------- JOGO DA VELHA
const velha = {
  create() { return { ...base(), board: Array(9).fill(0) }; },
  legal(s, p) {
    if (s.finished || s.turn !== p) return [];
    return s.board.map((v, i) => (v === 0 ? { cell: i } : null)).filter(Boolean);
  },
  apply(s, p, m) {
    if (s.turn !== p) return 'Não é a sua vez.';
    if (!Number.isInteger(m.cell) || m.cell < 0 || m.cell > 8 || s.board[m.cell] !== 0) return 'Casa inválida.';
    s.board[m.cell] = p + 1;
    s.lastMove = { cell: m.cell };
    const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    if (lines.some((l) => l.every((i) => s.board[i] === p + 1))) { s.winLine = lines.find((l) => l.every((i) => s.board[i] === p + 1)); finish(s, p); }
    else if (s.board.every((v) => v !== 0)) finish(s, null);
    else s.turn = 1 - p;
    return null;
  },
  bot(s, p) {
    const moves = velha.legal(s, p);
    if (!moves.length) return null;
    const wins = (pl) => moves.find((m) => { const c = clone(s); c.turn = pl; velha.apply(c, pl, m); return c.winner === pl; });
    return wins(p) || (() => { const c = clone(s); c.turn = 1 - p; const opp = velha.legal(c, 1 - p).find((m) => { const d = clone(c); velha.apply(d, 1 - p, m); return d.winner === 1 - p; }); return opp || null; })()
      || moves.find((m) => m.cell === 4) || moves[rnd(moves.length)];
  },
};

// ---------------------------------------------------------------- DAMAS
// Tabuleiro 8x8. Peças: 1/2 = pedra do jogador 0/1; 3/4 = dama (voadora).
// Pedra anda para frente e captura em qualquer diagonal. Captura obrigatória
// e em cadeia. (Sem a "lei da maioria" — regra simplificada, documentada.)
const damas = {
  create() {
    const board = Array(64).fill(0);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 !== 1) continue;
      if (r < 3) board[r * 8 + c] = 2;
      if (r > 4) board[r * 8 + c] = 1;
    }
    return { ...base(), board, chain: null };
  },
  owner(v) { return v === 1 || v === 3 ? 0 : v === 2 || v === 4 ? 1 : -1; },
  isKing(v) { return v === 3 || v === 4; },
  movesFrom(s, idx) {
    const v = s.board[idx]; if (!v) return { captures: [], quiet: [] };
    const p = damas.owner(v), r = Math.floor(idx / 8), c = idx % 8;
    const captures = [], quiet = [];
    const dirs = [[-1,-1],[-1,1],[1,-1],[1,1]];
    for (const [dr, dc] of dirs) {
      if (damas.isKing(v)) {
        let rr = r + dr, cc = c + dc, enemy = -1;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const j = rr * 8 + cc, w = s.board[j];
          if (w === 0) {
            if (enemy === -1) quiet.push({ from: idx, to: j });
            else captures.push({ from: idx, to: j, capture: enemy });
          } else if (damas.owner(w) === p) break;
          else { if (enemy !== -1) break; enemy = j; }
          rr += dr; cc += dc;
        }
      } else {
        const fwd = p === 0 ? -1 : 1;
        const r1 = r + dr, c1 = c + dc;
        if (dr === fwd && r1 >= 0 && r1 < 8 && c1 >= 0 && c1 < 8 && s.board[r1 * 8 + c1] === 0)
          quiet.push({ from: idx, to: r1 * 8 + c1 });
        const r2 = r + 2 * dr, c2 = c + 2 * dc;
        if (r1 >= 0 && r1 < 8 && c1 >= 0 && c1 < 8 && r2 >= 0 && r2 < 8 && c2 >= 0 && c2 < 8) {
          const mid = s.board[r1 * 8 + c1];
          if (mid && damas.owner(mid) !== p && s.board[r2 * 8 + c2] === 0)
            captures.push({ from: idx, to: r2 * 8 + c2, capture: r1 * 8 + c1 });
        }
      }
    }
    return { captures, quiet };
  },
  legal(s, p) {
    if (s.finished || s.turn !== p) return [];
    if (s.chain !== null) return damas.movesFrom(s, s.chain).captures;
    let captures = [], quiet = [];
    for (let i = 0; i < 64; i++) {
      if (damas.owner(s.board[i]) !== p) continue;
      const m = damas.movesFrom(s, i);
      captures = captures.concat(m.captures); quiet = quiet.concat(m.quiet);
    }
    return captures.length ? captures : quiet;
  },
  apply(s, p, m) {
    if (s.turn !== p) return 'Não é a sua vez.';
    const legal = damas.legal(s, p);
    const mv = legal.find((x) => x.from === m.from && x.to === m.to);
    if (!mv) return legal.some((x) => x.capture !== undefined) ? 'Captura é obrigatória.' : 'Movimento inválido.';
    let v = s.board[mv.from];
    s.board[mv.from] = 0;
    if (mv.capture !== undefined) s.board[mv.capture] = 0;
    const row = Math.floor(mv.to / 8);
    if (!damas.isKing(v) && ((p === 0 && row === 0) || (p === 1 && row === 7))) v = p === 0 ? 3 : 4;
    s.board[mv.to] = v;
    s.lastMove = mv;
    if (mv.capture !== undefined && damas.movesFrom(s, mv.to).captures.length) {
      s.chain = mv.to; s.message = 'Capture de novo!';
      return null;
    }
    s.chain = null;
    const opp = 1 - p;
    const oppPieces = s.board.some((x) => damas.owner(x) === opp);
    if (!oppPieces) { finish(s, p); return null; }
    s.turn = opp;
    if (!damas.legal(s, opp).length) finish(s, p);
    return null;
  },
  bot(s, p) {
    const moves = damas.legal(s, p);
    if (!moves.length) return null;
    const caps = moves.filter((m) => m.capture !== undefined);
    return (caps.length ? caps : moves)[rnd(caps.length ? caps.length : moves.length)];
  },
};

// ---------------------------------------------------------------- DOMINÓ
// 2 a 4 jogadores, 7 pedras para cada um (monte: 14 com 2 jogadores,
// 7 com 3 e 0 com 4 — as 28 pedras do jogo duplo-seis). Modo dupla
// (2x2, só com 4): parceiros um de frente para o outro (assentos 0+2
// contra 1+3, turnos alternando entre as duplas); a dupla vence quando
// um parceiro bate, ou na tranca somando os pontos das pedras dos dois.
const domino = {
  create(playerCount = 2, options = {}) {
    const n = Math.min(4, Math.max(2, playerCount || 2));
    const tiles = [];
    for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) tiles.push([a, b]);
    shuffle(tiles);
    return { ...base(), playerCount: n, teamMode: !!options.teamMode && n === 4,
      hands: Array.from({ length: n }, (_, i) => tiles.slice(i * 7, i * 7 + 7)),
      pile: tiles.slice(n * 7), chain: [], left: null, right: null, passes: 0,
      active: Array(n).fill(true), winnerTeam: null, winningSeats: null, teamSums: null };
  },
  nextActive(s, from) {
    const n = s.hands.length;
    for (let i = 1; i <= n; i++) {
      const q = (from + i) % n;
      if (!s.active || s.active[q] !== false) return q;
    }
    return from;
  },
  activeCount(s) { return s.hands.filter((_, i) => !s.active || s.active[i] !== false).length; },
  sums(s) { return s.hands.map((h) => h.reduce((a, t) => a + t[0] + t[1], 0)); },
  // Encerra a rodada: individual (quem bateu / menor soma na tranca) ou
  // dupla (parceiro que bateu / menor soma dos dois parceiros na tranca).
  finishRound(s, batter) {
    s.sums = domino.sums(s);
    if (s.teamMode) {
      s.teamSums = [s.sums[0] + s.sums[2], s.sums[1] + s.sums[3]];
      const team = batter !== null && batter !== undefined ? batter % 2
        : s.teamSums[0] === s.teamSums[1] ? null : s.teamSums[0] < s.teamSums[1] ? 0 : 1;
      if (team === null) { finish(s, null); s.message = 'Mesa trancada e duplas empatadas nos pontos!'; return; }
      s.winnerTeam = team;
      s.winningSeats = [team, team + 2];
      finish(s, s.winningSeats[0]); // winner = 1º assento da dupla (compat.)
      s.message = batter !== null && batter !== undefined
        ? 'Um parceiro bateu: vitória da dupla!' : 'Mesa trancada: vitória da dupla com menos pontos na mão!';
      return;
    }
    if (batter !== null && batter !== undefined) { finish(s, batter); return; }
    const active = s.hands.map((_, i) => i).filter((i) => !s.active || s.active[i] !== false);
    const best = Math.min(...active.map((i) => s.sums[i]));
    const winners = active.filter((i) => s.sums[i] === best);
    finish(s, winners.length === 1 ? winners[0] : null);
    if (winners.length > 1) s.message = 'Mesa trancada e empate nos pontos!';
  },
  playable(s, p) {
    if (!s.hands[p]) return [];
    if (!s.chain.length) return s.hands[p].map((t) => ({ tile: t, side: 'right' }));
    const out = [];
    for (const t of s.hands[p]) {
      if (t[0] === s.left || t[1] === s.left) out.push({ tile: t, side: 'left' });
      if (t[0] === s.right || t[1] === s.right) out.push({ tile: t, side: 'right' });
    }
    return out;
  },
  legal(s, p) {
    if (s.finished || s.turn !== p || (s.active && s.active[p] === false)) return [];
    const plays = domino.playable(s, p);
    if (plays.length) return plays;
    return s.pile.length ? [{ action: 'draw' }] : [{ action: 'pass' }];
  },
  apply(s, p, m) {
    if (s.turn !== p) return 'Não é a sua vez.';
    if (s.active && s.active[p] === false) return 'Você saiu desta partida.';
    if (m.action === 'draw') {
      if (domino.playable(s, p).length) return 'Você tem pedra jogável.';
      if (!s.pile.length) return 'Monte vazio. Passe a vez.';
      s.hands[p].push(s.pile.pop());
      s.message = 'Comprou uma pedra.';
      s.lastMove = { action: 'draw', player: p };
      return null;
    }
    if (m.action === 'pass') {
      if (domino.playable(s, p).length) return 'Você tem pedra jogável.';
      if (s.pile.length) return 'Compre do monte antes de passar.';
      s.passes++;
      s.message = 'Passou a vez.';
      s.lastMove = { action: 'pass', player: p };
      if (s.passes >= domino.activeCount(s)) { domino.finishRound(s, null); return null; }
      s.turn = domino.nextActive(s, p);
      return null;
    }
    const idx = s.hands[p].findIndex((t) => (t[0] === m.tile?.[0] && t[1] === m.tile?.[1]) || (t[0] === m.tile?.[1] && t[1] === m.tile?.[0]));
    if (idx === -1) return 'Você não tem essa pedra.';
    const t = s.hands[p][idx];
    if (!s.chain.length) {
      s.chain = [[t[0], t[1]]]; s.left = t[0]; s.right = t[1];
    } else if (m.side === 'left') {
      if (t[0] !== s.left && t[1] !== s.left) return 'Essa pedra não encaixa na esquerda.';
      const oriented = t[1] === s.left ? [t[0], t[1]] : [t[1], t[0]];
      s.chain.unshift(oriented); s.left = oriented[0];
    } else {
      if (t[0] !== s.right && t[1] !== s.right) return 'Essa pedra não encaixa na direita.';
      const oriented = t[0] === s.right ? [t[0], t[1]] : [t[1], t[0]];
      s.chain.push(oriented); s.right = oriented[1];
    }
    s.hands[p].splice(idx, 1);
    s.passes = 0;
    s.lastMove = { tile: t, side: m.side, player: p };
    if (!s.hands[p].length) { domino.finishRound(s, p); return null; }
    s.turn = domino.nextActive(s, p);
    return null;
  },
  view(s, p) {
    const v = clone(s);
    // Mãos dos outros escondidas durante a rodada (inclusive a do
    // parceiro); reveladas no fim para conferir a contagem de pontos.
    v.hands = s.hands.map((h, i) => (s.finished || i === p ? h : []));
    v.handCounts = s.hands.map((h) => h.length);
    v.opponentCount = s.hands.length === 2 ? s.hands[1 - p].length : null;
    v.myCount = s.hands[p] ? s.hands[p].length : 0;
    v.pileCount = s.pile.length;
    delete v.pile;
    delete v.playerIds;
    return v;
  },
  bot(s, p) {
    const moves = domino.legal(s, p);
    if (!moves.length) return null;
    const plays = moves.filter((m) => m.tile);
    if (plays.length) return plays.sort((a, b) => (b.tile[0] + b.tile[1]) - (a.tile[0] + a.tile[1]))[0];
    return moves[0];
  },
};

// ---------------------------------------------------------------- XADREZ
const chess = {
  create() {
    const back = ['r','n','b','q','k','b','n','r'];
    const board = Array(64).fill('');
    for (let c = 0; c < 8; c++) {
      board[c] = back[c]; board[8 + c] = 'p';
      board[48 + c] = 'P'; board[56 + c] = back[c].toUpperCase();
    }
    // Jogador 0 = brancas (maiúsculas), jogador 1 = pretas.
    return { ...base(), board, castling: { K: true, Q: true, k: true, q: true }, ep: -1, history: [] };
  },
  color(v) { return !v ? -1 : v === v.toUpperCase() ? 0 : 1; },
  attacked(board, sq, by) {
    const r = Math.floor(sq / 8), c = sq % 8;
    const at = (rr, cc) => (rr < 0 || rr > 7 || cc < 0 || cc > 7 ? null : board[rr * 8 + cc]);
    const pawnRow = by === 0 ? r + 1 : r - 1;
    for (const dc of [-1, 1]) { const v = at(pawnRow, c + dc); if (v && v.toLowerCase() === 'p' && chess.color(v) === by) return true; }
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const v = at(r + dr, c + dc); if (v && v.toLowerCase() === 'n' && chess.color(v) === by) return true;
    }
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const v = at(r + dr, c + dc); if (v && v.toLowerCase() === 'k' && chess.color(v) === by) return true;
    }
    const slide = (dirs, types) => {
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const v = board[rr * 8 + cc];
          if (v) { if (chess.color(v) === by && types.includes(v.toLowerCase())) return true; break; }
          rr += dr; cc += dc;
        }
      }
      return false;
    };
    return slide([[-1,0],[1,0],[0,-1],[0,1]], ['r','q']) || slide([[-1,-1],[-1,1],[1,-1],[1,1]], ['b','q']);
  },
  pseudo(s, p) {
    const moves = [], board = s.board;
    const push = (from, to, extra = {}) => moves.push({ from, to, ...extra });
    for (let i = 0; i < 64; i++) {
      const v = board[i]; if (!v || chess.color(v) !== p) continue;
      const r = Math.floor(i / 8), c = i % 8, t = v.toLowerCase();
      const free = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && chess.color(board[rr * 8 + cc]) !== p;
      if (t === 'p') {
        const dir = p === 0 ? -1 : 1, startRow = p === 0 ? 6 : 1, promoRow = p === 0 ? 0 : 7;
        const one = (r + dir) * 8 + c;
        if (r + dir >= 0 && r + dir < 8 && !board[one]) {
          if (r + dir === promoRow) for (const pr of ['q','r','b','n']) push(i, one, { promo: pr });
          else push(i, one);
          const two = (r + 2 * dir) * 8 + c;
          if (r === startRow && !board[two]) push(i, two, { double: true });
        }
        for (const dc of [-1, 1]) {
          const rr = r + dir, cc = c + dc;
          if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
          const j = rr * 8 + cc;
          if ((board[j] && chess.color(board[j]) !== p) || j === s.ep) {
            if (rr === promoRow) for (const pr of ['q','r','b','n']) push(i, j, { promo: pr });
            else push(i, j, j === s.ep ? { ep: true } : {});
          }
        }
      } else if (t === 'n' || t === 'k') {
        const dirs = t === 'n' ? [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]
          : [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        for (const [dr, dc] of dirs) if (free(r + dr, c + dc)) push(i, (r + dr) * 8 + c + dc);
        if (t === 'k') {
          const home = p === 0 ? 60 : 4;
          if (i === home && !chess.attacked(board, home, 1 - p)) {
            const rights = p === 0 ? ['K','Q'] : ['k','q'];
            if (s.castling[rights[0]] && !board[home+1] && !board[home+2] && board[home+3].toLowerCase() === 'r'
              && !chess.attacked(board, home + 1, 1 - p) && !chess.attacked(board, home + 2, 1 - p))
              push(i, home + 2, { castle: 'K' });
            if (s.castling[rights[1]] && !board[home-1] && !board[home-2] && !board[home-3] && board[home-4].toLowerCase() === 'r'
              && !chess.attacked(board, home - 1, 1 - p) && !chess.attacked(board, home - 2, 1 - p))
              push(i, home - 2, { castle: 'Q' });
          }
        }
      } else {
        const dirs = t === 'b' ? [[-1,-1],[-1,1],[1,-1],[1,1]]
          : t === 'r' ? [[-1,0],[1,0],[0,-1],[0,1]]
          : [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        for (const [dr, dc] of dirs) {
          let rr = r + dr, cc = c + dc;
          while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
            const j = rr * 8 + cc;
            if (!board[j]) push(i, j);
            else { if (chess.color(board[j]) !== p) push(i, j); break; }
            rr += dr; cc += dc;
          }
        }
      }
    }
    return moves;
  },
  doMove(s, p, m) {
    const v = s.board[m.from];
    const captured = m.ep ? s.board[m.to + (p === 0 ? 8 : -8)] : s.board[m.to];
    s.board[m.from] = '';
    if (m.ep) s.board[m.to + (p === 0 ? 8 : -8)] = '';
    s.board[m.to] = m.promo ? (p === 0 ? m.promo.toUpperCase() : m.promo) : v;
    if (m.castle === 'K') { const h = p === 0 ? 60 : 4; s.board[h+1] = s.board[h+3]; s.board[h+3] = ''; }
    if (m.castle === 'Q') { const h = p === 0 ? 60 : 4; s.board[h-1] = s.board[h-4]; s.board[h-4] = ''; }
    if (v === 'K') { s.castling.K = s.castling.Q = false; }
    if (v === 'k') { s.castling.k = s.castling.q = false; }
    const rookHomes = { 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
    if (rookHomes[m.from]) s.castling[rookHomes[m.from]] = false;
    if (rookHomes[m.to]) s.castling[rookHomes[m.to]] = false;
    s.ep = m.double ? (m.from + m.to) / 2 : -1;
    return captured;
  },
  legal(s, p) {
    if (s.finished || s.turn !== p) return [];
    return chess.pseudo(s, p).filter((m) => {
      const c = clone(s);
      chess.doMove(c, p, m);
      const king = c.board.findIndex((v) => v === (p === 0 ? 'K' : 'k'));
      return !chess.attacked(c.board, king, 1 - p);
    });
  },
  inCheck(s, p) {
    const king = s.board.findIndex((v) => v === (p === 0 ? 'K' : 'k'));
    return chess.attacked(s.board, king, 1 - p);
  },
  apply(s, p, m) {
    if (s.turn !== p) return 'Não é a sua vez.';
    const found = chess.legal(s, p).find((x) => x.from === m.from && x.to === m.to && (x.promo ? x.promo === (m.promo || 'q') : true));
    if (!found) return 'Movimento ilegal no xadrez.';
    const sq = (i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
    s.history.push(sq(found.from) + sq(found.to) + (found.promo ? '=' + found.promo.toUpperCase() : ''));
    chess.doMove(s, p, found);
    s.lastMove = found;
    s.turn = 1 - p;
    s.check = chess.inCheck(s, s.turn);
    if (!chess.legal(s, s.turn).length) {
      if (s.check) { s.message = 'Xeque-mate!'; finish(s, p); }
      else { s.message = 'Afogamento (stalemate).'; finish(s, null); }
    } else if (s.check) s.message = 'Xeque!';
    else s.message = '';
    return null;
  },
  bot(s, p) {
    const moves = chess.legal(s, p);
    if (!moves.length) return null;
    const val = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    let best = null, bestScore = -Infinity;
    for (const m of moves) {
      const c = clone(s);
      const captured = chess.doMove(c, p, m);
      let score = (captured ? val[captured.toLowerCase()] * 10 : 0) + (m.promo ? 9 : 0) + Math.random() * 0.5;
      c.turn = 1 - p;
      if (!chess.legal(c, 1 - p).length && chess.inCheck(c, 1 - p)) score += 1000;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  },
};

// ---------------------------------------------------------------- LUDO (2 a 4 jogadores)
// Tabuleiro clássico: assento 0 vermelho, 1 verde, 2 amarelo, 3 azul.
// progress: -1 base, 0..50 pista principal, 51..55 corredor final da cor,
// 56 centro (só com número exato). Sair da base com 1 ou 6. Captura volta
// todos os peões adversários da casa para a base, exceto em casa segura (★).
// Turno extra ao tirar 6, capturar ou levar um peão ao centro (tirar 1 NÃO
// dá turno extra, para não desequilibrar); três 6 seguidos perdem a vez.
const ludo = {
  STARTS: [0, 13, 26, 39],
  SAFE: [0, 8, 13, 21, 26, 34, 39, 47],
  COLORS: ['vermelho', 'verde', 'amarelo', 'azul'],
  create(playerCount = 2) {
    const n = Math.min(4, Math.max(2, playerCount || 2));
    return { ...base(), playerCount: n,
      pawns: Array.from({ length: n }, () => [-1, -1, -1, -1]),
      active: Array(n).fill(true),
      dice: null, phase: 'roll', sixes: 0, finishOrder: [], lastRoll: null,
      // Última rolagem (quem, quanto, quando) + histórico curto: o estado
      // da sala guarda isso para TODOS verem o dado de quem rolou,
      // inclusive quem está esperando a vez.
      lastRollInfo: null, rollHistory: [], rollSeq: 0 };
  },
  absolute(p, progress) { return progress >= 0 && progress <= 50 ? (ludo.STARTS[p] + progress) % 52 : null; },
  nextActive(s, from) {
    const n = s.pawns.length;
    for (let i = 1; i <= n; i++) {
      const q = (from + i) % n;
      if (!s.active || s.active[q] !== false) return q;
    }
    return from;
  },
  movable(s, p) {
    if (s.phase !== 'move' || s.dice === null || !s.pawns[p]) return [];
    const out = [];
    s.pawns[p].forEach((prog, i) => {
      if (prog === 56) return;
      if (prog === -1) { if (s.dice === 1 || s.dice === 6) out.push(i); return; }
      if (prog + s.dice <= 56) out.push(i);
    });
    return out;
  },
  legal(s, p) {
    if (s.finished || s.turn !== p || (s.active && s.active[p] === false)) return [];
    if (s.phase === 'roll') return [{ action: 'roll' }];
    return ludo.movable(s, p).map((pawn) => ({ pawn }));
  },
  apply(s, p, m) {
    if (s.turn !== p) return 'Não é a sua vez.';
    if (s.active && s.active[p] === false) return 'Você saiu desta partida.';
    if (m.action === 'roll') {
      if (s.phase !== 'roll') return 'Mova um peão primeiro.';
      s.dice = 1 + rnd(6);
      s.lastRoll = s.dice;
      s.rollSeq = (s.rollSeq || 0) + 1;
      s.lastRollInfo = { player: p, value: s.dice, seq: s.rollSeq, at: Date.now() };
      s.rollHistory = [...(s.rollHistory || []), s.lastRollInfo].slice(-12);
      s.sixes = s.dice === 6 ? s.sixes + 1 : 0;
      s.lastMove = { roll: s.dice, player: p, rollSeq: s.rollSeq };
      if (s.sixes >= 3) {
        s.message = 'Três 6 seguidos: perdeu a vez!';
        s.dice = null; s.sixes = 0; s.turn = ludo.nextActive(s, p);
        return null;
      }
      if (!ludo.movable({ ...s, phase: 'move' }, p).length) {
        s.message = `Tirou ${s.dice} e não pode mover.`;
        const again = s.dice === 6;
        s.dice = null;
        if (!again) { s.turn = ludo.nextActive(s, p); s.sixes = 0; }
        return null;
      }
      s.phase = 'move';
      s.message = `Tirou ${s.dice}. Escolha o peão.`;
      return null;
    }
    if (s.phase !== 'move') return 'Role o dado primeiro.';
    if (!ludo.movable(s, p).includes(m.pawn)) return 'Esse peão não pode mover.';
    const dice = s.dice;
    const from = s.pawns[p][m.pawn];
    const prog = from === -1 ? 0 : from + dice;
    s.pawns[p][m.pawn] = prog;
    let extra = dice === 6;
    let captured = 0;
    const abs = ludo.absolute(p, prog);
    if (abs !== null && !ludo.SAFE.includes(abs)) {
      s.pawns.forEach((pawns, q) => {
        if (q === p) return;
        pawns.forEach((other, i) => {
          if (ludo.absolute(q, other) === abs) { pawns[i] = -1; captured++; }
        });
      });
      if (captured) extra = true;
    }
    if (prog === 56) extra = true;
    s.lastMove = { pawn: m.pawn, dice, from, to: prog, captured, player: p };
    s.dice = null; s.phase = 'roll';
    if (s.pawns[p].every((q) => q === 56)) {
      s.finishOrder = [p, ...s.pawns.map((pawns, q) => q).filter((q) => q !== p)
        .sort((a, b) => {
          const home = (q) => s.pawns[q].filter((x) => x === 56).length;
          const total = (q) => s.pawns[q].reduce((sum, x) => sum + Math.max(0, x), 0);
          return home(b) - home(a) || total(b) - total(a);
        })];
      s.message = 'Levou os 4 peões ao centro!';
      finish(s, p);
      return null;
    }
    if (!extra) { s.turn = ludo.nextActive(s, p); s.sixes = 0; }
    s.message = captured ? `Capturou ${captured} peão(ões)! Jogue de novo.`
      : prog === 56 ? 'Peão no centro! Jogue de novo.'
      : extra ? 'Tirou 6: jogue de novo!'
      : from === -1 ? 'Saiu da base com 1!' : '';
    return null;
  },
  bot(s, p) {
    const moves = ludo.legal(s, p);
    if (!moves.length) return null;
    if (moves[0].action === 'roll') return moves[0];
    // Prefere capturar, sair da base, chegar ao centro/casa segura e avançar.
    let best = moves[0], bestScore = -Infinity;
    for (const m of moves) {
      const prog = s.pawns[p][m.pawn];
      const dest = prog === -1 ? 0 : prog + s.dice;
      let score = dest + Math.random();
      if (prog === -1) score += 20;
      const abs = ludo.absolute(p, dest);
      if (abs !== null && ludo.SAFE.includes(abs)) score += 8;
      if (abs !== null && !ludo.SAFE.includes(abs)) {
        let victims = 0;
        s.pawns.forEach((pawns, q) => {
          if (q !== p) victims += pawns.filter((x) => ludo.absolute(q, x) === abs).length;
        });
        score += victims * 30;
      }
      if (dest === 56) score += 25;
      else if (dest >= 51) score += 10;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  },
};

// ---------------------------------------------------------------- BINGO
// Vários jogadores na mesma sala (até 10 no servidor). A bolinha sorteia
// sozinha pelo servidor; jogador só marca a cartela e grita BINGO.
// Padrão vigente: linha, coluna ou diagonal (botão "linha") ou cartela cheia.
const bingo = {
  card() {
    const cols = [[1,15],[16,30],[31,45],[46,60],[61,75]].map(([a, b]) =>
      shuffle(Array.from({ length: b - a + 1 }, (_, i) => a + i)).slice(0, 5));
    const card = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) card.push(cols[c][r]);
    card[12] = 0; // centro livre
    return card;
  },
  create(playerCount = 2) {
    const n = Math.max(2, playerCount);
    const cards = [], seen = new Set();
    while (cards.length < n) {
      const c = bingo.card(), key = c.join(',');
      if (seen.has(key)) continue; // nenhuma cartela repetida na mesma sala
      seen.add(key); cards.push(c);
    }
    return { ...base(), cards, drawn: [], lastDrawAt: 0,
      claimCooldown: Array(n).fill(0), active: Array(n).fill(true),
      completedAt: { line: Array(n).fill(null), full: Array(n).fill(null) },
      paused: false, drawIntervalMs: 2000, nextDrawAt: null, winners: null };
  },
  marked(s, p) {
    const set = new Set(s.drawn);
    return s.cards[p].map((n) => n === 0 || set.has(n));
  },
  hasLine(s, p) {
    const m = bingo.marked(s, p);
    const lines = [];
    for (let r = 0; r < 5; r++) lines.push([0,1,2,3,4].map((c) => r * 5 + c));
    for (let c = 0; c < 5; c++) lines.push([0,1,2,3,4].map((r) => r * 5 + c));
    lines.push([0,6,12,18,24], [4,8,12,16,20]);
    return lines.some((l) => l.every((i) => m[i]));
  },
  hasFull(s, p) { return bingo.marked(s, p).every(Boolean); },
  // Registra em qual bola cada jogador fechou linha/cartela cheia, para
  // tratar empate quando dois fecham (e gritam) na mesma bola.
  updateCompletions(s) {
    s.cards.forEach((_, p) => {
      if (s.completedAt.line[p] === null && bingo.hasLine(s, p)) s.completedAt.line[p] = s.drawn.length;
      if (s.completedAt.full[p] === null && bingo.hasFull(s, p)) s.completedAt.full[p] = s.drawn.length;
    });
  },
  // Sorteio automático (chamado pelo servidor no ritmo da sala).
  drawBall(s) {
    if (s.finished) return null;
    if (s.drawn.length >= 75) { finish(s, null); s.message = 'Acabaram as bolas! Empate.'; return null; }
    let n;
    do { n = 1 + rnd(75); } while (s.drawn.includes(n));
    s.drawn.push(n);
    s.lastDrawAt = Date.now();
    s.nextDrawAt = s.lastDrawAt + (s.drawIntervalMs || 2000);
    s.lastMove = { drawn: n };
    s.message = `Saiu a bola ${n}!`;
    bingo.updateCompletions(s);
    if (s.drawn.length >= 75) { finish(s, null); s.message = 'Acabaram as bolas! Empate.'; }
    return n;
  },
  legal(s, p) {
    if (s.finished || s.active?.[p] === false) return [];
    return [{ action: 'claim', kind: 'line' }, { action: 'claim', kind: 'full' }];
  },
  apply(s, p, m) {
    if (m.action === 'draw') return 'A bolinha sorteia sozinha! É só marcar a cartela e gritar BINGO.';
    if (s.active?.[p] === false) return 'Você saiu desta rodada.';
    if (m.action === 'claim') {
      const now = Date.now();
      if (now < s.claimCooldown[p]) return 'Bingo recusado há pouco. Aguarde alguns segundos.';
      bingo.updateCompletions(s);
      const kind = m.kind === 'full' ? 'full' : 'line';
      const ok = kind === 'full' ? bingo.hasFull(s, p) : bingo.hasLine(s, p);
      if (!ok) {
        s.claimCooldown[p] = now + 8000;
        return kind === 'full' ? 'Cartela ainda não está cheia!' : 'Você ainda não fechou linha, coluna ou diagonal!';
      }
      // Outro jogador ativo também fechou o mesmo padrão na mesma bola:
      // empate, e a revanche continua na mesma sala.
      const tied = s.cards.map((_, q) => q).filter((q) => q !== p && s.active[q] !== false
        && s.completedAt[kind][q] !== null && s.completedAt[kind][q] === s.completedAt[kind][p]);
      if (tied.length) {
        s.winners = [p, ...tied];
        finish(s, null);
        s.message = 'BINGO dos dois na mesma bola! Empate — joguem de novo.';
        return null;
      }
      s.winners = [p];
      s.message = kind === 'full' ? 'BINGO! Cartela cheia!' : 'BINGO! Linha, coluna ou diagonal fechada!';
      finish(s, p);
      return null;
    }
    return 'Ação inválida.';
  },
  view(s, p) {
    const v = clone(s);
    v.myCard = s.cards[p];
    v.myMarked = bingo.marked(s, p);
    v.markedCounts = s.cards.map((_, q) => bingo.marked(s, q).filter(Boolean).length);
    v.oppMarkedCount = Math.max(0, ...v.markedCounts.filter((_, q) => q !== p));
    if (s.finished && s.winner !== null && s.winner !== undefined) v.winnerCard = s.cards[s.winner];
    if (s.finished && s.winners?.length) v.winnerCards = s.winners.map((q) => ({ seat: q, card: s.cards[q] }));
    delete v.cards;
    delete v.playerIds;
    return v;
  },
  bot(s, p) {
    if (bingo.hasLine(s, p)) return { action: 'claim', kind: 'line' };
    return null;
  },
};

const ENGINES = { velha, damas, domino, xadrez: chess, ludo, bingo, truco, blackjack, pife, klondike, sinuca8,
  trucoMineiro, trucoGaucho, holdem, omaha, draw5, buracoAberto, buracoFechado, buracoSTBL,
  cacheta, canastra, sueca, copas, escopa, spider, freecell };

function createGame(game, playerCount, options) {
  if (!ENGINES[game]) throw new Error('Jogo desconhecido: ' + game);
  return ENGINES[game].create(playerCount, options);
}
function legalMoves(game, state, player) {
  return ENGINES[game].legal(state, player);
}
function applyMove(game, state, player, move) {
  const err = ENGINES[game].apply(state, player, move || {});
  if (!err) state.moveCount = (state.moveCount || 0) + 1;
  return err;
}
function viewFor(game, state, player) {
  const e = ENGINES[game];
  const v = e.view ? e.view(state, player) : clone(state);
  v.legalMoves = state.finished ? [] : e.legal(state, player);
  return v;
}
function botMove(game, state, player) {
  return ENGINES[game].bot(state, player);
}
// No bingo não há "vez": o bot age após cada sorteio. Nos demais, só na vez dele.
function botShouldAct(game, state, botPlayer) {
  if (state.finished) return false;
  if (game === 'bingo') return true;
  return state.turn === botPlayer;
}

module.exports = { GAMES, LEAGUES, createGame, legalMoves, applyMove, viewFor, botMove, botShouldAct, clone, bingo, ludo, domino, truco, blackjack, pife, klondike, sinuca8, cardsPoolTest,
  trucoMineiro, trucoGaucho, holdem, omaha, draw5, buracoAberto, buracoFechado, buracoSTBL, cacheta, canastra, sueca, copas, escopa, spider, freecell };
