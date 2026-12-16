// Arena dos Jogos — cliente web público. Grátis, valendo pontos.
'use strict';
const $app = document.getElementById('app');
const GAMES = {
  velha: { name: 'Jogo da Velha', icon: '❌⭕' },
  damas: { name: 'Damas', icon: '⚫⚪' },
  domino: { name: 'Dominó', icon: '🁢' },
  xadrez: { name: 'Xadrez', icon: '♞' },
  ludo: { name: 'Ludo', icon: '🎲' },
  bingo: { name: 'Bingo', icon: '🎱' },
};
const LEAGUES = { Bronze: 30, Prata: 50, Ouro: 100, Diamante: 200, VIP: 500 };

let me = null;
try { me = JSON.parse(localStorage.getItem('arena_me') || 'null'); } catch { me = null; }
if (!me || !me.token || !me.name) me = null;
let pendingAction = null; // ação de jogar aguardando o nome do jogador
let recoveringProfile = null; // evita recuperar a sessão duas vezes ao mesmo tempo
let screen = 'home';
let selGame = 'velha';
let selLeague = 'Bronze';
let room = null;
let pollTimer = null;
let selFrom = null;
let selTile = null;
let bingoAutoMark = true; // marcação automática da cartela (dá pra desligar e marcar na mão)
let bingoManual = new Set();
let bingoManualKey = null;
let pendingCode = (location.pathname.match(/^\/sala\/([A-Za-z0-9]{4,8})/) || [])[1]?.toUpperCase() || null;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3200);
}
function saveMe() {
  try {
    localStorage.setItem('arena_me', JSON.stringify(me));
    if (me?.name) localStorage.setItem('arena_name', me.name);
  } catch { /* navegador sem armazenamento: a sessão vale enquanto a página estiver aberta */ }
}
async function rawApi(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(me ? { 'x-token': me.token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Algo deu errado. Tente de novo.');
    err.status = res.status; err.code = data.code || null;
    throw err;
  }
  return data;
}
// O banco do plano gratuito pode resetar quando o serviço reinicia: o token
// salvo deixa de existir no servidor. Em vez de mandar criar conta de novo,
// recriamos o perfil automaticamente com o mesmo nome e repetimos a ação.
async function recoverProfile() {
  if (recoveringProfile) return recoveringProfile;
  const name = (me?.name || localStorage.getItem('arena_name') || '').trim();
  if (name.length < 2) return false;
  recoveringProfile = (async () => {
    try {
      me = await rawApi('/api/players', { method: 'POST', body: { name } });
      saveMe();
      toast(`Bem-vindo de volta, ${me.name}! Sua sessão foi restaurada.`);
      return true;
    } catch { return false; }
    finally { recoveringProfile = null; }
  })();
  return recoveringProfile;
}
async function api(path, opts = {}) {
  try {
    return await rawApi(path, opts);
  } catch (e) {
    const invalidToken = e.status === 401 && path !== '/api/players';
    if (invalidToken && await recoverProfile()) return rawApi(path, opts);
    throw e;
  }
}
// Sem perfil: abre o formulário de nome na hora e, depois de criar,
// continua exatamente a ação que o jogador pediu (jogar, criar sala...).
function ensureProfile(action) {
  if (me) return true;
  pendingAction = action || null;
  renderProfile();
  setTimeout(() => document.getElementById('name')?.focus(), 50);
  return false;
}
function nav(active) {
  const item = (id, icon, label) => `<button class="${active === id ? 'sel' : ''}" onclick="go('${id}')"><span class="ic">${icon}</span>${label}</button>`;
  return `<div class="bottomnav"><div class="inner">${item('home','🏠','Início')}${item('lobby','🎮','Jogos')}${item('ranking','🏆','Ranking')}${item('history','🕘','Histórico')}</div></div>`;
}
window.go = (s) => { stopPoll(); screen = s; room = null; selFrom = selTile = null; history.replaceState(null, '', '/'); render(); };
function stopPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }

// ------------------------------------------------------------------ perfil
function renderProfile() {
  $app.innerHTML = `
    <div class="center" style="padding-top:36px">
      <div class="logo-crown">👑</div>
      <div class="logo-title">ARENA DOS JOGOS</div>
      <div class="slogan">Jogue. Vença. Suba no ranking!</div>
    </div>
    <div class="card">
      <h3 class="center">${pendingCode ? 'Você foi convidado para uma partida! 🎉' : 'Como você quer ser chamado?'}</h3>
      <p class="muted center">${pendingCode ? 'Escolha seu nome de jogador e caia direto na partida.' : pendingAction ? 'Só falta seu nome de jogador — depois disso, sua partida começa direto, sem voltar ao menu.' : 'Escolha um nome de jogador para começar. Sem senha, sem cadastro chato.'}</p>
      <input type="text" id="name" maxlength="24" placeholder="Seu nome de jogador" autocomplete="nickname" value="${esc(localStorage.getItem('arena_name') || '')}">
      <div class="mt"><button class="btn" onclick="createProfile()">${pendingCode ? 'Entrar na partida' : pendingAction ? 'Salvar nome e jogar' : 'Entrar na Arena'}</button></div>
      <p class="muted center" style="font-size:.88rem">🛡️ Jogo gratuito e transparente, valendo pontos.</p>
    </div>`;
  document.getElementById('name').addEventListener('keydown', (e) => { if (e.key === 'Enter') createProfile(); });
}
window.createProfile = async () => {
  const name = document.getElementById('name').value.trim();
  if (name.length < 2) return toast('Escolha um nome com pelo menos 2 letras.');
  try {
    me = await rawApi('/api/players', { method: 'POST', body: { name } });
    saveMe();
    if (pendingCode) { const code = pendingCode; pendingCode = null; pendingAction = null; await joinRoom(code); }
    else if (pendingAction) { const action = pendingAction; pendingAction = null; await action(); }
    else render();
  } catch (e) { toast(e.message); }
};
async function refreshMe() {
  if (!me) return;
  try { const p = await api('/api/me'); me = { ...me, ...p }; saveMe(); }
  catch { /* sem rede agora: mantém o perfil salvo e tenta de novo depois */ }
}

// ------------------------------------------------------------------ início
async function renderHome() {
  await refreshMe();
  $app.innerHTML = `
    <div class="topbar">
      <div style="display:flex;gap:12px;align-items:center">
        <div class="avatar">${esc(me.name[0].toUpperCase())}</div>
        <div><strong>${esc(me.name)}</strong><br><span class="green" style="font-weight:900">${me.points} pontos</span>
        <br><span class="muted" style="font-size:.85rem">${me.wins}V · ${me.draws}E · ${me.losses}D</span></div>
      </div>
      <div style="font-size:34px">👑</div>
    </div>
    <div class="banner mt">
      <div class="trophy">🏆</div>
      <div style="flex:1"><strong style="font-size:1.12rem">Sua próxima vitória pode ser agora!</strong>
      <div class="mt"><button class="btn-gold btn-sm" onclick="go('lobby')">Jogar Agora</button></div></div>
    </div>
    <h3 class="mt">Jogos Disponíveis</h3>
    <div class="games">
      ${Object.entries(GAMES).map(([id, g]) => `
        <button class="game-card" onclick="pickGame('${id}')">
          <div class="icon">${g.icon}</div><strong>${g.name}</strong>
        </button>`).join('')}
    </div>
    <div class="card">
      <h3>🎟️ Tem um código de convite?</h3>
      <div class="row">
        <input type="text" id="joinCode" maxlength="6" placeholder="CÓDIGO" style="text-transform:uppercase;letter-spacing:.3em">
        <button class="btn" style="flex:.6" onclick="joinByCode()">Entrar</button>
      </div>
    </div>
    ${nav('home')}`;
}
window.pickGame = (g) => { selGame = g; screen = 'lobby'; render(); };
window.joinByCode = () => {
  const code = document.getElementById('joinCode').value.trim().toUpperCase();
  if (code.length < 4) return toast('Digite o código da sala.');
  if (!ensureProfile(() => joinRoom(code))) return;
  joinRoom(code);
};

// ------------------------------------------------------------------ lobby
async function renderLobby() {
  let open = [];
  try { open = (await api('/api/rooms')).rooms.filter((r) => r.game === selGame); } catch {}
  $app.innerHTML = `
    <div class="topbar"><h2>${GAMES[selGame].icon} ${GAMES[selGame].name}</h2><div style="font-size:28px">👑</div></div>
    <div class="games" style="grid-template-columns:repeat(3,1fr)">
      ${Object.entries(GAMES).map(([id, g]) => `
        <button class="game-card ${id === selGame ? 'sel' : ''}" style="padding:12px 4px" onclick="pickGame('${id}')">
          <div class="icon" style="font-size:30px">${g.icon}</div><small><strong>${g.name}</strong></small>
        </button>`).join('')}
    </div>
    <h3 class="mt">Liga (pontos da vitória)</h3>
    <div class="leagues">
      ${Object.entries(LEAGUES).map(([name, pts]) => `
        <button class="league ${name === selLeague ? 'sel' : ''}" onclick="selLeague='${name}';render()">${name}<small>${pts} pts</small></button>`).join('')}
    </div>
    <div class="card">
      <button class="btn" onclick="createRoom('quick')">⚡ Jogo Rápido Online</button>
      <p class="muted center" style="font-size:.9rem">${selGame === 'bingo'
        ? 'Você entra numa sala de bingo aberta (até 10 jogadores) ou cria uma e aguarda a galera. A bolinha sorteia sozinha!'
        : 'Procuramos um adversário na mesma liga. Se não houver ninguém, você aguarda na sala.'}</p>
      <button class="btn-outline" onclick="createRoom('online')">${selGame === 'bingo' ? '🔗 Criar sala de bingo e convidar a galera' : '🔗 Criar sala e convidar amigo'}</button>
      <div class="mt"><button class="btn-ghost" style="width:100%" onclick="createRoom('bot')">🤖 Jogar contra o computador</button></div>
    </div>
    <div class="card">
      <h3>Salas abertas de ${GAMES[selGame].name}</h3>
      ${open.length ? open.map((r) => `
        <div class="room-row">
          <div><strong>${esc(r.hostName)}</strong><br><span class="muted">Liga ${r.league} · código ${r.code}${r.game === 'bingo' ? ` · 👥 ${r.playerCount}/${r.maxPlayers} jogadores` : ''}</span></div>
          <button class="btn btn-sm" onclick="joinRoom('${r.code}')">Entrar</button>
        </div>`).join('') : '<p class="muted">Nenhuma sala aberta agora. Crie uma e convide um amigo pelo link!</p>'}
    </div>
    ${nav('lobby')}`;
}
window.createRoom = async (mode) => {
  if (!ensureProfile(() => createRoom(mode))) return;
  try {
    room = await api('/api/rooms', { method: 'POST', body: { game: selGame, league: selLeague, mode } });
    enterRoom();
  } catch (e) { toast(e.message); }
};
async function joinRoom(code) {
  if (!ensureProfile(() => joinRoom(code))) return;
  try {
    room = await api(`/api/rooms/${code}/join`, { method: 'POST', body: {} });
    enterRoom();
  } catch (e) {
    toast(e.message);
    screen = 'home'; history.replaceState(null, '', '/'); render();
  }
}
window.joinRoom = joinRoom;

// ------------------------------------------------------------------ sala/partida
function enterRoom() {
  screen = 'room'; selFrom = selTile = null;
  history.replaceState(null, '', '/sala/' + room.code);
  render();
  stopPoll();
  pollTimer = setInterval(pollRoom, 1200);
}
let lastAwardedKey = null;
async function pollRoom() {
  if (!room || screen !== 'room') return stopPoll();
  try {
    const fresh = await api(`/api/rooms/${room.code}`);
    const changed = JSON.stringify(fresh) !== JSON.stringify(room);
    room = fresh;
    // Empate: pontos já caíram e a contagem da nova rodada anda a cada poll.
    const awardKey = room.state?.finished ? `${room.code}:${room.state.round || 1}` : null;
    if (awardKey && awardKey !== lastAwardedKey) { lastAwardedKey = awardKey; refreshMe(); }
    // Rodada encerrada: re-renderiza a cada poll p/ andar as contagens
    // (nova rodada do empate e prazo de aceite da revanche).
    if (changed || room.state?.finished || room.game === 'bingo') renderRoom(false);
    // Bingo: a bolinha sorteia sozinha no servidor — nada a apertar aqui.
  } catch { /* rede oscilou: tenta no próximo ciclo */ }
}
async function sendMove(move, silent = false) {
  try {
    room = await api(`/api/rooms/${room.code}/move`, { method: 'POST', body: { move } });
    selFrom = selTile = null;
    renderRoom(false);
    if (room.status === 'finished' || room.state?.finished) refreshMe();
  } catch (e) { if (!silent) toast(e.message); }
}
window.sendMove = sendMove;
window.resign = async () => {
  const bingoMulti = room.game === 'bingo' && room.mode === 'online';
  if (!confirm(bingoMulti ? 'Sair desta sala de bingo? O jogo continua para os outros.' : 'Desistir desta partida?')) return;
  try {
    room = await api(`/api/rooms/${room.code}/resign`, { method: 'POST', body: {} });
    refreshMe();
    if (bingoMulti) return go('home');
    renderRoom(false);
  } catch (e) { toast(e.message); }
};
window.rematchNow = async () => {
  try { room = await api(`/api/rooms/${room.code}/rematch`, { method: 'POST', body: {} }); selFrom = selTile = null; renderRoom(false); }
  catch (e) { toast(e.message); }
};
// Sair da sessão avisando o servidor (encerra a revanche pendente p/ o outro).
async function declineSession() {
  if (room?.status === 'playing') {
    try { await api(`/api/rooms/${room.code}/resign`, { method: 'POST', body: {} }); } catch {}
  }
}
window.leaveSession = async () => { await declineSession(); go('home'); };
window.findOpponent = async () => {
  selGame = room.game; selLeague = room.league;
  await declineSession();
  createRoom('quick');
};
window.startBingo = async () => {
  try { room = await api(`/api/rooms/${room.code}/start`, { method: 'POST', body: {} }); renderRoom(false); }
  catch (e) { toast(e.message); }
};
window.bingoControl = (action, speed) => sendMove({ action, speed });
window.toggleBingoMark = () => { bingoAutoMark = !bingoAutoMark; renderRoom(false); };
window.bingoCell = (n) => {
  if (bingoAutoMark || !n) return;
  if (!room.state.drawn.includes(n)) return toast('Essa bola ainda não saiu!');
  if (bingoManual.has(n)) bingoManual.delete(n); else bingoManual.add(n);
  renderRoom(false);
};
window.claimAbandon = async () => {
  try { room = await api(`/api/rooms/${room.code}/claim-abandon`, { method: 'POST', body: {} }); renderRoom(false); refreshMe(); }
  catch (e) { toast(e.message); }
};
window.shareInvite = async () => {
  const url = `${location.origin}/sala/${room.code}`;
  const text = room.game === 'bingo'
    ? `Vem jogar Bingo comigo na Arena dos Jogos! Sala para até 10 jogadores, liga ${room.league} (vitória vale ${room.winPoints} pontos) e a bolinha sorteia sozinha. Abre o link e cai direto na sala: ${url}`
    : `Vem jogar ${GAMES[room.game].name} comigo na Arena dos Jogos! Liga ${room.league} (vitória vale ${room.winPoints} pontos). É só abrir o link que você cai direto na partida: ${url}`;
  if (navigator.share) { try { await navigator.share({ title: 'Arena dos Jogos', text, url }); return; } catch {} }
  try { await navigator.clipboard.writeText(text); toast('Convite copiado! Cole onde quiser.'); }
  catch { prompt('Copie o link do convite:', url); }
};
window.copyCode = async () => {
  try { await navigator.clipboard.writeText(room.code); toast('Código copiado!'); } catch { toast('Código: ' + room.code); }
};

function sessionLine() {
  const s = room.state;
  if (!s) return '';
  const ses = s.session || { wins: [0, 0], draws: 0 };
  const round = s.round || 1;
  if (round <= 1 && !ses.draws && !ses.wins.some((w) => w)) return '';
  if (room.game === 'bingo') {
    const placar = (room.players || []).map((pl) => `${esc(pl.name)} ${ses.wins[pl.seat] || 0}`).join(' · ');
    return `<div class="center muted" style="font-weight:800">
      Rodada ${round} · Placar da sessão: ${placar}
      ${ses.draws ? `· ${ses.draws} empate${ses.draws > 1 ? 's' : ''}` : ''}
    </div>`;
  }
  return `<div class="center muted" style="font-weight:800">
    Rodada ${round} · Placar da sessão: ${esc(room.hostName || '—')} ${ses.wins[0]} × ${ses.wins[1]} ${esc(room.guestName || '—')}
    ${ses.draws ? `· ${ses.draws} empate${ses.draws > 1 ? 's' : ''}` : ''}
  </div>`;
}
function bingoPlayersHeader() {
  const s = room.state;
  const chips = (room.players || []).map((pl) => `
    <div class="player-box" style="padding:8px 4px;${pl.left ? 'opacity:.45' : ''}">
      <div class="avatar" style="margin:0 auto;width:36px;height:36px;font-size:1rem">${esc((pl.name || '?')[0].toUpperCase())}</div>
      <strong style="font-size:.9rem">${esc(pl.name)}</strong>
      ${pl.isHost ? '<br><span class="gold" style="font-size:.78rem;font-weight:900">👑 anfitrião</span>' : ''}
      ${pl.isMe ? '<br><span class="muted" style="font-size:.78rem">(você)</span>' : ''}
      ${pl.left ? '<br><span class="muted" style="font-size:.78rem">saiu</span>' : ''}
      ${s && pl.markedCount !== null && pl.markedCount !== undefined ? `<br><span class="muted" style="font-size:.78rem">${pl.markedCount}/25 marcados</span>` : ''}
    </div>`).join('');
  return `
    <div class="center muted" style="font-weight:900">👥 ${room.playerCount}/${room.maxPlayers} jogadores</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(86px,1fr));gap:8px;margin-top:8px">${chips}</div>
    ${sessionLine()}
    <div class="center mt">
      ${room.status === 'waiting' ? '<span class="turn-pill wait-pill">● Sala de espera do bingo</span>'
        : s?.finished ? ''
        : s?.paused ? '<span class="turn-pill wait-pill">⏸️ Sorteio pausado pelo anfitrião</span>'
        : '<span class="turn-pill">🎱 A bolinha sorteia sozinha!</span>'}
      ${s?.message ? `<div class="gold mt" style="font-weight:800">${esc(s.message)}</div>` : ''}
    </div>`;
}
function playersHeader() {
  if (room.game === 'bingo') return bingoPlayersHeader();
  const s = room.state;
  const myTurn = s && !s.finished && room.game !== 'bingo' && s.turn === room.seat;
  const box = (name, seat) => `
    <div class="player-box ${s && !s.finished && s.turn === seat && room.game !== 'bingo' ? 'turn' : ''}">
      <div class="avatar" style="margin:0 auto">${esc((name || '?')[0].toUpperCase())}</div>
      <strong>${esc(name || 'Aguardando...')}</strong>
      ${seat === room.seat ? '<br><span class="muted" style="font-size:.82rem">(você)</span>' : ''}
    </div>`;
  return `
    <div class="vs">${box(room.hostName, 0)}<div class="vs-mid">VS</div>${box(room.guestName, 1)}</div>
    ${sessionLine()}
    <div class="center mt">
      ${room.status === 'waiting' ? '<span class="turn-pill wait-pill">● Procurando jogador...</span>'
        : s?.finished ? ''
        : room.game === 'bingo' ? '<span class="turn-pill">🎱 Bingo em andamento</span>'
        : myTurn ? '<span class="turn-pill">🟢 Sua vez!</span>' : '<span class="turn-pill wait-pill">⏳ Vez do adversário</span>'}
      ${s?.message ? `<div class="gold mt" style="font-weight:800">${esc(s.message)}</div>` : ''}
    </div>`;
}

function renderRoom(scrollTop = true) {
  if (!room) return go('home');
  const s = room.state;
  let body = '';
  if (!s && (room.status === 'finished' || room.status === 'expired' || room.status === 'abandoned')) {
    body = `<div class="card center">
      <div class="big">🚪</div>
      <h2>Sala encerrada</h2>
      <p class="muted">${room.status === 'expired' ? 'Esta sala expirou. Crie uma nova e convide de novo!' : 'O anfitrião cancelou esta sala.'}</p>
      <button class="btn mt" onclick="go('lobby')">Voltar aos jogos</button>
    </div>`;
  } else if (room.status === 'waiting' && room.game === 'bingo') {
    body = `
      <div class="card center" style="border-color:var(--gold)">
        <div class="muted" style="letter-spacing:.25em;font-weight:800">SALA DE BINGO · CÓDIGO</div>
        <div class="code-big">${room.code}</div>
        <p class="muted">Cabem <strong style="color:var(--text)">até ${room.maxPlayers} jogadores</strong> nesta sala.
        Mande o <strong style="color:var(--text)">link de convite</strong>: quem abrir cai direto aqui — só escolhe o nome e entra.</p>
        <p style="font-weight:900">👥 Já estão na sala (${room.playerCount}/${room.maxPlayers}):
          ${(room.players || []).filter((pl) => !pl.left).map((pl) => esc(pl.name) + (pl.isHost ? ' 👑' : '')).join(', ')}</p>
        <button class="btn" onclick="shareInvite()">🔗 Compartilhar convite</button>
        <div class="mt"><button class="btn-outline" onclick="copyCode()">📋 Copiar código</button></div>
        ${room.isHost
          ? `<div class="mt"><button class="btn-gold" ${room.playerCount < 2 ? 'disabled style="opacity:.55"' : ''} onclick="startBingo()">🎱 Começar o bingo</button></div>
             <p class="muted" style="font-size:.88rem">${room.playerCount < 2
               ? 'Chame pelo menos mais 1 jogador para começar. (Ou jogue contra o computador no lobby.)'
               : 'Quando começar, ninguém mais entra nesta rodada e a bolinha sorteia sozinha.'}</p>`
          : `<p class="gold" style="font-weight:900">⏳ Aguardando o anfitrião (${esc(room.hostName)}) começar o bingo...</p>`}
        <div class="mt"><button class="btn-outline" onclick="resign()">${room.isHost ? 'Cancelar sala' : 'Sair da sala'}</button></div>
        <p class="muted" style="font-size:.88rem">A sala de espera expira em 15 minutos sem ninguém entrar.</p>
      </div>`;
  } else if (room.status === 'waiting') {
    body = `
      <div class="card center" style="border-color:var(--gold)">
        <div class="muted" style="letter-spacing:.25em;font-weight:800">CÓDIGO DA SALA</div>
        <div class="code-big">${room.code}</div>
        <p class="muted">Mande o <strong style="color:var(--text)">link de convite</strong> para a outra pessoa.
        Ao abrir, ela cai <strong style="color:var(--text)">direto nesta partida</strong> — só escolhe o nome e entra.</p>
        <button class="btn" onclick="shareInvite()">🔗 Compartilhar convite</button>
        <div class="mt"><button class="btn-outline" onclick="copyCode()">📋 Copiar código</button></div>
        <p class="muted" style="font-size:.88rem">Aguardando adversário entrar... (a sala expira em 15 minutos)</p>
      </div>`;
  } else if (s?.finished && s.draw && room.status === 'playing') {
    // Empate: ninguém sai da partida — a próxima rodada começa sozinha.
    const secs = Math.max(0, Math.ceil(((s.rematchAt || 0) - Date.now()) / 1000));
    body = `
      <div class="card victory">
        <div class="big">🤝</div>
        <h2>EMPATE!</h2>
        <p class="muted">${room.game === 'bingo' ? 'Quem estava jogando ganhou 10 pontos nesta rodada.' : 'Vocês ganharam 10 pontos cada nesta rodada.'}</p>
        ${sessionLine()}
        ${renderBoard(true)}
        <p class="gold" style="font-weight:900">🔁 Nova rodada começando ${secs > 0 ? `em ${secs}s` : 'agora'}... sem sair da partida!</p>
        <button class="btn mt" onclick="rematchNow()">▶ Jogar de novo agora</button>
        <div class="mt"><button class="btn-outline" onclick="resign()">Sair da partida</button></div>
      </div>`;
  } else if (s?.finished) {
    const iWon = s.winner === room.seat;
    const r = s.rematch;
    const iAccepted = !!r?.accepts?.[room.seat];
    const oppAccepted = !!r?.accepts?.[1 - room.seat];
    const secsLeft = r ? Math.max(0, Math.ceil((r.deadline - Date.now()) / 1000)) : 0;
    let actions = '';
    if (room.game === 'bingo' && room.status === 'playing' && r && !r.expired && r.declinedBy === null) {
      const wantCount = (r.accepts || []).filter(Boolean).length;
      actions = room.isHost || room.mode === 'bot'
        ? `<button class="btn mt" onclick="rematchNow()">▶ Jogar novamente</button>
           <p class="muted">Você é o anfitrião: apertando, a nova rodada começa na mesma sala, com os mesmos jogadores e cartelas novas. Prazo: ${secsLeft}s.</p>
           <div class="mt"><button class="btn-outline" onclick="leaveSession()">Voltar ao Menu</button></div>`
        : `${iAccepted
            ? '<p class="gold" style="font-weight:900">⏳ Você quer revanche! Aguardando o anfitrião começar a nova rodada...</p>'
            : `<button class="btn mt" onclick="rematchNow()">▶ Quero jogar novamente</button>
               <p class="muted">A nova rodada começa na mesma sala quando o anfitrião apertar. Prazo: ${secsLeft}s.</p>`}
           ${wantCount ? `<p class="muted">${wantCount} jogador(es) já pediram revanche.</p>` : ''}
           <div class="mt"><button class="btn-outline" onclick="leaveSession()">Sair da sala</button></div>`;
    } else if (room.status === 'playing' && r && !r.expired && r.declinedBy === null) {
      // Revanche na mesma partida: online precisa dos dois aceitarem.
      actions = `
        ${iAccepted && room.mode === 'online'
          ? `<p class="gold" style="font-weight:900">⏳ Aguardando o adversário aceitar a revanche... (${secsLeft}s)</p>
             <button class="btn mt" disabled style="opacity:.55">▶ Jogar novamente</button>`
          : `<button class="btn mt" onclick="rematchNow()">▶ Jogar novamente</button>
             ${oppAccepted && room.mode === 'online'
               ? `<p class="gold" style="font-weight:900">🔥 O adversário quer revanche! Aperte para continuar na mesma partida. (${secsLeft}s)</p>`
               : room.mode === 'online'
                 ? `<p class="muted">A nova rodada começa na mesma sala quando os dois apertarem. Prazo: ${secsLeft}s.</p>`
                 : '<p class="muted">Nova rodada na hora, sem sair da partida.</p>'}`}
        ${room.mode === 'online' ? '<div class="mt"><button class="btn-outline" onclick="findOpponent()">⚡ Procurar outro adversário</button></div>' : ''}
        <div class="mt"><button class="btn-outline" onclick="leaveSession()">Voltar ao Menu</button></div>`;
    } else {
      const note = r?.expired
        ? (room.game === 'bingo' ? 'O anfitrião não começou a revanche em 60 segundos. Sessão encerrada.'
           : iAccepted ? 'O adversário não aceitou a revanche em 60 segundos. Sessão encerrada.'
                     : 'O prazo da revanche acabou. Sessão encerrada.')
        : r?.declinedBy !== null && r?.declinedBy !== undefined
          ? (r.declinedBy === room.seat ? 'Você saiu da partida. Sessão encerrada.'
                                        : 'O adversário saiu da partida. Sessão encerrada.')
          : s.draw ? 'Sessão encerrada após o empate.' : '';
      actions = `
        ${note ? `<p class="gold" style="font-weight:900">${note}</p>` : ''}
        ${room.mode === 'online' ? '<button class="btn mt" onclick="findOpponent()">⚡ Procurar outro adversário</button>' : ''}
        <div class="mt"><button class="btn-outline" onclick="go('lobby')">Jogar de novo</button></div>
        <div class="mt"><button class="btn-outline" onclick="go('home')">Voltar ao Menu</button></div>`;
    }
    body = `
      <div class="card victory">
        <div class="big">${s.draw ? '🤝' : iWon ? '🏆' : '💪'}</div>
        <h2>${s.draw ? 'EMPATE!' : iWon ? 'VOCÊ VENCEU!' : room.game === 'bingo' && room.winnerName ? `🏆 ${esc(room.winnerName)} venceu!` : 'DERROTA'}</h2>
        <p class="muted">${s.draw ? 'Rodada empatada.' : iWon ? `+${room.winPoints} pontos para você!` : '+5 pontos de participação. A próxima é sua!'}</p>
        ${sessionLine()}
        ${renderBoard(true)}
        ${actions}
      </div>`;
  } else {
    body = renderBoard(false) + `
      <div class="row mt">
        <button class="btn-ghost" onclick="resign()">${room.game === 'bingo' && room.mode === 'online' ? '🚪 Sair da sala' : '🏳️ Desistir'}</button>
        ${room.mode === 'online' && room.game !== 'bingo' ? '<button class="btn-ghost" onclick="claimAbandon()">⏰ Adversário sumiu</button>' : ''}
      </div>`;
  }
  $app.innerHTML = `
    <div class="topbar">
      <button class="btn-ghost btn-sm" onclick="go('home')">← Início</button>
      <strong>${GAMES[room.game].icon} ${GAMES[room.game].name}</strong>
      <span class="gold" style="font-weight:900">${room.league}</span>
    </div>
    ${playersHeader()}
    ${body}
    ${nav('lobby')}`;
  if (scrollTop) window.scrollTo(0, 0);
}

function renderBoard(finished) {
  const s = room.state;
  if (!s) return '';
  switch (room.game) {
    case 'velha': return boardVelha(s, finished);
    case 'damas': return boardDamas(s, finished);
    case 'xadrez': return boardXadrez(s, finished);
    case 'domino': return boardDomino(s, finished);
    case 'ludo': return boardLudo(s, finished);
    case 'bingo': return boardBingo(s, finished);
  }
  return '';
}

// --- Jogo da velha
function boardVelha(s, finished) {
  const marks = ['', '✕', '○'];
  return `<div class="board-wrap"><div class="ttt">
    ${s.board.map((v, i) => `<button class="${s.winLine?.includes(i) ? 'win' : ''}" ${finished || v ? 'disabled' : ''} onclick="sendMove({cell:${i}})">${marks[v]}</button>`).join('')}
  </div></div>`;
}

// --- Damas
function boardDamas(s, finished) {
  const legal = finished ? [] : s.legalMoves;
  const hints = selFrom !== null ? legal.filter((m) => m.from === selFrom).map((m) => m.to) : [];
  const order = [];
  const rows = room.seat === 1 ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
  const cols = room.seat === 1 ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
  for (const r of rows) for (const c of cols) order.push(r * 8 + c);
  return `<div class="board-wrap"><div class="grid8">
    ${order.map((i) => {
      const r = Math.floor(i / 8), c = i % 8, v = s.board[i];
      const owner = v === 1 || v === 3 ? 0 : v === 2 || v === 4 ? 1 : -1;
      return `<button class="sq ${(r + c) % 2 ? 'dark' : 'light'} ${selFrom === i ? 'sel' : ''} ${hints.includes(i) ? 'hint' : ''} ${s.lastMove?.to === i ? 'last' : ''}"
        onclick="damasClick(${i})">${v ? `<span class="piece p${owner}">${v >= 3 ? '👑' : ''}</span>` : ''}</button>`;
    }).join('')}
  </div>
  <p class="center muted" style="margin:10px 0 0">Toque numa peça sua e depois na casa de destino. Captura é obrigatória.</p></div>`;
}
window.damasClick = (i) => {
  const s = room.state;
  if (s.finished || s.turn !== room.seat) return;
  if (selFrom !== null && s.legalMoves.some((m) => m.from === selFrom && m.to === i)) {
    sendMove({ from: selFrom, to: i }); return;
  }
  if (s.legalMoves.some((m) => m.from === i)) { selFrom = i; renderRoom(false); }
};

// --- Xadrez
const CHESS_ICON = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
function boardXadrez(s, finished) {
  const legal = finished ? [] : s.legalMoves;
  const hints = selFrom !== null ? legal.filter((m) => m.from === selFrom).map((m) => m.to) : [];
  const order = [];
  const rows = room.seat === 1 ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
  const cols = room.seat === 1 ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
  for (const r of rows) for (const c of cols) order.push(r * 8 + c);
  return `<div class="board-wrap"><div class="grid8">
    ${order.map((i) => {
      const r = Math.floor(i / 8), c = i % 8, v = s.board[i];
      const white = v && v === v.toUpperCase();
      return `<button class="sq ${(r + c) % 2 ? 'dark' : 'light'} ${selFrom === i ? 'sel' : ''} ${hints.includes(i) ? 'hint' : ''} ${s.lastMove?.to === i || s.lastMove?.from === i ? 'last' : ''}"
        onclick="xadrezClick(${i})">${v ? `<span class="${white ? 'chess-w' : 'chess-b'}">${CHESS_ICON[v.toLowerCase()]}</span>` : ''}</button>`;
    }).join('')}
  </div>
  ${s.history?.length ? `<p class="center muted" style="margin:10px 0 0;font-size:.88rem">${s.history.slice(-8).join(' · ')}</p>` : ''}
  </div>`;
}
window.xadrezClick = (i) => {
  const s = room.state;
  if (s.finished || s.turn !== room.seat) return;
  if (selFrom !== null) {
    const mv = s.legalMoves.find((m) => m.from === selFrom && m.to === i);
    if (mv) {
      let promo;
      if (mv.promo) {
        promo = (prompt('Promover o peão para: q=Dama, r=Torre, b=Bispo, n=Cavalo', 'q') || 'q').toLowerCase();
        if (!['q','r','b','n'].includes(promo)) promo = 'q';
      }
      sendMove({ from: selFrom, to: i, promo }); return;
    }
  }
  if (s.legalMoves.some((m) => m.from === i)) { selFrom = i; renderRoom(false); }
};

// --- Dominó (mesa verde clássica, cadeia em cobra)
// Layout puro da cadeia: pedras de 2x1 unidades, carroças (dobles) em pé
// atravessadas e curvas de 90° nas pontas, como na mesa de verdade.
// (testado em test/smoke.js extraindo esta função)
function dominoLayout(chain, maxW = 12) {
  const placed = [];
  let pos = { x: 0, y: 1.15 }; // junta atual (fim da última pedra), linha central da fileira
  let dir = 1;
  const overlaps = (r) => placed.some((p) =>
    Math.abs(p.cx - r.cx) * 2 < p.w + r.w - 0.02 && Math.abs(p.cy - r.cy) * 2 < p.h + r.h - 0.02);
  for (const t of chain) {
    const dbl = t[0] === t[1];
    const adv = dbl ? 1 : 2;
    if (placed.length && (dir > 0 ? pos.x + adv > maxW : pos.x - adv < 0)) {
      // Curva: pedra em pé descendo para a próxima fileira, sob a ponta da anterior.
      const r = { tile: t, cx: dir > 0 ? pos.x - 0.5 : pos.x + 0.5, cy: pos.y + 1.5, w: 1, h: 2, vert: true, corner: true };
      while (overlaps(r)) r.cy += 0.5;
      r.halves = [{ v: t[0], x: r.cx, y: r.cy - 0.5 }, { v: t[1], x: r.cx, y: r.cy + 0.5 }];
      placed.push(r);
      pos = { x: dir > 0 ? pos.x - 1 : pos.x + 1, y: r.cy + 0.5 };
      dir = -dir;
      continue;
    }
    const r = dbl
      ? { tile: t, cx: pos.x + dir * 0.5, cy: pos.y, w: 1, h: 2, vert: true }
      : { tile: t, cx: pos.x + dir, cy: pos.y, w: 2, h: 1, vert: false };
    while (overlaps(r)) r.cx += dir * 0.5;
    pos = { x: r.cx + dir * (r.w / 2), y: pos.y };
    r.halves = r.vert
      ? [{ v: t[0], x: r.cx, y: r.cy - 0.5 }, { v: t[1], x: r.cx, y: r.cy + 0.5 }]
      : [{ v: t[0], x: r.cx - dir * 0.5, y: r.cy }, { v: t[1], x: r.cx + dir * 0.5, y: r.cy }];
    placed.push(r);
  }
  return placed;
}
const PIP_POS = {
  0: [], 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};
function pipsSvg(v, cx, cy, scale = 1) {
  return PIP_POS[v].map(([gx, gy]) =>
    `<circle cx="${(cx + (gx - 1) * 0.27 * scale).toFixed(3)}" cy="${(cy + (gy - 1) * 0.27 * scale).toFixed(3)}" r="${0.085 * scale}" fill="#1a1a1a"/>`).join('');
}
// Pedra branca realista em SVG: corpo, divisória no meio, pino central e pontinhos.
function dominoTileSvg(p, cls = '', onclick = '') {
  const g = 0.045; // folga entre pedras vizinhas
  const x = p.cx - p.w / 2 + g, y = p.cy - p.h / 2 + g, w = p.w - g * 2, h = p.h - g * 2;
  const divider = p.vert
    ? `<line x1="${x + 0.08}" y1="${p.cy}" x2="${x + w - 0.08}" y2="${p.cy}" stroke="#9ca3af" stroke-width="0.035"/>`
    : `<line x1="${p.cx}" y1="${y + 0.08}" x2="${p.cx}" y2="${y + h - 0.08}" stroke="#9ca3af" stroke-width="0.035"/>`;
  return `<g class="dtile ${cls}" ${onclick ? `onclick="${onclick}"` : ''}>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="0.14" class="dtile-body"/>
    ${divider}
    <circle cx="${p.cx}" cy="${p.cy}" r="0.05" fill="#6b7280"/>
    ${p.halves.map((half) => pipsSvg(half.v, half.x, half.y)).join('')}
  </g>`;
}
function dominoGhostSvg(p, side) {
  const g = 0.045;
  return `<g class="dghost" onclick="dominoPlay('${side}')">
    <rect x="${p.cx - p.w / 2 + g}" y="${p.cy - p.h / 2 + g}" width="${p.w - g * 2}" height="${p.h - g * 2}" rx="0.14"/>
    <text x="${p.cx}" y="${p.cy + 0.16}" text-anchor="middle">＋</text>
  </g>`;
}
function dominoChainSvg(s, selSides) {
  const placed = dominoLayout(s.chain);
  const ghosts = [];
  if (selTile && selSides.includes('right')) {
    const oriented = selTile[0] === s.right ? selTile : [selTile[1], selTile[0]];
    ghosts.push({ p: dominoLayout([...s.chain, oriented]).at(-1), side: 'right' });
  }
  if (selTile && selSides.includes('left')) {
    const oriented = selTile[1] === s.left ? selTile : [selTile[1], selTile[0]];
    const sim = dominoLayout([oriented, ...s.chain]);
    const dx = sim[0].cx - sim[1].cx, dy = sim[0].cy - sim[1].cy;
    ghosts.push({ p: { ...sim[0], cx: placed[0].cx + dx, cy: placed[0].cy + dy }, side: 'left' });
  }
  const all = [...placed, ...ghosts.map((g) => g.p)];
  const minX = Math.min(...all.map((p) => p.cx - p.w / 2)) - 0.25;
  const maxX = Math.max(...all.map((p) => p.cx + p.w / 2)) + 0.25;
  const minY = Math.min(...all.map((p) => p.cy - p.h / 2)) - 0.25;
  const maxY = Math.max(...all.map((p) => p.cy + p.h / 2)) + 0.25;
  const lastIdx = s.lastMove?.side === 'left' ? 0 : placed.length - 1;
  return `<svg class="domino-svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" role="img" aria-label="Cadeia de dominó">
    ${placed.map((p, i) => dominoTileSvg(p, i === lastIdx && s.lastMove ? 'last' : '')).join('')}
    ${ghosts.map((g) => dominoGhostSvg(g.p, g.side)).join('')}
  </svg>`;
}
// Pedra grande da mão, em pé, fácil de tocar.
function handTileSvg(t) {
  const p = { cx: 0.5, cy: 1, w: 1, h: 2, vert: true, halves: [{ v: t[0], x: 0.5, y: 0.5 }, { v: t[1], x: 0.5, y: 1.5 }] };
  return `<svg viewBox="0 0 1 2" aria-label="Pedra ${t[0]} por ${t[1]}">${dominoTileSvg(p)}</svg>`;
}
function boardDomino(s, finished) {
  const myHand = s.hands[room.seat] || [];
  const oppHand = s.hands[1 - room.seat] || []; // só vem revelada no fim da rodada
  const legal = finished ? [] : s.legalMoves;
  const myTurn = !finished && s.turn === room.seat;
  const playable = new Set(legal.filter((m) => m.tile).map((m) => m.tile.join('-')));
  const canDraw = legal.some((m) => m.action === 'draw');
  const canPass = legal.some((m) => m.action === 'pass');
  const selSides = selTile ? legal.filter((m) => m.tile && m.tile.join('-') === selTile.join('-')).map((m) => m.side) : [];
  const oppName = (room.seat === 0 ? room.guestName : room.hostName) || 'Adversário';
  const ses = s.session || { wins: [0, 0], draws: 0 };
  const backs = Array.from({ length: Math.min(s.opponentCount, 14) },
    () => '<span class="domino-back"></span>').join('');
  return `<div class="domino-table">
    <div class="domino-top">
      <div class="domino-score" title="Placar da sessão">Você <strong>${ses.wins[room.seat]}</strong> × <strong>${ses.wins[1 - room.seat]}</strong> ${esc(oppName)}</div>
      <div class="domino-opp">
        <div class="domino-backs">${backs || '<span class="domino-opp-empty">sem pedras</span>'}</div>
        <small>${esc(oppName)}: ${s.opponentCount} pedra${s.opponentCount === 1 ? '' : 's'}</small>
      </div>
      <button class="domino-pile ${canDraw ? 'can-draw' : ''}" ${canDraw ? `onclick="sendMove({action:'draw'})"` : 'disabled'}
        title="${canDraw ? 'Comprar do monte' : 'Monte'}">
        <span class="domino-back pile-back"></span>
        <small>Monte<br><strong>${s.pileCount}</strong></small>
      </button>
    </div>
    ${s.chain.length ? dominoChainSvg(s, selSides)
      : `<div class="domino-empty">${myTurn ? 'A mesa está vazia.<br>Toque numa pedra sua para começar!' : 'A mesa está vazia.<br>Aguardando a primeira pedra...'}</div>`}
    ${s.chain.length ? `<p class="domino-ends">Pontas: <strong>${s.left}</strong> ⬅ ➡ <strong>${s.right}</strong>${selSides.length ? ' · toque no <strong>＋</strong> para jogar' : ''}</p>` : ''}
    ${finished && oppHand.length ? `<div class="domino-reveal">
      <small>Pedras que sobraram com ${esc(oppName)}:</small>
      <div class="domino-reveal-row">${oppHand.map((t) => `<span class="domino-mini">${handTileSvg(t)}</span>`).join('')}</div>
    </div>` : ''}
    ${s.sums ? `<p class="domino-sums">${s.winner === null || s.winner === undefined ? 'Mesa trancada!' : 'Fim da rodada!'} Pontos na mão: você <strong>${s.sums[room.seat]}</strong> × ${esc(oppName)} <strong>${s.sums[1 - room.seat]}</strong>${s.winner !== null && s.winner !== undefined && myHand.length + oppHand.length ? ' (quem bateu fica com 0)' : ''}</p>` : ''}
    <div class="domino-hand">
      ${myHand.map((t) => {
        const key = t.join('-');
        const isPlayable = playable.has(key);
        const isSel = selTile && selTile.join('-') === key;
        return `<button class="domino-hand-tile ${isSel ? 'sel' : ''} ${myTurn && isPlayable ? 'playable' : ''} ${myTurn && !isPlayable ? 'dim' : ''}"
          ${finished ? 'disabled' : `onclick="dominoClick(${t[0]},${t[1]})"`} aria-label="Pedra ${t[0]} por ${t[1]}">${handTileSvg(t)}</button>`;
      }).join('') || '<span class="domino-opp-empty">Sem pedras — você bateu! 🎉</span>'}
    </div>
    ${selSides.length ? `<div class="row mt">
      ${selSides.includes('left') ? `<button class="btn" onclick="dominoPlay('left')">⬅ Jogar na ponta ${s.left}</button>` : ''}
      ${selSides.includes('right') ? `<button class="btn" onclick="dominoPlay('right')">Jogar na ponta ${s.right} ➡</button>` : ''}
    </div>` : ''}
    ${canDraw ? `<button class="btn-gold mt" onclick="sendMove({action:'draw'})">🁢 Comprar do monte (${s.pileCount} no monte)</button>` : ''}
    ${canPass ? `<button class="btn-gold mt" onclick="sendMove({action:'pass'})">Passar a vez (monte vazio)</button>` : ''}
  </div>`;
}
window.dominoClick = (a, b) => {
  const s = room.state;
  if (s.finished || s.turn !== room.seat) return;
  const options = s.legalMoves.filter((m) => m.tile && m.tile[0] === a && m.tile[1] === b);
  if (!options.length) return toast('Essa pedra não encaixa nas pontas.');
  if (!s.chain.length) return sendMove({ tile: [a, b], side: options[0].side });
  if (selTile && selTile[0] === a && selTile[1] === b) { selTile = null; renderRoom(false); return; }
  selTile = [a, b]; renderRoom(false);
};
window.dominoPlay = (side) => { if (selTile) { const t = selTile; selTile = null; sendMove({ tile: t, side }); } };

// --- Ludo
function boardLudo(s, finished) {
  const colors = ['#ef4444', '#eab308'];
  const names = ['Vermelho', 'Amarelo'];
  const cx = 210, cy = 210, R = 168;
  const trackPos = (abs) => {
    const ang = (abs / 52) * Math.PI * 2 - Math.PI / 2;
    return [cx + R * Math.cos(ang), cy + R * Math.sin(ang)];
  };
  const starts = [0, 26];
  const safe = [0, 8, 13, 21, 26, 34, 39, 47];
  const pawnPos = (p, prog, idx) => {
    if (prog === -1) {
      const bx = p === 0 ? 52 : 368, by = p === 0 ? 368 : 52;
      return [bx + (idx % 2) * 34 - 17, by + Math.floor(idx / 2) * 34 - 17];
    }
    if (prog === 56) return [cx + (p === 0 ? -16 : 16), cy + (idx - 1.5) * 22];
    if (prog >= 51) {
      const [sx, sy] = trackPos(starts[p] - 1 < 0 ? 51 : starts[p] - 1);
      const t = (prog - 50) / 7;
      return [sx + (cx - sx) * t, sy + (cy - sy) * t];
    }
    return trackPos((starts[p] + prog) % 52);
  };
  const movable = finished ? [] : s.legalMoves.filter((m) => m.pawn !== undefined).map((m) => m.pawn);
  let svg = `<svg class="ludo-svg" viewBox="0 0 420 420">`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${R + 26}" fill="rgba(0,0,0,.35)" stroke="rgba(16,185,129,.5)"/>`;
  for (let i = 0; i < 52; i++) {
    const [x, y] = trackPos(i);
    const fill = i === 0 ? colors[0] : i === 26 ? colors[1] : safe.includes(i) ? '#f8fafc' : '#1f2a23';
    svg += `<circle cx="${x}" cy="${y}" r="13" fill="${fill}" stroke="rgba(255,255,255,.25)"/>${safe.includes(i) && i !== 0 && i !== 26 ? `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11">★</text>` : ''}`;
  }
  svg += `<circle cx="${cx}" cy="${cy}" r="34" fill="#0d1f16" stroke="#D4AF37" stroke-width="2"/><text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="22">🏠</text>`;
  for (let p = 0; p < 2; p++) {
    const bx = p === 0 ? 52 : 368, by = p === 0 ? 368 : 52;
    svg += `<rect x="${bx - 42}" y="${by - 42}" width="84" height="84" rx="16" fill="rgba(0,0,0,.4)" stroke="${colors[p]}" stroke-width="2"/>`;
    s.pawns[p].forEach((prog, idx) => {
      const [x, y] = pawnPos(p, prog, idx);
      const can = p === room.seat && movable.includes(idx);
      svg += `<g class="pawn ${can ? 'movable' : ''}" ${can ? `onclick="sendMove({pawn:${idx}})"` : ''}>
        <circle cx="${x}" cy="${y}" r="13" fill="${colors[p]}" stroke="${can ? '#fff' : '#111'}" stroke-width="${can ? 3 : 1.5}"/>
        <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="bold" fill="#111">${idx + 1}</text></g>`;
    });
  }
  svg += '</svg>';
  const diceFaces = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const myTurn = !finished && s.turn === room.seat;
  return `<div class="board-wrap">
    <p class="center" style="margin:0">Você é o <strong style="color:${colors[room.seat]}">${names[room.seat]}</strong> ·
    Adversário: <strong style="color:${colors[1 - room.seat]}">${names[1 - room.seat]}</strong></p>
    ${svg}
    <div class="center">
      ${s.dice ? `<div class="dice">${diceFaces[s.dice]}</div>` : ''}
      ${myTurn && s.phase === 'roll' ? `<button class="btn" style="max-width:280px" onclick="sendMove({action:'roll'})">🎲 Rolar o dado</button>` : ''}
      ${myTurn && s.phase === 'move' ? '<p class="gold" style="font-weight:800">Toque num peão brilhando para mover.</p>' : ''}
      <p class="muted" style="font-size:.88rem">Tire 6 para sair da base. Capture caindo na casa do adversário (★ é casa segura). Leve os 4 peões ao centro!</p>
    </div>
  </div>`;
}

// --- Bingo (vários jogadores, bolinha sorteando sozinha)
function bingoCardHtml(card, marked, clickable = false) {
  const heads = ['B', 'I', 'N', 'G', 'O'];
  return `<div class="bingo-card">
    ${heads.map((h) => `<div class="cell head">${h}</div>`).join('')}
    ${card.map((n, i) => `<div class="cell ${marked[i] ? 'marked' : ''}" ${clickable ? `onclick="bingoCell(${n})"` : ''}>${n === 0 ? '★' : n}</div>`).join('')}
  </div>`;
}
function boardBingo(s, finished) {
  const last = s.drawn[s.drawn.length - 1];
  const key = `${room.code}:${s.round || 1}`;
  if (bingoManualKey !== key) { bingoManualKey = key; bingoManual = new Set(); }
  const myMarked = bingoAutoMark ? s.myMarked
    : s.myCard.map((n) => n === 0 || bingoManual.has(n));
  const secsNext = s.paused || finished || !s.nextDrawAt ? null
    : Math.max(0, Math.ceil((s.nextDrawAt - Date.now()) / 1000));
  const drawnSet = new Set(s.drawn);
  let winnerHtml = '';
  if (finished && s.winnerCard && s.winner !== room.seat) {
    const wMarked = s.winnerCard.map((n) => n === 0 || drawnSet.has(n));
    winnerHtml = `<h4 class="center" style="margin:14px 0 6px">🎱 Cartela vencedora${room.winnerName ? ' de ' + esc(room.winnerName) : ''}</h4>
      ${bingoCardHtml(s.winnerCard, wMarked)}`;
  }
  return `<div class="board-wrap">
    <div class="center">
      ${last ? `<div class="muted">Bola atual</div><span class="ball last" style="width:72px;height:72px;font-size:1.8rem">${last}</span>`
             : '<p class="muted">Preparando o globo... a primeira bolinha já sai sozinha!</p>'}
      <p class="muted" style="font-size:.9rem">${s.drawn.length}/75 bolas sorteadas
        ${finished ? '' : s.paused ? '· ⏸️ sorteio pausado' : `· próxima bola em ${secsNext}s (sorteia sozinha a cada ${Math.round((s.drawIntervalMs || 3000) / 1000)}s)`}</p>
      ${s.drawn.length > 1 ? `<div>Últimas: ${s.drawn.slice(-6, -1).map((n) => `<span class="ball">${n}</span>`).join('')}</div>` : ''}
    </div>
    <h4 class="center" style="margin:12px 0 6px">Sua cartela</h4>
    ${bingoCardHtml(s.myCard, myMarked, !finished && !bingoAutoMark)}
    ${finished ? winnerHtml : `
    <div class="center mt">
      <button class="btn-ghost btn-sm" onclick="toggleBingoMark()">${bingoAutoMark ? '✋ Marcar na mão' : '🤖 Marcação automática'}</button>
      ${bingoAutoMark ? '' : '<p class="muted" style="font-size:.88rem">Toque nos números que já saíram para marcar.</p>'}
    </div>
    <div class="row mt">
      <button class="btn-gold" onclick="sendMove({action:'claim',kind:'line'})">📣 BINGO!</button>
      <button class="btn-outline" onclick="sendMove({action:'claim',kind:'full'})">Cartela cheia</button>
    </div>
    <p class="center muted" style="font-size:.9rem">Vale fechar <strong>linha, coluna ou diagonal</strong> (ou a cartela cheia) e gritar BINGO primeiro.
    Grito falso é recusado e bloqueia novo grito por 8 segundos.</p>
    ${room.isHost || room.mode === 'bot' ? `
    <div class="center mt">
      <span class="muted" style="font-size:.88rem;font-weight:800">Controles do anfitrião:</span><br>
      ${s.paused
        ? '<button class="btn-ghost btn-sm" onclick="bingoControl(\'resume\')">▶️ Continuar sorteio</button>'
        : '<button class="btn-ghost btn-sm" onclick="bingoControl(\'pause\')">⏸️ Pausar sorteio</button>'}
      <button class="btn-ghost btn-sm" onclick="bingoControl('speed','devagar')">🐢 Devagar</button>
      <button class="btn-ghost btn-sm" onclick="bingoControl('speed','normal')">🎱 Normal</button>
      <button class="btn-ghost btn-sm" onclick="bingoControl('speed','rapido')">⚡ Rápido</button>
    </div>` : ''}`}
    <h4 class="center" style="margin:16px 0 6px">Globo — bolas que já saíram</h4>
    <div class="center" style="max-width:420px;margin:0 auto">
      ${Array.from({ length: 75 }, (_, i) => i + 1).map((n) =>
        `<span class="ball ${n === last ? 'last' : ''}" style="width:30px;height:30px;font-size:.82rem;${drawnSet.has(n) ? '' : 'opacity:.22'}">${n}</span>`).join('')}
    </div>
  </div>`;
}

// ------------------------------------------------------------------ ranking/histórico
async function renderRanking() {
  let rows = [];
  try { rows = (await api('/api/ranking')).ranking; } catch {}
  const medals = ['🥇', '🥈', '🥉'];
  $app.innerHTML = `
    <h2>🏆 Ranking da Arena</h2>
    <div class="card">
      ${rows.length ? rows.map((r, i) => `
        <div class="rank-row">
          <div class="medal">${medals[i] || (i + 1) + 'º'}</div>
          <div style="flex:1"><strong>${esc(r.name)}</strong><br><span class="muted" style="font-size:.85rem">${r.wins}V · ${r.draws}E · ${r.losses}D</span></div>
          <strong class="gold">${r.points} pts</strong>
        </div>`).join('') : '<p class="muted">Ainda não há jogadores. Seja o primeiro!</p>'}
    </div>
    ${nav('ranking')}`;
}
async function renderHistory() {
  let rows = [];
  try { rows = (await api('/api/history')).history; } catch {}
  $app.innerHTML = `
    <h2>🕘 Suas últimas partidas</h2>
    <div class="card">
      ${rows.length ? rows.map((r) => `
        <div class="room-row">
          <div><strong>${GAMES[r.game].icon} ${GAMES[r.game].name}</strong> · ${r.league}${r.round > 1 ? ` · rodada ${r.round}` : ''}<br>
          <span class="muted">contra ${esc(r.opponent || '—')} · ${new Date(r.at).toLocaleString('pt-BR')}</span></div>
          <strong class="${r.result === 'vitória' ? 'green' : r.result === 'derrota' ? 'red' : 'gold'}">${r.result}</strong>
        </div>`).join('') : '<p class="muted">Nenhuma partida ainda. Bora jogar!</p>'}
    </div>
    ${nav('history')}`;
}

// ------------------------------------------------------------------ boot
function render() {
  if (!me) return renderProfile();
  if (screen === 'room') return renderRoom();
  if (screen === 'lobby') return renderLobby();
  if (screen === 'ranking') return renderRanking();
  if (screen === 'history') return renderHistory();
  return renderHome();
}
window.render = render;
(async () => {
  // Valida o perfil salvo ao abrir/recarregar. Se o servidor não reconhecer
  // mais o token (banco resetado), api() recria o perfil com o mesmo nome.
  if (me) await refreshMe();
  if (me && pendingCode) {
    const code = pendingCode; pendingCode = null;
    await joinRoom(code);
    return;
  }
  render();
})();
