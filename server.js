// Arena dos Jogos — servidor público (Node puro, zero dependências).
// Banco: SQLite embutido no Node (node:sqlite). Rode com: npm start
// Variáveis: PORT (padrão 3000), DB_PATH (padrão ./arena.db), PUBLIC_URL (opcional)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const engine = require('./lib/engine');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'arena.db');
const PUBLIC_DIR = path.join(__dirname, 'public');
const ROOM_TTL_MS = 15 * 60 * 1000; // sala aguardando expira em 15 min
const ABANDON_MS = 90 * 1000;       // sem sinal por 90s = abandono
const REMATCH_DELAY_MS = 4000;      // empate: nova rodada automática após 4s
const REMATCH_ACCEPT_MS = Number(process.env.REMATCH_ACCEPT_MS) || 60 * 1000; // vitória: prazo p/ os dois aceitarem a revanche
const BINGO_MAX_PLAYERS = 10;       // bingo: vários jogadores na mesma sala
const LUDO_MAX_PLAYERS = 4;         // ludo clássico: até 4 jogadores
const DOMINO_MAX_PLAYERS = 4;       // dominó clássico: até 4 jogadores (individual ou dupla 2x2)
const TRUCO_MAX_PLAYERS = 4;        // truco paulista: dupla 2x2
const PIFE_MAX_PLAYERS = 4;         // pife: 2 a 4 jogadores
// Cartas (rodada completa): todos os jogos do catálogo jogáveis.
const CARD_GAMES = ['truco', 'trucoMineiro', 'trucoGaucho', 'holdem', 'omaha', 'draw5',
  'buracoAberto', 'buracoFechado', 'buracoSTBL', 'pife', 'cacheta', 'canastra',
  'blackjack', 'sueca', 'copas', 'escopa', 'klondike', 'spider', 'freecell'];
const TEAM_CARD_GAMES = ['truco', 'trucoMineiro', 'trucoGaucho', 'buracoAberto',
  'buracoFechado', 'buracoSTBL', 'canastra', 'sueca']; // dupla 2x2 (0+2 vs 1+3)
// Mesa de 4 obrigatória: o computador completa se faltar gente.
const REQUIRED_FOUR = [...TEAM_CARD_GAMES, 'copas'];
const SIX_PLAYER_GAMES = ['holdem', 'omaha', 'draw5', 'cacheta']; // 2 a 6 jogadores
const maxPlayersFor = (game) => game === 'bingo' ? BINGO_MAX_PLAYERS
  : SIX_PLAYER_GAMES.includes(game) ? 6
  : ['ludo', 'domino', 'truco', 'pife', ...REQUIRED_FOUR, 'escopa'].includes(game) ? 4
  : isSolo(game) ? 1 : 2;
const isMulti = (game) => ['bingo', 'ludo', 'domino', ...CARD_GAMES.filter((g) => !isSolo(g))].includes(game); // sala de espera + anfitrião começa/decide revanche
function isSolo(game) { return ['blackjack', 'klondike', 'spider', 'freecell'].includes(game); } // banca / paciências solo
const isBotId = (id) => !!id && String(id).startsWith('BOT');
const BINGO_DRAW_MS = Number(process.env.BINGO_DRAW_MS) || 2000; // bolinha sorteia sozinha a cada 2s (um pouco mais rápido, ainda dá p/ marcar)
const LUDO_BOT_STEP_MS = Number(process.env.LUDO_BOT_STEP_MS) || 1400; // ludo: computador joga uma ação por vez, p/ todos verem o dado

const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, token TEXT NOT NULL,
    points INTEGER NOT NULL DEFAULT 100, wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0, draws INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS rooms (
    code TEXT PRIMARY KEY, game TEXT NOT NULL, league TEXT NOT NULL,
    mode TEXT NOT NULL, status TEXT NOT NULL,
    host_id TEXT NOT NULL, guest_id TEXT,
    state TEXT, winner_id TEXT, points_awarded INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
    host_seen INTEGER NOT NULL, guest_seen INTEGER
  );
  CREATE TABLE IF NOT EXISTS room_players (
    room_code TEXT NOT NULL, player_id TEXT NOT NULL, seat INTEGER NOT NULL,
    left INTEGER NOT NULL DEFAULT 0, joined_at INTEGER NOT NULL,
    PRIMARY KEY (room_code, player_id), UNIQUE (room_code, seat)
  );
  CREATE TABLE IF NOT EXISTS round_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT, room_code TEXT NOT NULL,
    game TEXT NOT NULL, league TEXT NOT NULL, round INTEGER NOT NULL DEFAULT 1,
    player_id TEXT NOT NULL, winner_id TEXT, opponent TEXT,
    created_at INTEGER NOT NULL, UNIQUE(room_code, round, player_id)
  );
  CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY AUTOINCREMENT, room_code TEXT NOT NULL,
    game TEXT NOT NULL, league TEXT NOT NULL, round INTEGER NOT NULL DEFAULT 1,
    host_id TEXT NOT NULL, guest_id TEXT, winner_id TEXT,
    created_at INTEGER NOT NULL,
    UNIQUE(room_code, round)
  );
`);
// Histórico antigo: importa p/ resultados por jogador (1 linha por jogador).
if (!db.prepare('SELECT COUNT(*) AS n FROM round_results').get().n) {
  const old = db.prepare('SELECT * FROM results').all();
  const ins = db.prepare(`INSERT OR IGNORE INTO round_results
    (room_code, game, league, round, player_id, winner_id, opponent, created_at) VALUES (?,?,?,?,?,?,?,?)`);
  for (const r of old) {
    if (r.host_id && r.host_id !== 'BOT') ins.run(r.room_code, r.game, r.league, r.round, r.host_id, r.winner_id, null, r.created_at);
    if (r.guest_id && r.guest_id !== 'BOT') ins.run(r.room_code, r.game, r.league, r.round, r.guest_id, r.winner_id, null, r.created_at);
  }
}
// Histórico antigo (salas encerradas antes da tabela de resultados): importa 1x.
db.exec(`
  INSERT OR IGNORE INTO results (room_code, game, league, round, host_id, guest_id, winner_id, created_at)
  SELECT code, game, league, 1, host_id, guest_id, winner_id, updated_at
  FROM rooms WHERE status IN ('finished','abandoned');
`);

const now = () => Date.now();
const uid = () => crypto.randomUUID();
function roomCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[crypto.randomInt(chars.length)];
  return code;
}
function getPlayer(req) {
  const token = req.headers['x-token'];
  if (!token) return null;
  return db.prepare('SELECT * FROM players WHERE token = ?').get(token) || null;
}
function getRoom(code) {
  return db.prepare('SELECT * FROM rooms WHERE code = ?').get(String(code || '').toUpperCase()) || null;
}
function saveRoom(room) {
  room.updated_at = now();
  db.prepare(`UPDATE rooms SET status=?, host_id=?, guest_id=?, state=?, winner_id=?, points_awarded=?, updated_at=?, host_seen=?, guest_seen=?, created_at=? WHERE code=?`)
    .run(room.status, room.host_id, room.guest_id, room.state, room.winner_id, room.points_awarded, room.updated_at, room.host_seen, room.guest_seen, room.created_at, room.code);
}
function playerName(id) {
  if (!id) return null;
  if (isBotId(id)) return id === 'BOT' ? 'Computador' : `Computador ${String(id).slice(3)}`;
  const p = db.prepare('SELECT name FROM players WHERE id = ?').get(id);
  return p ? p.name : 'Jogador';
}
function seatOf(room, playerId) {
  const row = db.prepare('SELECT seat FROM room_players WHERE room_code=? AND player_id=?').get(room.code, playerId);
  if (row) return row.seat;
  if (room.host_id === playerId) return 0;
  if (room.guest_id === playerId) return 1;
  return -1;
}
function roomPlayers(room) {
  const rows = db.prepare('SELECT * FROM room_players WHERE room_code=? ORDER BY seat').all(room.code);
  if (rows.length) return rows;
  const out = [{ player_id: room.host_id, seat: 0, left: 0 }];
  if (room.guest_id) out.push({ player_id: room.guest_id, seat: 1, left: 0 });
  return out;
}
function addRoomPlayer(room, playerId) {
  // Consulta a tabela direto: roomPlayers() tem fallback p/ salas antigas
  // (host/guest) e faria o anfitrião parecer já gravado sem estar.
  const rows = db.prepare('SELECT * FROM room_players WHERE room_code=? ORDER BY seat').all(room.code);
  const existing = rows.find((r) => r.player_id === playerId);
  if (existing) return existing.seat;
  const seat = rows.length ? Math.max(...rows.map((r) => r.seat)) + 1 : 0;
  db.prepare('INSERT OR IGNORE INTO room_players (room_code, player_id, seat, joined_at) VALUES (?,?,?,?)')
    .run(room.code, playerId, seat, now());
  return seat;
}
function bingoActiveCount(state) {
  return (state.active || []).filter((a) => a !== false).length;
}
function awardPoints(room, state) {
  if (room.points_awarded || !state.finished) return;
  room.points_awarded = 1;
  const winPts = engine.LEAGUES[room.league] || 30;
  const seats = state.playerIds || [room.host_id, room.guest_id];
  seats.forEach((id, seat) => {
    if (!id || isBotId(id)) return;
    if (state.active && state.active[seat] === false) return; // saiu no meio: sem pontos da rodada
    let pts = 5; // participação
    let col = 'losses';
    if (state.draw) { pts = 10; col = 'draws'; }
    else if (state.winningSeats ? state.winningSeats.includes(seat) : state.winner === seat) { pts = winPts; col = 'wins'; }
    db.prepare(`UPDATE players SET points = points + ?, ${col} = ${col} + 1 WHERE id = ?`).run(pts, id);
  });
  room.winner_id = state.draw ? null : (seats[state.winner] ?? 'BOT'); // blackjack: banca vence sem assento
}
// Sessão = sequência de rodadas na mesma sala. Empate não encerra a sessão:
// registra pontos/histórico da rodada e agenda a próxima rodada automática.
function sessionOf(state) {
  const n = state.playerIds ? state.playerIds.length : 2;
  const ses = state.session || { wins: Array(n).fill(0), draws: 0 };
  while (ses.wins.length < n) ses.wins.push(0);
  return ses;
}
function newRoundState(room, round, session, lastResult, playerIds, options) {
  const ids = playerIds || (isMulti(room.game) ? roomPlayers(room).map((r) => r.player_id) : null);
  const state = engine.createGame(room.game, ids ? ids.length : undefined, options);
  if (ids) state.playerIds = ids;
  if (room.game === 'bingo') {
    state.drawIntervalMs = BINGO_DRAW_MS;
    state.nextDrawAt = now() + BINGO_DRAW_MS; // primeira bolinha sai sozinha
  }
  state.round = round;
  state.session = session || { wins: Array(ids ? ids.length : 2).fill(0), draws: 0 };
  state.lastResult = lastResult || null;
  // Quem começa alterna a cada rodada (xadrez: brancas sempre começam; bingo não tem vez;
  // blackjack/paciência são solo; truco/pife/sinuca o motor já define pela rodada).
  if (room.game === 'ludo') state.turn = (round - 1) % state.pawns.length;
  else if (room.game === 'domino') state.turn = (round - 1) % state.hands.length;
  else if (isSolo(room.game)) state.turn = 0;
  else if (!['xadrez', 'bingo', 'sinuca8', ...CARD_GAMES].includes(room.game)) state.turn = (round - 1) % 2;
  if (lastResult?.draw)
    state.message = `Empate na rodada ${lastResult.round}! Rodada ${round} começou — joguem de novo.`;
  else if (lastResult)
    state.message = `Revanche aceita! Rodada ${round} começou na mesma partida.`;
  return state;
}
// Fecha a rodada atual uma única vez: pontos, placar da sessão e histórico.
// Empate mantém a sala em 'playing' com rematchAt (nova rodada automática).
// Vitória também mantém a sessão aberta: a tela de resultado oferece
// "Jogar novamente" e a nova rodada só começa com o aceite dos dois
// (contra o computador, ele já aceita e basta o jogador apertar).
function finishRound(room, state, endStatus = 'finished', offerRematch = true) {
  if (!state.finished || room.points_awarded) return;
  awardPoints(room, state);
  const session = sessionOf(state);
  if (state.draw) session.draws += 1;
  else if (state.winningSeats) state.winningSeats.forEach((seat) => { session.wins[seat] = (session.wins[seat] || 0) + 1; });
  else if (state.winner !== null && state.winner !== undefined) session.wins[state.winner] = (session.wins[state.winner] || 0) + 1;
  state.session = session;
  state.round = state.round || 1;
  db.prepare(`INSERT OR IGNORE INTO results (room_code, game, league, round, host_id, guest_id, winner_id, created_at)
    VALUES (?,?,?,?,?,?,?,?)`)
    .run(room.code, room.game, room.league, state.round, room.host_id, room.guest_id, room.winner_id, now());
  const seatIds = state.playerIds || [room.host_id, room.guest_id];
  seatIds.forEach((id, seat) => {
    if (!id || isBotId(id)) return;
    if (state.active && state.active[seat] === false) return;
    const opponent = isMulti(room.game)
      ? (seatIds.length > 2 ? `${seatIds.length - 1} jogadores` : playerName(seatIds[1 - seat]))
      : playerName(seatIds[1 - seat]);
    db.prepare(`INSERT OR IGNORE INTO round_results
      (room_code, game, league, round, player_id, winner_id, opponent, created_at) VALUES (?,?,?,?,?,?,?,?)`)
      .run(room.code, room.game, room.league, state.round, id,
        state.winningSeats?.includes(seat) ? id : room.winner_id, opponent, now());
  });
  if (state.draw) {
    state.rematchAt = now() + REMATCH_DELAY_MS;
    room.status = 'playing';
  } else if (offerRematch) {
    state.rematch = {
      // Bingo/ludo/dominó: quem decide a revanche é o anfitrião (regra simples p/
      // vários jogadores). Nos demais, os dois aceitam (bot já aceita).
      accepts: seatIds.map((id, seat) => isBotId(id) || (room.mode === 'bot' && seat === 1)),
      hostAccepted: false,
      deadline: now() + REMATCH_ACCEPT_MS,
      expired: false,
      declinedBy: null,
    };
    room.status = 'playing';
  } else {
    delete state.rematch;
    room.status = endStatus;
  }
  room.state = JSON.stringify(state);
}
// Vitória sem aceite dos dois dentro do prazo: a sessão encerra sem prender
// ninguém na sala (quem aceitou pode procurar outro adversário ou sair).
function expireRematch(room) {
  if (room.status !== 'playing' || !room.state) return false;
  const state = JSON.parse(room.state);
  if (!state.finished || state.draw || !state.rematch || state.rematch.expired) return false;
  if (isMulti(room.game) ? state.rematch.hostAccepted
      : isSolo(room.game) ? state.rematch.accepts[0]
      : (state.rematch.accepts[0] && state.rematch.accepts[1])) return false;
  if (now() < state.rematch.deadline) return false;
  state.rematch.expired = true;
  room.state = JSON.stringify(state);
  room.status = 'finished';
  saveRoom(room);
  return true;
}
// Começa a próxima rodada na mesma sala, com os mesmos jogadores, jogo e
// liga: no empate, quando o prazo passa ou pedem no botão; na vitória,
// somente quando os dois aceitaram a revanche.
function advanceRematch(room, force = false) {
  if (room.status !== 'playing' || !room.state) return false;
  const state = JSON.parse(room.state);
  if (!state.finished) return false;
  if (state.draw) {
    if (!state.rematchAt) return false;
    if (!force && now() < state.rematchAt) return false;
  } else {
    const r = state.rematch;
    if (!r || r.expired || r.declinedBy !== null) return false;
    if (isMulti(room.game) ? !r.hostAccepted
        : isSolo(room.game) ? !r.accepts[0]
        : !(r.accepts[0] && r.accepts[1])) return false;
  }
  if (isMulti(room.game) && bingoActiveCount(state) < 2) {
    room.status = 'finished'; saveRoom(room); return false;
  }
  const round = (state.round || 1) + 1;
  const next = newRoundState(room, round, sessionOf(state),
    { draw: !!state.draw, winner: state.winner, round: state.round || 1 }, state.playerIds,
    { teamMode: !!state.teamMode, // revanche com as mesmas duplas
      dealer: (round - 1) % 4, breaker: (round - 1) % 2,
      balance: room.game === 'blackjack' ? (state.balance < 10 ? 500 : state.balance) : undefined });
  if (state.active) {
    next.active = state.active.slice(); // quem saiu continua fora
    if (room.game === 'ludo')
      while (next.active[next.turn] === false) next.turn = engine.ludo.nextActive(next, next.turn);
    if (room.game === 'domino')
      while (next.active[next.turn] === false) next.turn = engine.domino.nextActive(next, next.turn);
    // Cartas: quem saiu é substituído pelo computador na revanche.
  }
  room.state = JSON.stringify(next);
  room.points_awarded = 0;
  room.winner_id = null;
  saveRoom(room);
  runBot(room); // se o computador começa a rodada, ele já joga
  saveRoom(room);
  return true;
}
// Ludo: o computador joga UMA ação por vez (rola o dado, espera, move),
// para todos na sala verem o número que ele tirou antes de ele mover —
// igual a um jogador humano. A próxima ação sai após LUDO_BOT_STEP_MS,
// avançada pelo relógio do servidor e pelas consultas dos jogadores.
function tickLudo(room, force = false) {
  if (room.game !== 'ludo' || room.status !== 'playing' || !room.state) return;
  const state = JSON.parse(room.state);
  if (state.finished) return;
  const ids = state.playerIds || [room.host_id, room.guest_id];
  const isBotSeat = (seat) => isBotId(ids[seat]) || (room.mode === 'bot' && seat === 1);
  if (!isBotSeat(state.turn)) return;
  if (!force && state.botNextAt && now() < state.botNextAt) return;
  const mv = engine.botMove(room.game, state, state.turn);
  if (!mv) return;
  const err = engine.applyMove(room.game, state, state.turn, mv);
  if (err) return;
  state.botNextAt = !state.finished && isBotSeat(state.turn)
    ? now() + LUDO_BOT_STEP_MS : null;
  room.state = JSON.stringify(state);
  if (state.finished) finishRound(room, state);
  saveRoom(room);
}
function runBot(room) {
  if (room.status !== 'playing' || !room.state) return;
  const state = JSON.parse(room.state);
  if (state.finished) return; // rodada encerrada aguardando revanche
  if (room.game === 'bingo') return; // sorteio automático + grito do bot: tickBingo
  if (room.game === 'ludo') return tickLudo(room, true); // uma ação, p/ ver o dado
  const ids = state.playerIds || [room.host_id, room.guest_id];
  const isBotSeat = (seat) => isBotId(ids[seat]) || (room.mode === 'bot' && seat === 1 && ids.length === 2)
    || (CARD_GAMES.includes(room.game) && state.active && state.active[seat] === false);
  if (!ids.some((_, seat) => isBotSeat(seat))) return;
  // Copas: na fase de passar 3 cartas, os computadores passam na hora,
  // mesmo se um humano for o primeiro pendente.
  if (room.game === 'copas' && state.phase === 'pass') {
    for (const seat of [...(state.pendingPass || [])]) {
      if (!isBotSeat(seat)) continue;
      const mv = engine.botMove(room.game, state, seat);
      if (mv) engine.applyMove(room.game, state, seat, mv);
    }
  }
  let guard = 0;
  while (!state.finished && isBotSeat(state.turn) && guard++ < 2000) {
    const mv = engine.botMove(room.game, state, state.turn);
    if (!mv) break;
    const err = engine.applyMove(room.game, state, state.turn, mv);
    if (err) break;
  }
  room.state = JSON.stringify(state);
  if (state.finished) finishRound(room, state);
}
// A bolinha sorteia sozinha: o servidor avança todas as salas de bingo em
// andamento no ritmo da sala, mesmo sem ninguém apertar botão.
function tickBingo(room) {
  if (room.game !== 'bingo' || room.status !== 'playing' || !room.state) return;
  const state = JSON.parse(room.state);
  if (state.finished || state.paused) return;
  if (!state.nextDrawAt) { state.nextDrawAt = now() + (state.drawIntervalMs || BINGO_DRAW_MS); room.state = JSON.stringify(state); saveRoom(room); return; }
  if (now() < state.nextDrawAt) return;
  engine.bingo.drawBall(state);
  // Contra o computador, ele grita BINGO quando fecha (quase sempre na hora).
  const botSeat = (state.playerIds || []).findIndex((id) => isBotId(id));
  if (botSeat >= 0 && !state.finished && engine.bingo.hasLine(state, botSeat) && Math.random() < 0.85)
    engine.applyMove('bingo', state, botSeat, { action: 'claim', kind: 'line' });
  room.state = JSON.stringify(state);
  if (state.finished) finishRound(room, state);
  saveRoom(room);
}
setInterval(() => {
  try {
    const rows = db.prepare("SELECT * FROM rooms WHERE game IN ('bingo','ludo') AND status='playing'").all();
    rows.forEach((room) => { tickBingo(room); tickLudo(room); });
  } catch (e) { console.error(e); }
}, 250).unref?.();

function roomView(room, playerId) {
  const seat = seatOf(room, playerId);
  const state = room.state ? JSON.parse(room.state) : null;
  const players = roomPlayers(room).map((r) => ({
    seat: r.seat, name: playerName(r.player_id), isBot: isBotId(r.player_id),
    color: room.game === 'ludo' ? engine.ludo.COLORS[r.seat] : null,
    pawnsHome: state && room.game === 'ludo' && state.pawns?.[r.seat]
      ? state.pawns[r.seat].filter((x) => x === 56).length : null,
    isHost: r.player_id === room.host_id, isMe: r.player_id === playerId,
    left: !!r.left || (state?.active ? state.active[r.seat] === false : false),
    markedCount: state && room.game === 'bingo' && state.cards?.[r.seat]
      ? engine.bingo.marked(state, r.seat).filter(Boolean).length : null,
    tileCount: state && room.game === 'domino' && state.hands?.[r.seat]
      ? state.hands[r.seat].length : null,
    cardCount: state && CARD_GAMES.includes(room.game) && state.hands?.[r.seat]
      ? state.hands[r.seat].length : null,
    team: TEAM_CARD_GAMES.includes(room.game) || (room.game === 'escopa' && (state?.hands?.length || 0) === 4) ? r.seat % 2 : null,
    sessionWins: state?.session?.wins?.[r.seat] || 0,
  }));
  return {
    code: room.code, game: room.game, league: room.league, mode: room.mode,
    status: room.status, seat, isHost: room.host_id === playerId,
    hostName: playerName(room.host_id), guestName: playerName(room.guest_id),
    players, playerCount: players.filter((pl) => !pl.left).length,
    maxPlayers: maxPlayersFor(room.game),
    winPoints: engine.LEAGUES[room.league] || 30,
    expiresAt: room.created_at + ROOM_TTL_MS,
    state: state && seat >= 0 ? engine.viewFor(room.game, state, seat) : null,
    winnerName: room.winner_id ? playerName(room.winner_id) : null,
  };
}
function expireRooms() {
  db.prepare("UPDATE rooms SET status='expired' WHERE status='waiting' AND created_at < ?").run(now() - ROOM_TTL_MS);
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  const data = type.startsWith('application/json') ? JSON.stringify(body) : body;
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(data);
}
function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 100000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); } });
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
function serveStatic(req, res, pathname) {
  // Link de convite: /sala/CODIGO abre o app direto na partida.
  if (pathname === '/' || /^\/sala\/[A-Za-z0-9]{4,8}\/?$/.test(pathname)) {
    return send(res, 200, fs.readFileSync(path.join(PUBLIC_DIR, 'index.html')), MIME['.html']);
  }
  const file = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory())
    return send(res, 404, { error: 'Não encontrado.' });
  send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
}

async function api(req, res, pathname) {
  const body = req.method === 'POST' ? await readBody(req) : {};
  expireRooms();

  if (pathname === '/api/players' && req.method === 'POST') {
    const name = String(body.name || '').trim().slice(0, 24);
    if (name.length < 2) return send(res, 400, { error: 'Escolha um nome com pelo menos 2 letras.' });
    const player = { id: uid(), name, token: crypto.randomBytes(24).toString('hex') };
    db.prepare('INSERT INTO players (id,name,token,created_at) VALUES (?,?,?,?)').run(player.id, name, player.token, now());
    return send(res, 201, { ...player, points: 100, wins: 0, losses: 0, draws: 0 });
  }

  const me = getPlayer(req);
  if (!me) return send(res, 401, { error: 'Sua sessão expirou. Vamos restaurar seu perfil.', code: 'invalid_token' });

  if (pathname === '/api/me') {
    const p = db.prepare('SELECT id,name,points,wins,losses,draws FROM players WHERE id=?').get(me.id);
    return send(res, 200, p);
  }
  if (pathname === '/api/ranking') {
    const rows = db.prepare('SELECT name,points,wins,losses,draws FROM players ORDER BY points DESC LIMIT 50').all();
    return send(res, 200, { ranking: rows });
  }
  if (pathname === '/api/history') {
    const rows = db.prepare(`SELECT room_code AS code, game, league, round, winner_id, opponent, created_at
      FROM round_results WHERE player_id=? ORDER BY created_at DESC, id DESC LIMIT 30`).all(me.id);
    return send(res, 200, { history: rows.map((r) => ({
      code: r.code, game: r.game, league: r.league, round: r.round,
      opponent: r.opponent || '—',
      result: r.winner_id === me.id ? 'vitória' : r.winner_id ? 'derrota' : 'empate',
      at: r.created_at,
    })) });
  }
  if (pathname === '/api/rooms' && req.method === 'GET') {
    const rows = db.prepare("SELECT code,game,league,host_id,created_at FROM rooms WHERE status='waiting' AND mode='online' ORDER BY created_at DESC LIMIT 30").all();
    return send(res, 200, { rooms: rows.map((r) => {
      const count = isMulti(r.game)
        ? db.prepare('SELECT COUNT(*) AS n FROM room_players WHERE room_code=? AND left=0').get(r.code).n : 1;
      return { code: r.code, game: r.game, league: r.league, hostName: playerName(r.host_id),
        playerCount: count, maxPlayers: maxPlayersFor(r.game) };
    }) });
  }
  if (pathname === '/api/rooms' && req.method === 'POST') {
    const game = body.game, league = body.league || 'Bronze';
    let mode = body.mode || 'online';
    if (isSolo(game)) mode = 'bot'; // blackjack (banca) e paciência são solo
    if (!engine.GAMES.includes(game)) return send(res, 400, { error: 'Jogo inválido.' });
    if (!engine.LEAGUES[league]) return send(res, 400, { error: 'Liga inválida.' });
    if (!['online', 'bot', 'quick'].includes(mode)) return send(res, 400, { error: 'Modo inválido.' });

    if (mode === 'quick' && isMulti(game)) {
      // Jogo rápido de bingo/ludo/dominó: entra numa sala aberta que ainda não começou.
      const waiting = db.prepare(`SELECT * FROM rooms WHERE status='waiting' AND mode='online' AND game=? AND league=? ORDER BY created_at ASC`).all(game, league)
        .find((r) => seatOf(r, me.id) < 0
          && db.prepare('SELECT COUNT(*) AS n FROM room_players WHERE room_code=? AND left=0').get(r.code).n < maxPlayersFor(game));
      if (waiting) {
        addRoomPlayer(waiting, me.id);
        if (!waiting.guest_id) waiting.guest_id = me.id;
        waiting.created_at = now(); // entrada nova renova o prazo da sala
        saveRoom(waiting);
        return send(res, 200, roomView(waiting, me.id));
      }
    } else if (mode === 'quick') {
      const waiting = db.prepare(`SELECT * FROM rooms WHERE status='waiting' AND mode='online' AND game=? AND league=? AND host_id<>? ORDER BY created_at ASC LIMIT 1`)
        .get(game, league, me.id);
      if (waiting) {
        waiting.guest_id = me.id; waiting.guest_seen = now(); waiting.status = 'playing';
        waiting.state = JSON.stringify(newRoundState(waiting, 1));
        saveRoom(waiting);
        return send(res, 200, roomView(waiting, me.id));
      }
    }
    let code;
    do { code = roomCode(); } while (getRoom(code));
    const room = {
      code, game, league, mode: mode === 'quick' ? 'online' : mode,
      status: mode === 'bot' ? 'playing' : 'waiting',
      host_id: me.id, guest_id: mode === 'bot' && !isSolo(game) ? 'BOT' : null,
      state: mode === 'bot' ? JSON.stringify(newRoundState({ game, code }, 1, null, null,
        game === 'bingo' || game === 'domino' || game === 'escopa' ? [me.id, 'BOT']
        : isSolo(game) ? [me.id]
        : isMulti(game) ? [me.id, 'BOT', 'BOT2', 'BOT3'] // mesa de 4 com computadores
        : null)) : null,
      winner_id: null, points_awarded: 0,
      created_at: now(), updated_at: now(), host_seen: now(), guest_seen: mode === 'bot' ? now() : null,
    };
    db.prepare(`INSERT INTO rooms (code,game,league,mode,status,host_id,guest_id,state,winner_id,points_awarded,created_at,updated_at,host_seen,guest_seen)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(room.code, room.game, room.league, room.mode, room.status, room.host_id, room.guest_id, room.state,
        room.winner_id, room.points_awarded, room.created_at, room.updated_at, room.host_seen, room.guest_seen);
    if (isMulti(game)) {
      addRoomPlayer(room, me.id);
      if (mode === 'bot' && ['bingo', 'domino', 'escopa'].includes(game)) addRoomPlayer(room, 'BOT');
      else if (mode === 'bot' && isMulti(game)) ['BOT', 'BOT2', 'BOT3'].forEach((id) => addRoomPlayer(room, id));
    }
    if (mode === 'bot') { runBot(room); saveRoom(room); }
    return send(res, 201, roomView(room, me.id));
  }

  const m = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,8})(?:\/(join|move|resign|claim-abandon|rematch|start))?$/);
  if (m) {
    const room = getRoom(m[1]);
    if (!room) return send(res, 404, { error: 'Sala não encontrada. Confira o código do convite.' });
    const action = m[2];
    const seat = seatOf(room, me.id);

    if (!action && req.method === 'GET') {
      if (seat === 0) room.host_seen = now();
      if (seat === 1) room.guest_seen = now();
      if (seat >= 0) { expireRematch(room); advanceRematch(room); tickBingo(room); tickLudo(room); saveRoom(room); }
      return send(res, 200, roomView(room, me.id));
    }
    if (action === 'join' && req.method === 'POST') {
      if (seat >= 0) { expireRematch(room); advanceRematch(room); tickBingo(room); tickLudo(room); return send(res, 200, roomView(room, me.id)); } // reconexão
      if (room.status === 'expired') return send(res, 410, { error: 'Este convite expirou. Peça uma sala nova.' });
      if (isMulti(room.game)) {
        if (room.status !== 'waiting')
          return send(res, 409, { error: `Este jogo já começou. Peça uma sala nova ou entre numa sala aberta.` });
        const count = roomPlayers(room).filter((r) => !r.left).length;
        if (count >= maxPlayersFor(room.game))
          return send(res, 409, { error: `Sala cheia (${maxPlayersFor(room.game)}/${maxPlayersFor(room.game)}).` });
        addRoomPlayer(room, me.id);
        if (!room.guest_id) room.guest_id = me.id;
        room.created_at = now(); // entrada nova renova o prazo da sala
        saveRoom(room);
        return send(res, 200, roomView(room, me.id));
      }
      if (room.status !== 'waiting') return send(res, 409, { error: 'Esta sala já está cheia ou a partida já começou.' });
      if (room.host_id === me.id) return send(res, 400, { error: 'Você já é o dono desta sala.' });
      room.guest_id = me.id; room.guest_seen = now(); room.status = 'playing';
      room.state = JSON.stringify(newRoundState(room, 1));
      saveRoom(room);
      return send(res, 200, roomView(room, me.id));
    }
    if (action === 'start' && req.method === 'POST') {
      const label = { ludo: 'ludo', domino: 'dominó', bingo: 'bingo', truco: 'truco', pife: 'pife' }[room.game] || 'jogo';
      if (!isMulti(room.game)) return send(res, 400, { error: 'Este jogo não precisa do anfitrião começar.' });
      if (seat < 0) return send(res, 403, { error: 'Você não está nesta sala.' });
      if (room.host_id !== me.id) return send(res, 403, { error: `Só o anfitrião pode começar o ${label}.` });
      if (room.status !== 'waiting') return send(res, 409, { error: `Este ${label} já começou.` });
      const ids = roomPlayers(room).filter((r) => !r.left).map((r) => r.player_id);
      // Dominó em dupla (2x2) precisa de 4: o computador completa a mesa.
      const teamMode = room.game === 'domino' && !!body.teamMode;
      // Mesa de 4 obrigatória (duplas/copas) e escopa com 3: computador completa.
      const fillBots = !!body.fillBots || teamMode || REQUIRED_FOUR.includes(room.game)
        || (room.game === 'escopa' && ids.length === 3);
      const fillTarget = REQUIRED_FOUR.includes(room.game) || room.game === 'escopa' ? 4
        : Math.min(4, maxPlayersFor(room.game)); // completar até 4 (poker/cacheta podem ter até 6 humanos)
      if (ids.length < 2 && !(fillBots && room.game !== 'bingo'))
        return send(res, 400, { error: `Chame pelo menos mais 1 jogador para começar o ${label}.` });
      if (room.game !== 'bingo' && fillBots) {
        let botNo = 1;
        while (ids.length < fillTarget) {
          const botId = botNo === 1 ? 'BOT' : `BOT${botNo}`;
          botNo++;
          if (!ids.includes(botId)) ids.push(botId);
        }
      }
      ids.forEach((id) => addRoomPlayer(room, id));
      ids.forEach((id, i) => db.prepare('UPDATE room_players SET seat=? WHERE room_code=? AND player_id=?')
        .run(i + 100, room.code, id));
      ids.forEach((id, i) => db.prepare('UPDATE room_players SET seat=? WHERE room_code=? AND player_id=?')
        .run(i, room.code, id));
      room.status = 'playing';
      const started = newRoundState(room, 1, null, null, ids, { teamMode });
      started.message = TEAM_CARD_GAMES.includes(room.game)
        ? `Começou! ${playerName(ids[0])} + ${playerName(ids[2])} contra ${playerName(ids[1])} + ${playerName(ids[3])}. ${started.message || ''}`
        : CARD_GAMES.includes(room.game)
        ? `Começou com ${ids.length} jogadores! ${started.message || ''}`
        : room.game === 'ludo'
        ? `Ludo começou com ${ids.length} jogadores! ${playerName(ids[0])} (vermelho) rola o dado.`
        : room.game === 'domino'
        ? (teamMode
          ? `Dominó em dupla começou! ${playerName(ids[0])} + ${playerName(ids[2])} contra ${playerName(ids[1])} + ${playerName(ids[3])}.`
          : `Dominó começou com ${ids.length} jogadores! ${playerName(ids[0])} joga a primeira pedra.`)
        : `Bingo começou com ${ids.length} jogadores! A bolinha sorteia sozinha.`;
      room.state = JSON.stringify(started);
      saveRoom(room);
      runBot(room);
      saveRoom(room);
      return send(res, 200, roomView(room, me.id));
    }
    if (seat < 0) return send(res, 403, { error: 'Você não está nesta partida.' });
    expireRematch(room);

    if (action === 'rematch' && req.method === 'POST') {
      // Botão "Jogar novamente" na tela de resultado, sem sair da sala.
      if (room.status !== 'playing')
        return send(res, 200, roomView(room, me.id)); // sessão já encerrada/expirada: mostra o resultado
      const state = JSON.parse(room.state);
      if (!state.finished)
        return send(res, 409, { error: 'A revanche só pode ser pedida quando a rodada termina.' });
      if (state.draw) {
        // Empate: começa já (a automática também chegaria em ~4s).
        advanceRematch(room, true);
        return send(res, 200, roomView(room, me.id));
      }
      if (!state.rematch || state.rematch.expired || state.rematch.declinedBy !== null)
        return send(res, 200, roomView(room, me.id));
      if (isMulti(room.game)) {
        // Regra simples p/ vários jogadores: o anfitrião aperta
        // "Jogar novamente" e a nova rodada começa na mesma sala.
        state.rematch.accepts[seat] = true;
        if (room.host_id === me.id) state.rematch.hostAccepted = true;
        room.state = JSON.stringify(state);
        saveRoom(room);
        advanceRematch(room);
        return send(res, 200, roomView(room, me.id));
      }
      state.rematch.accepts[seat] = true;
      room.state = JSON.stringify(state);
      saveRoom(room);
      // Online: só começa quando o outro também aceitar. Bot já aceitou.
      advanceRematch(room);
      return send(res, 200, roomView(room, me.id));
    }
    if (room.status !== 'playing' && action !== 'resign')
      return send(res, 409, { error: 'A partida não está em andamento.' });

    if (action === 'move' && req.method === 'POST') {
      advanceRematch(room);
      tickBingo(room);
      tickLudo(room);
      const state = JSON.parse(room.state);
      const mv = body.move || {};
      if (room.game === 'bingo' && ['pause', 'resume', 'speed'].includes(mv.action)) {
        if (state.finished) return send(res, 409, { error: 'A rodada acabou.' });
        if (room.host_id !== me.id) return send(res, 403, { error: 'Só o anfitrião controla o sorteio.' });
        if (mv.action === 'pause') { state.paused = true; state.message = 'Sorteio pausado pelo anfitrião.'; }
        if (mv.action === 'resume') {
          state.paused = false;
          state.nextDrawAt = now() + (state.drawIntervalMs || BINGO_DRAW_MS);
          state.message = 'Sorteio continuando...';
        }
        if (mv.action === 'speed') {
          const speeds = { devagar: 3000, normal: BINGO_DRAW_MS, rapido: 1200 };
          if (!speeds[mv.speed]) return send(res, 400, { error: 'Velocidade inválida.' });
          state.drawIntervalMs = speeds[mv.speed];
          if (!state.paused) state.nextDrawAt = Math.min(state.nextDrawAt || Infinity, now() + state.drawIntervalMs);
          state.message = `Velocidade do sorteio: ${mv.speed}.`;
        }
        room.state = JSON.stringify(state);
        saveRoom(room);
        return send(res, 200, roomView(room, me.id));
      }
      if (state.finished)
        return send(res, 409, { error: state.draw
          ? 'Rodada empatada! A próxima rodada já vai começar.'
          : 'A rodada acabou. Aperte "Jogar novamente" para a revanche na mesma partida.' });
      const err = engine.applyMove(room.game, state, seat, body.move || {});
      if (err) return send(res, 400, { error: err });
      room.state = JSON.stringify(state);
      if (state.finished) finishRound(room, state);
      saveRoom(room);
      runBot(room);
      saveRoom(room);
      return send(res, 200, roomView(room, me.id));
    }
    if (action === 'resign' && req.method === 'POST') {
      if (isMulti(room.game) && room.mode === 'online') {
        if (room.status === 'waiting') {
          if (room.host_id === me.id) {
            room.status = 'finished'; saveRoom(room); // anfitrião cancelou a sala
          } else {
            db.prepare('DELETE FROM room_players WHERE room_code=? AND player_id=?').run(room.code, me.id);
            saveRoom(room);
          }
          return send(res, 200, roomView(room, me.id));
        }
        if (room.status !== 'playing') return send(res, 200, roomView(room, me.id));
        const st = JSON.parse(room.state);
        if (st.active) st.active[seat] = false;
        db.prepare('UPDATE room_players SET left=1 WHERE room_code=? AND player_id=?').run(room.code, me.id);
        const remaining = (st.playerIds || []).map((id, i) => ({ id, i }))
          .filter((x) => !st.active || st.active[x.i] !== false);
        if (!st.finished && remaining.length === 1) {
          st.finished = true; st.draw = false; st.winner = remaining[0].i;
          st.message = 'Os outros jogadores saíram. Vitória de quem ficou!';
          room.state = JSON.stringify(st);
          finishRound(room, st, 'finished', false); saveRoom(room);
          return send(res, 200, roomView(room, me.id));
        }
        if (room.host_id === me.id) {
          const nextHost = remaining.find((x) => !isBotId(x.id));
          if (nextHost) room.host_id = nextHost.id; // próximo jogador vira anfitrião
        }
        if (st.finished && remaining.length < 2) {
          delete st.rematchAt;
          if (st.rematch) st.rematch.declinedBy = seat;
          room.status = 'finished';
        }
        // Ludo: se era a vez de quem saiu, passa para o próximo jogador ativo.
        if (room.game === 'ludo' && !st.finished && st.turn === seat) {
          st.turn = engine.ludo.nextActive(st, seat);
          st.dice = null; st.phase = 'roll'; st.sixes = 0;
        }
        if (room.game === 'domino' && !st.finished && st.turn === seat)
          st.turn = engine.domino.nextActive(st, seat);
        // Cartas: quem saiu é substituído pelo computador (a mesa não trava).
        st.message = `${playerName(me.id)} saiu${CARD_GAMES.includes(room.game) ? ' e o computador assumiu o lugar dele(a)' : ''}.`;
        room.state = JSON.stringify(st);
        saveRoom(room);
        runBot(room); // se a vez caiu num computador, ele joga
        saveRoom(room);
        return send(res, 200, roomView(room, me.id));
      }
      if (room.status !== 'playing')
        return send(res, 200, roomView(room, me.id)); // sessão já encerrada: só mostra o resultado
      const state = JSON.parse(room.state);
      if (room.game === 'ludo' && room.mode === 'bot' && !state.finished) {
        // Desistiu contra os computadores: vence o computador mais adiantado
        // e a revanche continua na mesma sala com todo mundo de volta.
        const bots = state.pawns.map((pawns, i) => i).filter((i) => i !== seat);
        state.winner = bots.sort((a, b) =>
          state.pawns[b].reduce((x, y) => x + Math.max(0, y), 0)
          - state.pawns[a].reduce((x, y) => x + Math.max(0, y), 0))[0];
        state.finished = true; state.draw = false;
        state.finishOrder = [state.winner, ...state.pawns.map((_, i) => i).filter((i) => i !== state.winner)];
        state.message = 'Você desistiu. Vitória do computador.';
        room.state = JSON.stringify(state);
        finishRound(room, state); saveRoom(room);
        return send(res, 200, roomView(room, me.id));
      }
      if (state.finished) {
        // Saiu entre rodadas (empate ou aguardando revanche): encerra a
        // sessão sem pontos extras — a rodada já foi registrada.
        delete state.rematchAt;
        if (state.rematch) state.rematch.declinedBy = seat;
        state.message = 'Um jogador saiu entre as rodadas. Sessão encerrada.';
        room.state = JSON.stringify(state); room.status = 'finished';
        saveRoom(room);
        return send(res, 200, roomView(room, me.id));
      }
      state.finished = true; state.draw = false; state.winner = 1 - seat; state.message = 'Adversário desistiu.';
      room.state = JSON.stringify(state);
      finishRound(room, state); saveRoom(room);
      return send(res, 200, roomView(room, me.id));
    }
    if (action === 'claim-abandon' && req.method === 'POST') {
      if (isMulti(room.game)) return send(res, 400, { error: 'Com vários jogadores não há vitória por abandono: quem sair, sai da sala e o jogo continua.' });
      if (room.mode === 'bot') return send(res, 400, { error: 'Contra o computador não há abandono.' });
      const oppSeen = seat === 0 ? room.guest_seen : room.host_seen;
      if (now() - (oppSeen || 0) < ABANDON_MS)
        return send(res, 400, { error: 'O adversário ainda está conectado. Aguarde 90 segundos sem sinal.' });
      const state = JSON.parse(room.state);
      if (state.finished) {
        delete state.rematchAt;
        if (state.rematch) state.rematch.declinedBy = 1 - seat;
        state.message = 'O adversário saiu entre as rodadas. Sessão encerrada.';
        room.state = JSON.stringify(state); room.status = 'abandoned';
        saveRoom(room);
        return send(res, 200, roomView(room, me.id));
      }
      state.finished = true; state.draw = false; state.winner = seat; state.message = 'Vitória por abandono do adversário.';
      room.state = JSON.stringify(state);
      // Adversário sumiu: sem revanche nesta sala.
      finishRound(room, state, 'abandoned', false); saveRoom(room);
      return send(res, 200, roomView(room, me.id));
    }
  }
  return send(res, 404, { error: 'Rota não encontrada.' });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url.pathname).catch((e) => { console.error(e); send(res, 500, { error: 'Erro interno do servidor.' }); });
  } else {
    serveStatic(req, res, url.pathname);
  }
});
if (require.main === module) {
  server.listen(PORT, () => console.log(`Arena dos Jogos no ar em http://localhost:${PORT}`));
}
module.exports = { server, db };
