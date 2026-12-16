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
  db.prepare(`UPDATE rooms SET status=?, guest_id=?, state=?, winner_id=?, points_awarded=?, updated_at=?, host_seen=?, guest_seen=? WHERE code=?`)
    .run(room.status, room.guest_id, room.state, room.winner_id, room.points_awarded, room.updated_at, room.host_seen, room.guest_seen, room.code);
}
function playerName(id) {
  if (!id) return null;
  if (id === 'BOT') return 'Computador';
  const p = db.prepare('SELECT name FROM players WHERE id = ?').get(id);
  return p ? p.name : 'Jogador';
}
function seatOf(room, playerId) {
  if (room.host_id === playerId) return 0;
  if (room.guest_id === playerId) return 1;
  return -1;
}
function awardPoints(room, state) {
  if (room.points_awarded || !state.finished) return;
  room.points_awarded = 1;
  const winPts = engine.LEAGUES[room.league] || 30;
  const seats = [room.host_id, room.guest_id];
  seats.forEach((id, seat) => {
    if (!id || id === 'BOT') return;
    let pts = 5; // participação
    let col = 'losses';
    if (state.draw) { pts = 10; col = 'draws'; }
    else if (state.winner === seat) { pts = winPts; col = 'wins'; }
    db.prepare(`UPDATE players SET points = points + ?, ${col} = ${col} + 1 WHERE id = ?`).run(pts, id);
  });
  room.winner_id = state.draw ? null : seats[state.winner];
}
function runBot(room) {
  if (room.mode !== 'bot' || room.status !== 'playing') return;
  const state = JSON.parse(room.state);
  let guard = 0;
  while (engine.botShouldAct(room.game, state, 1) && guard++ < 40) {
    const mv = engine.botMove(room.game, state, 1);
    if (!mv) break;
    const err = engine.applyMove(room.game, state, 1, mv);
    if (err) break;
    if (room.game === 'bingo') break; // um passo por vez no bingo
  }
  room.state = JSON.stringify(state);
  if (state.finished) { room.status = 'finished'; awardPoints(room, state); }
}
function roomView(room, playerId) {
  const seat = seatOf(room, playerId);
  const state = room.state ? JSON.parse(room.state) : null;
  return {
    code: room.code, game: room.game, league: room.league, mode: room.mode,
    status: room.status, seat,
    hostName: playerName(room.host_id), guestName: playerName(room.guest_id),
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
  if (!me) return send(res, 401, { error: 'Crie seu perfil de jogador primeiro.' });

  if (pathname === '/api/me') {
    const p = db.prepare('SELECT id,name,points,wins,losses,draws FROM players WHERE id=?').get(me.id);
    return send(res, 200, p);
  }
  if (pathname === '/api/ranking') {
    const rows = db.prepare('SELECT name,points,wins,losses,draws FROM players ORDER BY points DESC LIMIT 50').all();
    return send(res, 200, { ranking: rows });
  }
  if (pathname === '/api/history') {
    const rows = db.prepare(`SELECT code,game,league,status,winner_id,host_id,guest_id,updated_at FROM rooms
      WHERE (host_id=? OR guest_id=?) AND status IN ('finished','abandoned') ORDER BY updated_at DESC LIMIT 30`).all(me.id, me.id);
    return send(res, 200, { history: rows.map((r) => ({
      code: r.code, game: r.game, league: r.league, status: r.status,
      opponent: playerName(r.host_id === me.id ? r.guest_id : r.host_id),
      result: r.winner_id === me.id ? 'vitória' : r.winner_id ? 'derrota' : 'empate',
      at: r.updated_at,
    })) });
  }
  if (pathname === '/api/rooms' && req.method === 'GET') {
    const rows = db.prepare("SELECT code,game,league,host_id,created_at FROM rooms WHERE status='waiting' AND mode='online' ORDER BY created_at DESC LIMIT 30").all();
    return send(res, 200, { rooms: rows.map((r) => ({ code: r.code, game: r.game, league: r.league, hostName: playerName(r.host_id) })) });
  }
  if (pathname === '/api/rooms' && req.method === 'POST') {
    const game = body.game, league = body.league || 'Bronze', mode = body.mode || 'online';
    if (!engine.GAMES.includes(game)) return send(res, 400, { error: 'Jogo inválido.' });
    if (!engine.LEAGUES[league]) return send(res, 400, { error: 'Liga inválida.' });
    if (!['online', 'bot', 'quick'].includes(mode)) return send(res, 400, { error: 'Modo inválido.' });

    if (mode === 'quick') {
      const waiting = db.prepare(`SELECT * FROM rooms WHERE status='waiting' AND mode='online' AND game=? AND league=? AND host_id<>? ORDER BY created_at ASC LIMIT 1`)
        .get(game, league, me.id);
      if (waiting) {
        waiting.guest_id = me.id; waiting.guest_seen = now(); waiting.status = 'playing';
        waiting.state = JSON.stringify(engine.createGame(game));
        saveRoom(waiting);
        return send(res, 200, roomView(waiting, me.id));
      }
    }
    let code;
    do { code = roomCode(); } while (getRoom(code));
    const room = {
      code, game, league, mode: mode === 'quick' ? 'online' : mode,
      status: mode === 'bot' ? 'playing' : 'waiting',
      host_id: me.id, guest_id: mode === 'bot' ? 'BOT' : null,
      state: mode === 'bot' ? JSON.stringify(engine.createGame(game)) : null,
      winner_id: null, points_awarded: 0,
      created_at: now(), updated_at: now(), host_seen: now(), guest_seen: mode === 'bot' ? now() : null,
    };
    db.prepare(`INSERT INTO rooms (code,game,league,mode,status,host_id,guest_id,state,winner_id,points_awarded,created_at,updated_at,host_seen,guest_seen)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(room.code, room.game, room.league, room.mode, room.status, room.host_id, room.guest_id, room.state,
        room.winner_id, room.points_awarded, room.created_at, room.updated_at, room.host_seen, room.guest_seen);
    return send(res, 201, roomView(room, me.id));
  }

  const m = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,8})(?:\/(join|move|resign|claim-abandon))?$/);
  if (m) {
    const room = getRoom(m[1]);
    if (!room) return send(res, 404, { error: 'Sala não encontrada. Confira o código do convite.' });
    const action = m[2];
    const seat = seatOf(room, me.id);

    if (!action && req.method === 'GET') {
      if (seat === 0) room.host_seen = now();
      if (seat === 1) room.guest_seen = now();
      if (seat >= 0) saveRoom(room);
      return send(res, 200, roomView(room, me.id));
    }
    if (action === 'join' && req.method === 'POST') {
      if (seat >= 0) return send(res, 200, roomView(room, me.id)); // reconexão
      if (room.status === 'expired') return send(res, 410, { error: 'Este convite expirou. Peça uma sala nova.' });
      if (room.status !== 'waiting') return send(res, 409, { error: 'Esta sala já está cheia ou a partida já começou.' });
      if (room.host_id === me.id) return send(res, 400, { error: 'Você já é o dono desta sala.' });
      room.guest_id = me.id; room.guest_seen = now(); room.status = 'playing';
      room.state = JSON.stringify(engine.createGame(room.game));
      saveRoom(room);
      return send(res, 200, roomView(room, me.id));
    }
    if (seat < 0) return send(res, 403, { error: 'Você não está nesta partida.' });
    if (room.status !== 'playing') return send(res, 409, { error: 'A partida não está em andamento.' });

    if (action === 'move' && req.method === 'POST') {
      const state = JSON.parse(room.state);
      const err = engine.applyMove(room.game, state, seat, body.move || {});
      if (err) return send(res, 400, { error: err });
      room.state = JSON.stringify(state);
      if (state.finished) { room.status = 'finished'; awardPoints(room, state); }
      saveRoom(room);
      runBot(room);
      saveRoom(room);
      return send(res, 200, roomView(room, me.id));
    }
    if (action === 'resign' && req.method === 'POST') {
      const state = JSON.parse(room.state);
      state.finished = true; state.winner = 1 - seat; state.message = 'Adversário desistiu.';
      room.state = JSON.stringify(state); room.status = 'finished';
      awardPoints(room, state); saveRoom(room);
      return send(res, 200, roomView(room, me.id));
    }
    if (action === 'claim-abandon' && req.method === 'POST') {
      if (room.mode === 'bot') return send(res, 400, { error: 'Contra o computador não há abandono.' });
      const oppSeen = seat === 0 ? room.guest_seen : room.host_seen;
      if (now() - (oppSeen || 0) < ABANDON_MS)
        return send(res, 400, { error: 'O adversário ainda está conectado. Aguarde 90 segundos sem sinal.' });
      const state = JSON.parse(room.state);
      state.finished = true; state.winner = seat; state.message = 'Vitória por abandono do adversário.';
      room.state = JSON.stringify(state); room.status = 'abandoned';
      awardPoints(room, state); saveRoom(room);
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
