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
  truco: { name: 'Truco Paulista', icon: '🃏' },
  blackjack: { name: 'Blackjack (21)', icon: '🂡' },
  pife: { name: 'Pife', icon: '🂢' },
  klondike: { name: 'Paciência Klondike', icon: '♠️' },
  sinuca8: { name: 'Sinuca Bola 8', icon: '🎱' },
  trucoMineiro: { name: 'Truco Mineiro', icon: '🃏' },
  trucoGaucho: { name: 'Truco Gaudério', icon: '🃏' },
  holdem: { name: "Poker Texas Hold'em", icon: '♠️' },
  omaha: { name: 'Poker Omaha', icon: '♥️' },
  draw5: { name: 'Poker 5 Card Draw', icon: '♦️' },
  buracoAberto: { name: 'Buraco Aberto', icon: '🂡' },
  buracoFechado: { name: 'Buraco Fechado', icon: '🂱' },
  buracoSTBL: { name: 'Buraco STBL', icon: '🂢' },
  cacheta: { name: 'Cacheta', icon: '🂣' },
  canastra: { name: 'Canastra', icon: '🂤' },
  sueca: { name: 'Sueca', icon: '🂥' },
  copas: { name: 'Copas', icon: '🂦' },
  escopa: { name: 'Escopa', icon: '🂧' },
  spider: { name: 'Paciência Spider', icon: '🕷️' },
  freecell: { name: 'FreeCell', icon: '🂨' },
};
const SOLO_GAMES = ['blackjack', 'klondike', 'spider', 'freecell'];
const TEAM_GAMES = ['truco', 'trucoMineiro', 'trucoGaucho', 'buracoAberto', 'buracoFechado', 'buracoSTBL', 'canastra', 'sueca'];
const MULTI_GAMES = ['bingo', 'ludo', 'domino', 'truco', 'pife', 'trucoMineiro', 'trucoGaucho',
  'holdem', 'omaha', 'draw5', 'buracoAberto', 'buracoFechado', 'buracoSTBL', 'cacheta',
  'canastra', 'sueca', 'copas', 'escopa'];
const HAND_GAMES = MULTI_GAMES.filter((g) => !['bingo', 'ludo', 'domino'].includes(g));
const GAME_DESC = {
  trucoMineiro: 'Dupla 2x2, manilhas fixas (zap 4♣ é a maior). Peça truco até o doze; placar até 12.',
  trucoGaucho: 'Dupla 2x2, manilhas fixas gaúchas. Nesta versão sem flor e envido; placar até 12.',
  holdem: "Poker com fichas de pontos (sem dinheiro): 2 cartas na mão, 5 na mesa, blinds 10/20. Mesa de 2 a 6; partida de até 30 mãos.",
  omaha: 'Poker com fichas de pontos: 4 cartas na mão, use exatamente 2 + 3 da mesa. Mesa de 2 a 6.',
  draw5: 'Poker clássico com fichas de pontos: 5 cartas, aposte, troque até 3 e aposte de novo. Mesa de 2 a 6.',
  buracoAberto: 'Dupla 2x2, lixo aberto: baixe sequências/trincas, faça canastra, pegue o morto e bata. Até 1500 pontos.',
  buracoFechado: 'Dupla 2x2, lixo fechado (pega sem ver): canastras, morto e batida. Até 1500 pontos.',
  buracoSTBL: 'Buraco só com sequências (sem trincas), dupla 2x2, canastras e morto. Até 1500 pontos.',
  cacheta: 'De 2 a 6 jogadores: 9 cartas, coringa pela vira. Bata com 3 jogos declarando no descarte.',
  canastra: 'Dupla 2x2: sequências e trincas, canastra limpa vale 200 e suja 100, morto e batida. Até 1500.',
  sueca: 'Dupla 2x2, 10 cartas, trunfo e seguir naipe. Ás vale 11 e o 7 vale 10; primeiro a 4 jogos.',
  copas: '4 jogadores: passe 3 cartas, evite copas e a dama de espadas (13 pontos). Passou de 100, acaba.',
  escopa: 'Capture cartas da mesa somando 15. Escopa vale ponto! 2 jogadores ou dupla com 4. Até 11 pontos.',
  spider: 'Paciência solo de 2 naipes: monte sequências K→Ás do mesmo naipe. Compre linha quando travar.',
  freecell: 'Paciência solo: 4 células livres e fundações Ás→Rei. Quase todo jogo tem solução — pense bem!',
};
const CLASSIC_GAMES = ['velha', 'damas', 'domino', 'xadrez', 'ludo', 'bingo'];
// Catálogo das categorias: CARTAS completa e jogável; SINUCA com Bola 8 jogável e demais "Em breve".
const CARD_CATALOG = [
  ['truco', '🃏', 'Truco Paulista', 'Dupla 2x2, vira e manilha. Peça truco, seis, nove e doze!', true],
  ['trucoMineiro', '🃏', 'Truco Mineiro', 'Manilhas fixas: o zap 4♣ manda!', true],
  ['trucoGaucho', '🃏', 'Truco Gaudério', 'O truco do sul, manilhas fixas.', true],
  ['holdem', '♠️', "Poker Texas Hold'em", 'Duas cartas na mão e cinco na mesa.', true],
  ['omaha', '♥️', 'Poker Omaha', 'Quatro cartas na mão, muita ação.', true],
  ['draw5', '♦️', 'Poker 5 Card Draw', 'O poker clássico de trocar cartas.', true],
  ['buracoAberto', '🂡', 'Buraco Aberto', 'Canastras com descarte aberto.', true],
  ['buracoFechado', '🂱', 'Buraco Fechado', 'Descarte fechado, mais estratégia.', true],
  ['buracoSTBL', '🂢', 'Buraco STBL', 'Só sequências, sem trincas.', true],
  ['pife', '🂢', 'Pife', '9 cartas: compre, descarte e bata com 3 jogos.', true],
  ['cacheta', '🂣', 'Cacheta', 'Parente do pife, com coringa.', true],
  ['canastra', '🂤', 'Canastra', 'Forme canastras limpas e sujas.', true],
  ['blackjack', '🂡', 'Blackjack (21)', 'Contra a banca: chegue perto de 21 sem estourar.', true],
  ['sueca', '🂥', 'Sueca', 'Duplas e bisca de trunfo.', true],
  ['copas', '🂦', 'Copas', 'Evite copas e a dama de espadas.', true],
  ['escopa', '🂧', 'Escopa', 'Capture cartas somando 15.', true],
  ['klondike', '♠️', 'Paciência Klondike', 'A paciência clássica, solo e relaxante.', true],
  ['spider', '🕷️', 'Paciência Spider', 'Sequências K→Ás de 2 naipes.', true],
  ['freecell', '🂨', 'FreeCell', 'Quatro células livres para pensar.', true],
];
const POOL_CATALOG = [
  ['sinuca8', '🎱', 'Sinuca Bola 8', 'Lisas contra listadas. A 8 só por último!', true],
  [null, '🟡', 'Sinuca Bola 9', 'Encaçape na ordem, da 1 até a 9.', false],
  [null, '🔴', 'Sinuca Brasileira', 'Bolas coloridas e pontuação clássica.', false],
  [null, '🟢', 'Snooker', 'Mesa grande, vermelhas e cores.', false],
  [null, '⚔️', 'Mata-mata', 'Quem encaçapar mais, leva.', false],
  [null, '🎯', 'Desafio individual', 'Treine tacadas e quebre recordes.', false],
  [null, '🤝', 'Sinuca em duplas', '2x2 na mesma mesa.', false],
];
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
let selCards = new Set(); // cartas selecionadas (poker troca, buraco, copas...)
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
window.go = (s) => { stopPoll(); $app.classList.remove('pool-mode'); screen = s; room = null; selFrom = selTile = null; selCards = new Set(); history.replaceState(null, '', '/'); render(); };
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
      ${CLASSIC_GAMES.map((id) => `
        <button class="game-card" onclick="pickGame('${id}')">
          <div class="icon">${GAMES[id].icon}</div><strong>${GAMES[id].name}</strong>
        </button>`).join('')}
    </div>
    <div class="category-grid mt">
      <button class="category-card cards-cat" onclick="go('cards')">
        <div class="cat-icon">🃏</div>
        <strong>CARTAS</strong>
        <small>Truco, Poker, Buraco, Sueca e mais — 19 jogos!</small>
      </button>
      <button class="category-card pool-cat" onclick="go('pool')">
        <div class="cat-icon">🎱</div>
        <strong>SINUCA</strong>
        <small>Bola 8 com física de verdade</small>
      </button>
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
      ${SOLO_GAMES.includes(selGame)
        ? `<button class="btn" onclick="createRoom('bot')">${GAMES[selGame].icon} ${selGame === 'blackjack' ? 'Sentar na mesa do 21' : 'Começar a paciência'}</button>`
        : '<button class="btn" onclick="createRoom(\'quick\')">⚡ Jogo Rápido Online</button>'}
      <p class="muted center" style="font-size:.9rem">${GAME_DESC[selGame] ? GAME_DESC[selGame]
        : selGame === 'truco'
        ? 'Dupla 2x2 (parceiros de frente). Entre numa sala aberta ou crie e convide: o computador completa a mesa até 4. Vira define a manilha; placar até 12.'
        : selGame === 'pife'
        ? 'De 2 a 4 jogadores. Compre do monte ou do descarte, descarte e bata com 3 jogos (trincas ou sequências).'
        : selGame === 'sinuca8'
        ? 'Lisas contra listadas, física real das bolas. Mire arrastando na mesa, ajuste a força e taque. A bola 8 só por último!'
        : selGame === 'blackjack'
        ? 'Contra a banca (computador). Aposte fichas de pontos da sessão — sem dinheiro. Banca para no 17.'
        : selGame === 'klondike'
        ? 'Paciência solo: monte as fundações do Ás ao Rei, com desfazer e contador de movimentos.'
        : selGame === 'bingo'
        ? 'Você entra numa sala de bingo aberta (até 10 jogadores) ou cria uma e aguarda a galera. A bolinha sorteia sozinha!'
        : selGame === 'ludo'
        ? 'Você entra numa sala de ludo aberta (até 4 jogadores) ou cria uma e aguarda a galera. O anfitrião começa a partida. Tire 1 ou 6 para sair da base!'
        : selGame === 'domino'
        ? 'Você entra numa sala de dominó aberta (até 4 jogadores) ou cria uma e aguarda a galera. O anfitrião começa e escolhe: individual ou em dupla (2x2)!'
        : 'Procuramos um adversário na mesma liga. Se não houver ninguém, você aguarda na sala.'}</p>
      ${SOLO_GAMES.includes(selGame) ? '' : `<button class="btn-outline" onclick="createRoom('online')">🔗 Criar sala de ${GAMES[selGame].name} e convidar</button>`}
      <div class="mt"><button class="btn-ghost" style="width:100%" onclick="createRoom('bot')">${selGame === 'ludo' ? '🤖 Jogar sozinho (você + 3 computadores)' : TEAM_GAMES.includes(selGame) ? '🤖 Jogar com computadores (você + parceiro bot)' : MULTI_GAMES.includes(selGame) ? '🤖 Jogar com computadores (mesa de 4)' : selGame === 'blackjack' ? '🂡 Jogar contra a banca' : SOLO_GAMES.includes(selGame) ? '♠️ Jogar paciência solo' : '🤖 Jogar contra o computador'}</button></div>
    </div>
    <div class="card">
      <h3>Salas abertas de ${GAMES[selGame].name}</h3>
      ${open.length ? open.map((r) => `
        <div class="room-row">
          <div><strong>${esc(r.hostName)}</strong><br><span class="muted">Liga ${r.league} · código ${r.code}${r.maxPlayers > 2 ? ` · 👥 ${r.playerCount}/${r.maxPlayers} jogadores` : ''}</span></div>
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
  screen = 'room'; selFrom = selTile = null; selCards = new Set();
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
    if (changed || room.state?.finished || room.game === 'bingo' || room.game === 'ludo') renderRoom(false);
    // Bingo: a bolinha sorteia sozinha no servidor — nada a apertar aqui.
  } catch { /* rede oscilou: tenta no próximo ciclo */ }
}
async function sendMove(move, silent = false) {
  try {
    room = await api(`/api/rooms/${room.code}/move`, { method: 'POST', body: { move } });
    selFrom = selTile = null; selCards = new Set();
    renderRoom(false);
    if (room.status === 'finished' || room.state?.finished) refreshMe();
  } catch (e) { if (!silent) toast(e.message); }
}
window.sendMove = sendMove;
window.toggleSelCard = (i) => { if (selCards.has(i)) selCards.delete(i); else selCards.add(i); renderRoom(false); };
window.resign = async () => {
  const multi = MULTI_GAMES.includes(room.game) && room.mode === 'online';
  if (!confirm(multi ? `Sair desta sala de ${GAMES[room.game].name.toLowerCase()}? O jogo continua para os outros.` : 'Desistir desta partida?')) return;
  try {
    room = await api(`/api/rooms/${room.code}/resign`, { method: 'POST', body: {} });
    refreshMe();
    if (multi) return go('home');
    renderRoom(false);
  } catch (e) { toast(e.message); }
};
window.rematchNow = async () => {
  try { room = await api(`/api/rooms/${room.code}/rematch`, { method: 'POST', body: {} }); selFrom = selTile = null; selCards = new Set(); renderRoom(false); }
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
window.startMulti = async () => {
  const fillBots = !!document.getElementById('fillBots')?.checked;
  const teamMode = !!document.getElementById('teamMode')?.checked;
  try { room = await api(`/api/rooms/${room.code}/start`, { method: 'POST', body: { fillBots, teamMode } }); renderRoom(false); }
  catch (e) { toast(e.message); }
};
window.startBingo = window.startMulti;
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
    : room.game === 'ludo'
    ? `Vem jogar Ludo comigo na Arena dos Jogos! Sala para até 4 jogadores, liga ${room.league} (vitória vale ${room.winPoints} pontos). Abre o link e cai direto na sala: ${url}`
    : room.game === 'domino'
    ? `Vem jogar Dominó comigo na Arena dos Jogos! Sala para até 4 jogadores (individual ou em dupla), liga ${room.league} (vitória vale ${room.winPoints} pontos). Abre o link e cai direto na sala: ${url}`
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
  if (TEAM_GAMES.includes(room.game)) {
    const name = (seat) => esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`);
    return `<div class="center muted" style="font-weight:800">
      Rodada ${round} · Duplas: ${name(0)} + ${name(2)} <strong>${ses.wins[0] || 0}</strong>
      × <strong>${ses.wins[1] || 0}</strong> ${name(1)} + ${name(3)}
    </div>`;
  }
  if (room.game === 'domino' && s.teamMode) {
    const name = (seat) => esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`);
    return `<div class="center muted" style="font-weight:800">
      Rodada ${round} · Placar das duplas: ${name(0)} + ${name(2)} <strong>${ses.wins[0] || 0}</strong>
      × <strong>${ses.wins[1] || 0}</strong> ${name(1)} + ${name(3)}
      ${ses.draws ? `· ${ses.draws} empate${ses.draws > 1 ? 's' : ''}` : ''}
    </div>`;
  }
  if (MULTI_GAMES.includes(room.game) && (room.players || []).length > 2) {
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
const LUDO_COLORS = [
  { name: 'Vermelho', hex: '#e11d2e', dark: '#7f1d1d', light: '#fda4af' },
  { name: 'Verde', hex: '#16a34a', dark: '#14532d', light: '#86efac' },
  { name: 'Amarelo', hex: '#facc15', dark: '#854d0e', light: '#fef08a' },
  { name: 'Azul', hex: '#2563eb', dark: '#1e3a8a', light: '#93c5fd' },
];
function multiPlayersHeader() {
  const s = room.state;
  const isLudo = room.game === 'ludo';
  const isDomino = room.game === 'domino';
  const isCards = HAND_GAMES.includes(room.game);
  const chips = (room.players || []).map((pl) => {
    const color = isLudo ? LUDO_COLORS[pl.seat] : null;
    const isTurn = (isLudo || isDomino || isCards) && s && !s.finished && s.turn === pl.seat;
    return `
    <div class="player-box" style="padding:8px 4px;${pl.left ? 'opacity:.45' : ''}${isTurn && color ? `;border-color:${color.hex};box-shadow:0 0 0 2px ${color.hex}` : isTurn ? ';border-color:var(--green2);box-shadow:0 0 0 2px var(--green2)' : ''}">
      <div class="avatar" style="margin:0 auto;width:36px;height:36px;font-size:1rem${color ? `;background:${color.hex}` : ''}">${pl.isBot ? '🤖' : esc((pl.name || '?')[0].toUpperCase())}</div>
      <strong style="font-size:.9rem">${esc(pl.name)}</strong>
      ${color ? `<br><span style="color:${color.hex};font-size:.8rem;font-weight:900">● ${color.name}</span>` : ''}
      ${pl.isHost ? '<br><span class="gold" style="font-size:.78rem;font-weight:900">👑 anfitrião</span>' : ''}
      ${pl.isMe ? '<br><span class="muted" style="font-size:.78rem">(você)</span>' : ''}
      ${pl.left ? '<br><span class="muted" style="font-size:.78rem">saiu</span>' : ''}
      ${isTurn ? `<br><span class="green" style="font-size:.78rem;font-weight:900">${isDomino ? '🁢' : isCards ? '🃏' : '🎲'} vez dele(a)</span>` : ''}
      ${TEAM_GAMES.includes(room.game) ? `<br><span class="muted" style="font-size:.78rem">${pl.seat % 2 === room.seat % 2 ? (pl.isMe ? 'sua dupla' : '🤝 seu parceiro') : 'dupla adversária'}</span>` : ''}
      ${isCards && pl.cardCount !== null && pl.cardCount !== undefined ? `<br><span class="muted" style="font-size:.78rem">🂠 ${pl.cardCount} carta${pl.cardCount === 1 ? '' : 's'}</span>` : ''}
      ${isDomino && s?.teamMode ? `<br><span class="muted" style="font-size:.78rem">${pl.seat % 2 === room.seat % 2 ? (pl.isMe ? 'sua dupla' : '🤝 seu parceiro') : 'dupla adversária'}</span>` : ''}
      ${isDomino && pl.tileCount !== null && pl.tileCount !== undefined ? `<br><span class="muted" style="font-size:.78rem">🁢 ${pl.tileCount} pedra${pl.tileCount === 1 ? '' : 's'}</span>` : ''}
      ${isLudo && pl.pawnsHome !== null && pl.pawnsHome !== undefined ? `<br><span class="muted" style="font-size:.78rem">🏠 ${pl.pawnsHome}/4 no centro</span>` : ''}
      ${room.game === 'bingo' && s && pl.markedCount !== null && pl.markedCount !== undefined ? `<br><span class="muted" style="font-size:.78rem">${pl.markedCount}/25 marcados</span>` : ''}
    </div>`;
  }).join('');
  const turnPlayer = (isLudo || isDomino || isCards) && s && !s.finished ? (room.players || []).find((pl) => pl.seat === s.turn) : null;
  return `
    <div class="center muted" style="font-weight:900">👥 ${room.playerCount}/${room.maxPlayers} jogadores</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(86px,1fr));gap:8px;margin-top:8px">${chips}</div>
    ${sessionLine()}
    <div class="center mt">
      ${room.status === 'waiting' ? `<span class="turn-pill wait-pill">● Sala de espera</span>`
        : s?.finished ? ''
        : isCards ? (s.turn === room.seat
            ? '<span class="turn-pill">🟢 Sua vez!</span>'
            : `<span class="turn-pill wait-pill">⏳ Vez de ${esc(turnPlayer?.name || 'outro jogador')}${TEAM_GAMES.includes(room.game) && s.turn % 2 === room.seat % 2 ? ' (seu parceiro)' : ''}</span>`)
        : isDomino ? (s.turn === room.seat
            ? '<span class="turn-pill">🟢 Sua vez!</span>'
            : `<span class="turn-pill wait-pill">⏳ Vez de ${esc(turnPlayer?.name || 'outro jogador')}${s.teamMode && s.turn % 2 === room.seat % 2 ? ' (seu parceiro)' : ''}</span>`)
        : isLudo ? (s.turn === room.seat
            ? '<span class="turn-pill">🟢 Sua vez!</span>'
            : `<span class="turn-pill wait-pill">⏳ Vez de ${esc(turnPlayer?.name || 'outro jogador')} (${LUDO_COLORS[s.turn].name})</span>`)
        : s?.paused ? '<span class="turn-pill wait-pill">⏸️ Sorteio pausado pelo anfitrião</span>'
        : '<span class="turn-pill">🎱 A bolinha sorteia sozinha!</span>'}
      ${s?.message ? `<div class="gold mt" style="font-weight:800">${esc(s.message)}</div>` : ''}
    </div>`;
}
function playersHeader() {
  if (MULTI_GAMES.includes(room.game)) return multiPlayersHeader();
  if (room.game === 'domino' && (room.mode === 'online' || (room.players || []).length > 2)) return multiPlayersHeader();
  if (SOLO_GAMES.includes(room.game)) {
    const s = room.state;
    return `<div class="center mt">
      <span class="turn-pill">${room.game === 'blackjack' ? '🂡 Você contra a banca' : `${GAMES[room.game].icon} Paciência solo`}</span>
      ${s?.message ? `<div class="gold mt" style="font-weight:800">${esc(s.message)}</div>` : ''}
    </div>${sessionLine()}`;
  }
  const s = room.state;
  const myTurn = s && !s.finished && s.turn === room.seat;
  const box = (name, seat) => `
    <div class="player-box ${s && !s.finished && s.turn === seat ? 'turn' : ''}">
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
  } else if (room.status === 'waiting' && MULTI_GAMES.includes(room.game)) {
    const isLudo = room.game === 'ludo';
    const isDomino = room.game === 'domino';
    const isTruco = TEAM_GAMES.includes(room.game);
    const isPife = room.game === 'pife';
    const label = GAMES[room.game].name.toUpperCase();
    body = `
      <div class="card center" style="border-color:var(--gold)">
        <div class="muted" style="letter-spacing:.25em;font-weight:800">SALA DE ${label} · CÓDIGO</div>
        <div class="code-big">${room.code}</div>
        <p class="muted">Cabem <strong style="color:var(--text)">até ${room.maxPlayers} jogadores</strong> nesta sala.
        Mande o <strong style="color:var(--text)">link de convite</strong>: quem abrir cai direto aqui — só escolhe o nome e entra.</p>
        <p style="font-weight:900">👥 Já estão na sala (${room.playerCount}/${room.maxPlayers}):<br>
          ${(room.players || []).filter((pl) => !pl.left).map((pl) =>
            ((isDomino || HAND_GAMES.includes(room.game)) ? `${pl.seat + 1}. ` : '') + esc(pl.name) + (pl.isHost ? ' 👑' : '')
            + (isTruco ? ` <span class="muted">(dupla ${pl.seat % 2 === 0 ? '1' : '2'})</span>` : '')
            + (isLudo ? ` <span style="color:${LUDO_COLORS[pl.seat].hex}">● ${LUDO_COLORS[pl.seat].name}</span>` : '')
          ).join('<br>')}</p>
        ${isTruco ? '<p class="muted" style="font-size:.9rem">Dupla <strong>2x2</strong>: jogadores <strong>1 + 3</strong> contra <strong>2 + 4</strong> (parceiros de frente, pela ordem de entrada). O computador completa a mesa até 4 se faltar gente.</p>' : ''}
        ${GAME_DESC[room.game] && !isTruco ? `<p class="muted" style="font-size:.9rem">${GAME_DESC[room.game]}</p>` : ''}
        ${isPife ? '<p class="muted" style="font-size:.9rem">De <strong>2 a 4 jogadores</strong>. O anfitrião pode completar a mesa com o computador.</p>' : ''}
        ${isDomino ? '<p class="muted" style="font-size:.9rem">Modo: o anfitrião escolhe ao começar — <strong>individual</strong> (2 a 4 jogadores, cada um por si) ou <strong>em dupla 2x2</strong> (jogadores <strong>1 + 3</strong> contra <strong>2 + 4</strong>, pela ordem de entrada; o computador completa a mesa se faltar gente).</p>' : ''}
        <button class="btn" onclick="shareInvite()">🔗 Compartilhar convite</button>
        <div class="mt"><button class="btn-outline" onclick="copyCode()">📋 Copiar código</button></div>
        ${room.isHost
          ? `${isDomino ? `<label class="mt" style="display:flex;gap:10px;align-items:center;justify-content:center;font-weight:800;cursor:pointer">
               <input type="checkbox" id="teamMode" style="width:22px;height:22px">
               Jogar em dupla (2x2) 🤝</label>` : ''}
             ${room.game !== 'bingo' && !isTruco ? `<label class="mt" style="display:flex;gap:10px;align-items:center;justify-content:center;font-weight:800;cursor:pointer">
               <input type="checkbox" id="fillBots" checked style="width:22px;height:22px">
               Completar a mesa até 4 com o computador 🤖</label>` : ''}
             <div class="mt"><button class="btn-gold" ${room.game === 'bingo' && room.playerCount < 2 ? 'disabled style="opacity:.55"' : ''} onclick="startMulti()">${GAMES[room.game].icon} Começar: ${GAMES[room.game].name}</button></div>
             <p class="muted" style="font-size:.88rem">${room.playerCount < 2
               ? (room.game === 'bingo' ? 'Chame pelo menos mais 1 jogador para começar. (Ou jogue contra o computador no lobby.)'
                         : 'Você pode começar só com computadores ou chamar a galera pelo link.')
               : room.game === 'bingo' ? 'Quando começar, ninguém mais entra nesta rodada e a bolinha sorteia sozinha.'
               : 'Quando começar, ninguém mais entra nesta partida.'}</p>`
          : `<p class="gold" style="font-weight:900">⏳ Aguardando o anfitrião (${esc(room.hostName)}) começar...</p>`}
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
        <p class="muted">${room.maxPlayers > 2 ? 'Quem estava jogando ganhou 10 pontos nesta rodada.' : 'Vocês ganharam 10 pontos cada nesta rodada.'}</p>
        ${sessionLine()}
        ${renderBoard(true)}
        <p class="gold" style="font-weight:900">🔁 Nova rodada começando ${secs > 0 ? `em ${secs}s` : 'agora'}... sem sair da partida!</p>
        <button class="btn mt" onclick="rematchNow()">▶ Jogar de novo agora</button>
        <div class="mt"><button class="btn-outline" onclick="resign()">Sair da partida</button></div>
      </div>`;
  } else if (s?.finished) {
    const iWon = s.winningSeats ? s.winningSeats.includes(room.seat) : s.winner === room.seat;
    const r = s.rematch;
    const iAccepted = !!r?.accepts?.[room.seat];
    const oppAccepted = !!r?.accepts?.[1 - room.seat];
    const secsLeft = r ? Math.max(0, Math.ceil((r.deadline - Date.now()) / 1000)) : 0;
    let actions = '';
    if (MULTI_GAMES.includes(room.game) && room.status === 'playing' && r && !r.expired && r.declinedBy === null) {
      const wantCount = (r.accepts || []).filter(Boolean).length;
      actions = room.isHost || room.mode === 'bot'
        ? `<button class="btn mt" onclick="rematchNow()">▶ Jogar novamente</button>
           <p class="muted">Você é o anfitrião: apertando, a nova rodada começa na mesma sala, com os mesmos jogadores${room.game === 'bingo' ? ' e cartelas novas' : ''}. Prazo: ${secsLeft}s.</p>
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
        ? (room.maxPlayers > 2 ? 'O anfitrião não começou a revanche em 60 segundos. Sessão encerrada.'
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
        <h2>${s.draw ? 'EMPATE!' : (s.teamMode || TEAM_GAMES.includes(room.game)) && iWon ? 'SUA DUPLA VENCEU! 🤝' : iWon ? 'VOCÊ VENCEU!' : (s.teamMode || TEAM_GAMES.includes(room.game)) ? 'A OUTRA DUPLA VENCEU' : room.maxPlayers > 2 && room.winnerName ? `🏆 ${esc(room.winnerName)} venceu!` : 'DERROTA'}</h2>
        <p class="muted">${s.draw ? 'Rodada empatada.' : iWon ? `+${room.winPoints} pontos para você${s.teamMode ? ' e seu parceiro' : ''}!` : '+5 pontos de participação. A próxima é sua!'}</p>
        ${sessionLine()}
        ${renderBoard(true)}
        ${actions}
      </div>`;
  } else {
    body = renderBoard(false) + `
      <div class="row ${room.game === 'sinuca8' ? 'pool-actions' : 'mt'}">
        <button class="btn-ghost" onclick="resign()">${room.maxPlayers > 2 && room.mode === 'online' ? '🚪 Sair da sala' : '🏳️ Desistir'}</button>
        ${room.mode === 'online' && room.maxPlayers === 2 ? '<button class="btn-ghost" onclick="claimAbandon()">⏰ Adversário sumiu</button>' : ''}
      </div>`;
  }
  // Sinuca em partida: modo imersivo — mesa o maior possível, sem o
  // cabeçalho VS gigante nem o menu inferior roubando espaço da mesa.
  const poolLive = room.game === 'sinuca8' && room.status === 'playing' && s && !s.finished;
  $app.classList.toggle('pool-mode', !!poolLive);
  $app.innerHTML = `
    <div class="topbar">
      <button class="btn-ghost btn-sm" onclick="go('home')">← Início</button>
      <strong>${GAMES[room.game].icon} ${GAMES[room.game].name}</strong>
      <span style="display:flex;gap:8px;align-items:center">
        ${poolLive ? `<button class="btn-ghost btn-sm pool-icon-btn" id="poolSoundBtn" onclick="poolToggleSound()" aria-label="Som da sinuca">${poolSoundOn ? '🔊' : '🔇'}</button><button class="btn-ghost btn-sm pool-fs-btn" onclick="poolFullscreen()" aria-label="Tela cheia">⛶</button>` : ''}
        <span class="gold" style="font-weight:900">${room.league}</span>
      </span>
    </div>
    ${poolLive ? '' : playersHeader()}
    ${body}
    ${poolLive ? '' : nav('lobby')}`;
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
    case 'truco': return boardTruco(s, finished);
    case 'blackjack': return boardBlackjack(s, finished);
    case 'pife': return boardPife(s, finished);
    case 'klondike': return boardKlondike(s, finished);
    case 'sinuca8': return boardSinuca(s, finished);
    case 'trucoMineiro': case 'trucoGaucho': return boardTruco(s, finished);
    case 'holdem': case 'omaha': case 'draw5': return boardPoker(s, finished);
    case 'buracoAberto': case 'buracoFechado': case 'buracoSTBL': case 'canastra': return boardMeld(s, finished);
    case 'cacheta': return boardCacheta(s, finished);
    case 'sueca': case 'copas': return boardTrick(s, finished);
    case 'escopa': return boardEscopa(s, finished);
    case 'spider': return boardSpider(s, finished);
    case 'freecell': return boardFreecell(s, finished);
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
  const n = s.hands.length;
  const myHand = s.hands[room.seat] || [];
  const legal = finished ? [] : s.legalMoves;
  const myTurn = !finished && s.turn === room.seat;
  const playable = new Set(legal.filter((m) => m.tile).map((m) => m.tile.join('-')));
  const canDraw = legal.some((m) => m.action === 'draw');
  const canPass = legal.some((m) => m.action === 'pass');
  const selSides = selTile ? legal.filter((m) => m.tile && m.tile.join('-') === selTile.join('-')).map((m) => m.side) : [];
  const nameOf = (seat) => (room.players || []).find((pl) => pl.seat === seat)?.name
    || (seat === 0 ? room.hostName : seat === 1 ? room.guestName : null) || `Jogador ${seat + 1}`;
  const ses = s.session || { wins: [0, 0], draws: 0 };
  const counts = s.handCounts || s.hands.map((h) => h.length);
  const seatBox = (seat, pos) => {
    if (seat === null || seat === undefined || seat >= n) return '<div></div>';
    const backs = Array.from({ length: Math.min(counts[seat], 10) },
      () => '<span class="domino-back"></span>').join('');
    const partner = s.teamMode && seat % 2 === room.seat % 2 && seat !== room.seat;
    return `<div class="domino-seat ${pos} ${!finished && s.turn === seat ? 'turn' : ''} ${partner ? 'partner' : ''}">
      <div class="domino-backs">${backs || '<span class="domino-opp-empty">sem pedras</span>'}</div>
      <small>${partner ? '🤝 ' : ''}${esc(nameOf(seat))}${partner ? ' (parceiro)' : ''}: ${counts[seat]} pedra${counts[seat] === 1 ? '' : 's'}${!finished && s.turn === seat ? ' · vez dele(a)' : ''}</small>
    </div>`;
  };
  // Mesa p/ 4: parceiro (ou quem está de frente) no topo, adversários
  // nas laterais, suas pedras grandes embaixo. Com 3: um de cada lado.
  const topSeat = n === 4 ? (room.seat + 2) % 4 : n === 2 ? 1 - room.seat : null;
  const leftSeat = n >= 3 ? (room.seat + 1) % n : null;
  const rightSeat = n >= 3 ? (room.seat + n - 1) % n : null;
  const score = s.teamMode
    ? `${esc(nameOf(0))} + ${esc(nameOf(2))} <strong>${ses.wins[0] || 0}</strong> × <strong>${ses.wins[1] || 0}</strong> ${esc(nameOf(1))} + ${esc(nameOf(3))}`
    : n > 2
    ? s.hands.map((_, seat) => `${esc(nameOf(seat))} <strong>${ses.wins[seat] || 0}</strong>`).join(' · ')
    : `Você <strong>${ses.wins[room.seat] || 0}</strong> × <strong>${ses.wins[1 - room.seat] || 0}</strong> ${esc(nameOf(1 - room.seat))}`;
  const reveal = finished ? s.hands.map((hand, seat) => seat !== room.seat && hand.length ? `
    <div class="domino-reveal">
      <small>Pedras que sobraram com ${esc(nameOf(seat))}${s.teamMode && seat % 2 === room.seat % 2 ? ' (seu parceiro)' : ''}:</small>
      <div class="domino-reveal-row">${hand.map((t) => `<span class="domino-mini">${handTileSvg(t)}</span>`).join('')}</div>
    </div>` : '').join('') : '';
  const sumsLine = s.sums ? `<p class="domino-sums">${s.draw ? 'Mesa trancada e empate!' : s.teamSums ? 'Fim da rodada em dupla!' : 'Fim da rodada!'}
    Pontos na mão: ${s.hands.map((_, seat) => `${seat === room.seat ? 'você' : esc(nameOf(seat))} <strong>${s.sums[seat]}</strong>`).join(' · ')}
    ${s.teamSums ? `<br>Duplas: ${esc(nameOf(0))} + ${esc(nameOf(2))} <strong>${s.teamSums[0]}</strong> × <strong>${s.teamSums[1]}</strong> ${esc(nameOf(1))} + ${esc(nameOf(3))}` : ''}</p>` : '';
  return `<div class="domino-table">
    <div class="domino-top">
      <div class="domino-score" title="Placar da sessão">${s.teamMode ? '🤝 Duplas: ' : ''}${score}</div>
      ${seatBox(topSeat, 'top')}
      <button class="domino-pile ${canDraw ? 'can-draw' : ''}" ${canDraw ? `onclick="sendMove({action:'draw'})"` : 'disabled'}
        title="${canDraw ? 'Comprar do monte' : 'Monte'}">
        <span class="domino-back pile-back"></span>
        <small>Monte<br><strong>${s.pileCount}</strong></small>
      </button>
    </div>
    <div class="domino-middle">
      ${seatBox(leftSeat, 'side')}
      <div class="domino-chain-wrap">
        ${s.chain.length ? dominoChainSvg(s, selSides)
          : `<div class="domino-empty">${myTurn ? 'A mesa está vazia.<br>Toque numa pedra sua para começar!' : 'A mesa está vazia.<br>Aguardando a primeira pedra...'}</div>`}
      </div>
      ${seatBox(rightSeat, 'side')}
    </div>
    ${s.chain.length ? `<p class="domino-ends">Pontas: <strong>${s.left}</strong> ⬅ ➡ <strong>${s.right}</strong>${selSides.length ? ' · toque no <strong>＋</strong> para jogar' : ''}</p>` : ''}
    ${reveal}
    ${sumsLine}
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

// --- Ludo clássico (tabuleiro 15x15, até 4 jogadores)
// Assentos/cores: 0 vermelho (sup. esq.), 1 verde (sup. dir.),
// 2 amarelo (inf. dir.), 3 azul (inf. esq.) — como no modelo clássico.
const LUDO_TRACK = [
  [1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],
  [8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],
  [14,7],[14,8],[13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],
  [7,14],[6,14],[6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],
  [0,7],[0,6],
];
const LUDO_HOME = [
  [[1,7],[2,7],[3,7],[4,7],[5,7]],
  [[7,1],[7,2],[7,3],[7,4],[7,5]],
  [[13,7],[12,7],[11,7],[10,7],[9,7]],
  [[7,13],[7,12],[7,11],[7,10],[7,9]],
];
const LUDO_BASE = [[0,0],[9,0],[9,9],[0,9]]; // canto da base de cada cor
const LUDO_STARTS = [0, 13, 26, 39];
const LUDO_SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
function ludoPawnPos(p, prog, idx) {
  if (prog === -1) {
    const [bx, by] = LUDO_BASE[p];
    return [bx + 1.7 + (idx % 2) * 2.6, by + 1.7 + Math.floor(idx / 2) * 2.6];
  }
  if (prog === 56) {
    const c = [[6.85,7.5],[7.5,6.85],[8.15,7.5],[7.5,8.15]][p];
    return [c[0] + (idx % 2 - .5) * .34, c[1] + (Math.floor(idx / 2) - .5) * .34];
  }
  if (prog >= 51) { const [x, y] = LUDO_HOME[p][prog - 51]; return [x + .5, y + .5]; }
  const [x, y] = LUDO_TRACK[(LUDO_STARTS[p] + prog) % 52];
  return [x + .5, y + .5];
}
let lastLudoAnimKey = '';
function ludoPawnSvg(p, idx, x, y, scale, movable, anim = null) {
  const c = LUDO_COLORS[p];
  const moveAnim = anim
    ? `<animateTransform attributeName="transform" type="translate"
        values="${anim.values}" keyTimes="${anim.keyTimes}" calcMode="linear"
        dur="${anim.dur}s" begin="0s" fill="freeze"/>`
    : '';
  return `<g class="ludo-pawn ${movable ? 'movable' : ''}" transform="translate(${x} ${y}) scale(${scale})"
      ${movable ? `onclick="sendMove({pawn:${idx}})" role="button" aria-label="Mover peão ${idx + 1} ${c.name}"` : ''}>
    <g>${moveAnim}
    ${movable ? `<circle class="ludo-halo" cy="-0.08" r="0.58">
        <animate attributeName="r" values="0.52;0.66;0.52" dur="0.8s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.55;0.18;0.55" dur="0.8s" repeatCount="indefinite"/>
      </circle><circle class="ludo-hit" cy="-0.08" r="0.66"/>` : ''}
    <g class="ludo-pawn-body">
      ${movable ? '<animateTransform attributeName="transform" type="translate" values="0 0;0 -0.09;0 0" dur="0.7s" repeatCount="indefinite"/>' : ''}
      <ellipse class="ludo-pawn-shadow" cx="0" cy="0.52" rx="0.37" ry="0.10"/>
      <path d="M-0.37 0.43 Q0 0.59 0.37 0.43 L0.26 0.10 Q0 0.20 -0.26 0.10 Z"
        fill="url(#ludoPawnGrad${p})" stroke="${c.dark}" stroke-width="0.05" stroke-linejoin="round"/>
      <path d="M-0.23 0.17 C-0.19 -0.02 -0.16 -0.11 -0.13 -0.20 L0.13 -0.20 C0.16 -0.11 0.19 -0.02 0.23 0.17 Q0 0.26 -0.23 0.17 Z"
        fill="url(#ludoPawnGrad${p})" stroke="${c.dark}" stroke-width="0.045" stroke-linejoin="round"/>
      <ellipse cx="0" cy="-0.12" rx="0.21" ry="0.065" fill="${c.dark}" opacity="0.88"/>
      <ellipse cx="0" cy="-0.145" rx="0.19" ry="0.045" fill="#fff" opacity="0.38"/>
      <circle cy="-0.39" r="0.31" fill="url(#ludoPawnGrad${p})" stroke="${c.dark}" stroke-width="0.05"/>
      <ellipse cx="-0.12" cy="-0.52" rx="0.11" ry="0.055" fill="#fff" opacity="0.62" transform="rotate(-28 -0.12 -0.52)"/>
      <circle cy="-0.39" r="0.175" fill="#fff" stroke="${c.dark}" stroke-width="0.035"/>
      <text y="-0.315" text-anchor="middle" font-size="0.22" font-weight="900" fill="${c.dark}">${idx + 1}</text>
    </g>
    </g>
  </g>`;
}
let lastLudoDiceSeq = '';
function ludoDiceHtml(value, seq = null) {
  if (!value) return '<div class="ludo-dice empty">?</div>';
  const pips = { 1:[4], 2:[0,8], 3:[0,4,8], 4:[0,2,6,8], 5:[0,2,4,6,8], 6:[0,2,3,5,6,8] }[value];
  // Anima só quando é uma rolagem nova (seq muda), não a cada atualização.
  const key = seq === null ? '' : `${room?.code || ''}:${seq}`;
  const rolling = key && key !== lastLudoDiceSeq;
  if (rolling) lastLudoDiceSeq = key;
  return `<div class="ludo-dice-wrap"><div class="ludo-dice ${rolling ? 'rolling' : ''}" aria-label="Dado: ${value}">${Array.from({ length: 9 }, (_, i) =>
    `<span class="${pips.includes(i) ? 'pip' : ''}"></span>`).join('')}</div><span class="ludo-dice-num">${value}</span></div>`;
}
function boardLudo(s, finished) {
  const movable = finished ? [] : s.legalMoves.filter((m) => m.pawn !== undefined).map((m) => m.pawn);
  const myTurn = !finished && s.turn === room.seat;
  let svg = '<svg class="ludo-svg" viewBox="-0.35 -0.35 15.7 15.7" role="img" aria-label="Tabuleiro de ludo">';
  svg += `<defs>${LUDO_COLORS.map((c, p) => `
    <radialGradient id="ludoPawnGrad${p}" cx="32%" cy="24%" r="82%">
      <stop offset="0%" stop-color="${c.light}"/>
      <stop offset="42%" stop-color="${c.hex}"/>
      <stop offset="100%" stop-color="${c.dark}"/>
    </radialGradient>`).join('')}</defs>`;
  svg += '<rect x="-0.35" y="-0.35" width="15.7" height="15.7" rx="0.35" fill="#5b6470"/>';
  svg += '<rect x="0" y="0" width="15" height="15" fill="#fff"/>';
  // Pista em cruz
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const inCross = (x >= 6 && x <= 8) || (y >= 6 && y <= 8);
    const inCenter = x >= 6 && x <= 8 && y >= 6 && y <= 8;
    if (!inCross || inCenter) continue;
    let fill = '#fff';
    LUDO_HOME.forEach((cells, p) => { if (cells.some(([hx, hy]) => hx === x && hy === y)) fill = LUDO_COLORS[p].hex; });
    LUDO_STARTS.forEach((abs, p) => {
      const [sx, sy] = LUDO_TRACK[abs];
      if (sx === x && sy === y) fill = LUDO_COLORS[p].hex;
    });
    svg += `<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}" stroke="#9ca3af" stroke-width="0.035"/>`;
  }
  // Casas seguras (estrela) e setas de entrada do corredor final
  for (const abs of LUDO_SAFE) {
    if (LUDO_STARTS.includes(abs)) continue;
    const [x, y] = LUDO_TRACK[abs];
    svg += `<text x="${x + .5}" y="${y + .72}" text-anchor="middle" font-size="0.62" fill="#6b7280">★</text>`;
  }
  const arrows = [[0,7,'▶',0],[7,0,'▼',1],[14,7,'◀',2],[7,14,'▲',3]];
  for (const [x, y, ch, p] of arrows)
    svg += `<text x="${x + .5}" y="${y + .7}" text-anchor="middle" font-size="0.55" fill="${LUDO_COLORS[p].hex}">${ch}</text>`;
  // Bases nos cantos: quadrado da cor, miolo branco, círculo com estrela e 4 vagas
  for (let p = 0; p < 4; p++) {
    const [bx, by] = LUDO_BASE[p], c = LUDO_COLORS[p];
    svg += `<rect x="${bx}" y="${by}" width="6" height="6" fill="${c.hex}" stroke="#9ca3af" stroke-width="0.04"/>`;
    svg += `<rect x="${bx + .75}" y="${by + .75}" width="4.5" height="4.5" rx="0.18" fill="#fff"/>`;
    svg += `<circle cx="${bx + 3}" cy="${by + 3}" r="1.02" fill="${c.hex}"/>`;
    svg += `<text x="${bx + 3}" y="${by + 3.42}" text-anchor="middle" font-size="1.25" fill="#fff">★</text>`;
    for (let i = 0; i < 4; i++) {
      const [x, y] = ludoPawnPos(p, -1, i);
      svg += `<circle cx="${x}" cy="${y}" r="0.56" fill="#fff" stroke="#d1d5db" stroke-width="0.045"/>`;
      svg += `<text x="${x}" y="${y + .2}" text-anchor="middle" font-size="0.5" fill="${c.hex}">★</text>`;
    }
  }
  // Centro em 4 triângulos coloridos
  const tris = [
    ['6,6 6,9 7.5,7.5', 0], ['6,6 9,6 7.5,7.5', 1],
    ['9,6 9,9 7.5,7.5', 2], ['6,9 9,9 7.5,7.5', 3],
  ];
  for (const [pts, p] of tris)
    svg += `<polygon points="${pts}" fill="${LUDO_COLORS[p].hex}" stroke="#fff" stroke-width="0.05"/>`;
  // Peões grandes; empilhados na mesma casa ficam em grade, menores e legíveis.
  const placed = [];
  s.pawns.forEach((pawns, p) => pawns.forEach((prog, idx) => {
    const [x, y] = ludoPawnPos(p, prog, idx);
    placed.push({ p, idx, prog, x, y, scale: prog === -1 ? 1 : prog === 56 ? .58 : .94,
      key: `${x.toFixed(2)},${y.toFixed(2)}` });
  }));
  const groups = {};
  placed.forEach((pl) => { (groups[pl.key] = groups[pl.key] || []).push(pl); });
  Object.values(groups).forEach((group) => {
    if (group.length < 2 || group[0].prog === -1 || group[0].prog === 56) return;
    const cols = Math.ceil(Math.sqrt(group.length));
    const rows = Math.ceil(group.length / cols);
    const gap = group.length <= 4 ? .40 : .34;
    group.forEach((pl, i) => {
      pl.x += ((i % cols) - (cols - 1) / 2) * gap;
      pl.y += (Math.floor(i / cols) - (rows - 1) / 2) * gap;
      pl.scale = group.length === 2 ? .74 : group.length <= 4 ? .67 : group.length <= 9 ? .53 : .45;
    });
  });
  // Anima só o último movimento, casa por casa, uma vez por jogada. A posição
  // final já vem do servidor; a animação é apenas visual e não afeta a vez.
  const lm = s.lastMove;
  if (lm && lm.pawn !== undefined && lm.from !== undefined && lm.to !== undefined) {
    const animKey = `${room.code}:${s.round || 1}:${s.moveCount || ''}:${lm.player}:${lm.pawn}:${lm.from}:${lm.to}`;
    const target = placed.find((pl) => pl.p === lm.player && pl.idx === lm.pawn);
    if (target && animKey !== lastLudoAnimKey) {
      lastLudoAnimKey = animKey;
      const points = [];
      if (lm.from === -1) points.push(ludoPawnPos(lm.player, -1, lm.pawn));
      else for (let prog = lm.from; prog < lm.to; prog++) points.push(ludoPawnPos(lm.player, prog, lm.pawn));
      points.push([target.x, target.y]);
      if (points.length > 1) {
        const values = points.map(([x, y]) =>
          `${((x - target.x) / target.scale).toFixed(3)} ${((y - target.y) / target.scale).toFixed(3)}`).join(';');
        const keyTimes = points.map((_, i) => (i / (points.length - 1)).toFixed(3)).join(';');
        target.anim = { values, keyTimes,
          dur: lm.from === -1 ? .45 : Math.min(1.1, .2 * Math.max(1, lm.dice || points.length - 1)) };
      }
    }
  }
  placed.sort((a, b) => (a.p === room.seat && movable.includes(a.idx) ? 1 : 0)
    - (b.p === room.seat && movable.includes(b.idx) ? 1 : 0));
  for (const pl of placed)
    svg += ludoPawnSvg(pl.p, pl.idx, pl.x, pl.y, pl.scale,
      pl.p === room.seat && movable.includes(pl.idx), pl.anim);
  svg += '</svg>';

  const nameOf = (seat) => (room.players || []).find((pl) => pl.seat === seat)?.name || LUDO_COLORS[seat].name;
  const standings = s.pawns.map((pawns, p) => ({
    p, home: pawns.filter((x) => x === 56).length,
    total: pawns.reduce((a, x) => a + Math.max(0, x), 0),
  })).sort((a, b) => b.home - a.home || b.total - a.total);
  const order = finished && s.finishOrder?.length ? s.finishOrder : standings.map((x) => x.p);
  // Última rolagem guardada no servidor: aparece para TODOS na sala
  // (quem rolou, a cor e o número), destacada por alguns segundos e
  // fixa até a próxima rolagem. Histórico curto: últimas 5.
  const last = s.lastRollInfo || (s.lastRoll ? { player: s.turn, value: s.lastRoll } : null);
  const fresh = !!(last?.at && Date.now() - last.at < 4000);
  const history = (s.rollHistory || []).slice(-5).reverse();
  const rollLabel = (r) => `🎲 <strong style="color:${LUDO_COLORS[r.player].dark}">${esc(nameOf(r.player))}</strong> (${LUDO_COLORS[r.player].name.toLowerCase()}) tirou <strong>${r.value}</strong>`;
  return `<div class="ludo-wrap">
    <p class="center" style="margin:0 0 8px">Você é o <strong style="color:${LUDO_COLORS[room.seat].hex}">● ${LUDO_COLORS[room.seat].name}</strong>
      · ${s.pawns.length} jogadores na mesa</p>
    ${svg}
    <div class="ludo-controls">
      ${ludoDiceHtml(last?.value || s.dice || s.lastRoll, last?.seq)}
      <div style="flex:1">
        ${last ? `<p class="ludo-last-roll ${fresh ? 'fresh' : ''}" style="border-color:${LUDO_COLORS[last.player].hex}">${rollLabel(last)}</p>`
               : `<p class="muted" style="margin:0;font-weight:800">Ninguém rolou o dado ainda.</p>`}
        ${myTurn && s.phase === 'roll' ? `<button class="btn" onclick="sendMove({action:'roll'})">🎲 Rolar o dado</button>` : ''}
        ${myTurn && s.phase === 'move' ? `<p class="gold" style="font-weight:900;margin:6px 0 0">Você tirou ${s.dice}! Toque num peão brilhando para mover.</p>` : ''}
        ${!finished && !myTurn ? `<p class="muted" style="margin:6px 0 0">${s.phase === 'move'
          ? `<strong style="color:${LUDO_COLORS[s.turn].hex}">${esc(nameOf(s.turn))}</strong> está escolhendo o peão...`
          : `Vez de <strong style="color:${LUDO_COLORS[s.turn].hex}">${esc(nameOf(s.turn))} (${LUDO_COLORS[s.turn].name})</strong> rolar o dado`}</p>` : ''}
        ${finished ? `<p class="gold" style="font-weight:900;margin:6px 0 0">🏁 Ordem de chegada: ${order.map((seat, i) =>
          `${i + 1}º ${esc(nameOf(seat))} (${LUDO_COLORS[seat].name})`).join(' · ')}</p>` : ''}
      </div>
    </div>
    ${history.length > 1 ? `<div class="ludo-roll-history"><span class="muted">Últimas rolagens:</span>
      ${history.map((r) => `<span class="ludo-roll-chip" style="border-color:${LUDO_COLORS[r.player].hex}"><i style="background:${LUDO_COLORS[r.player].hex}"></i>${esc(nameOf(r.player))} 🎲 ${r.value}</span>`).join('')}
    </div>` : ''}
    <div class="ludo-standings">
      ${standings.map(({ p, home }) => `<span class="${s.turn === p && !finished ? 'turn' : ''}">
        <i style="background:${LUDO_COLORS[p].hex}"></i>${esc(nameOf(p))} · 🏠 ${home}/4</span>`).join('')}
    </div>
    <p class="center muted" style="font-size:.88rem;margin:8px 0 0">Tire <strong>1 ou 6</strong> para sair da base
    (só o 6 dá turno extra). Capture caindo na casa do adversário (★ é casa segura).
    Tirar 6, capturar ou chegar ao centro dá turno extra.
    Leve os 4 peões ao centro — o último passo precisa do número exato!</p>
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
        ${finished ? '' : s.paused ? '· ⏸️ sorteio pausado' : `· próxima bola em ${secsNext}s (sorteia sozinha a cada ${((s.drawIntervalMs || 2000) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}s)`}</p>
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
      <button class="btn-ghost btn-sm" onclick="bingoControl('speed','devagar')">🐢 Devagar (3s)</button>
      <button class="btn-ghost btn-sm" onclick="bingoControl('speed','normal')">🎱 Normal (2s)</button>
      <button class="btn-ghost btn-sm" onclick="bingoControl('speed','rapido')">⚡ Rápido (1,2s)</button>
    </div>` : ''}`}
    <h4 class="center" style="margin:16px 0 6px">Globo — bolas que já saíram</h4>
    <div class="center" style="max-width:420px;margin:0 auto">
      ${Array.from({ length: 75 }, (_, i) => i + 1).map((n) =>
        `<span class="ball ${n === last ? 'last' : ''}" style="width:30px;height:30px;font-size:.82rem;${drawnSet.has(n) ? '' : 'opacity:.22'}">${n}</span>`).join('')}
    </div>
  </div>`;
}


// ------------------------------------------------------------------ CARTAS + SINUCA (Fase 1)
const isRedSuit = (c) => c && (c.s === '♥' || c.s === '♦');
function playingCard(c, opts = {}) {
  if (!c) return '<div class="pcard empty"></div>';
  if (c.hidden) return '<div class="pcard back">👑</div>';
  const cls = `pcard ${isRedSuit(c) ? 'red' : 'black'} ${opts.sel ? 'sel' : ''} ${opts.small ? 'small' : ''}`;
  const click = opts.onclick ? `onclick="${opts.onclick}" role="button"` : '';
  return `<div class="${cls}" ${click}>
    <span class="pc-corner">${c.r}<br>${c.s}</span>
    <span class="pc-mid">${c.s}</span>
    <span class="pc-corner bottom">${c.r}<br>${c.s}</span>
  </div>`;
}
const cardBacks = (n) => Array.from({ length: n }, () => '<div class="pcard back small">👑</div>').join('');

// --- Truco Paulista
function boardTruco(s, finished) {
  const myTurn = !finished && s.turn === room.seat;
  const pending = s.pendingRaise;
  const name = (seat) => esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`);
  const raiseLabel = pending ? { 3: 'TRUCO!', 6: 'SEIS!', 9: 'NOVE!', 12: 'DOZE!' }[pending.proposed] : '';
  let actions = '';
  if (!finished && s.phase === 'handEnd') {
    actions = `<button class="btn-gold mt" onclick="sendMove({action:'nextHand'})">▶ Próxima mão</button>`;
  } else if (!finished && pending && myTurn) {
    actions = `<div class="row mt">
      <button class="btn" onclick="sendMove({action:'accept'})">✅ Aceitar ${pending.proposed}</button>
      <button class="btn-outline" onclick="sendMove({action:'fold'})">🏃 Correr</button>
      ${pending.proposed < 12 ? `<button class="btn-gold" onclick="sendMove({action:'reraise'})">🔥 Pedir ${pending.proposed === 3 ? 6 : pending.proposed === 6 ? 9 : 12}</button>` : ''}
    </div>`;
  } else if (!finished && myTurn) {
    const canRaise = (s.legalMoves || []).some((m) => m.action === 'raise');
    actions = `<p class="center muted">Toque numa carta para jogar.${canRaise ? ' Ou peça truco!' : ''}</p>
      ${canRaise ? `<div class="center"><button class="btn-gold" onclick="sendMove({action:'raise'})">🔥 ${s.stake === 1 ? 'TRUCO!' : `Pedir ${s.stake === 3 ? 6 : s.stake === 6 ? 9 : 12}!`}</button></div>` : ''}`;
  }
  return `<div class="card felt">
    <div class="center" style="font-weight:900;font-size:1.05rem">
      Placar: <span class="gold">${s.score[0]}</span> × <span class="gold">${s.score[1]}</span>
      <span class="muted">· mão ${s.handNumber} vale ${s.stake}${s.maoDeOnze ? ' (mão de onze)' : ''}</span>
    </div>
    <div class="center muted" style="font-size:.9rem">
      ${name(0)} + ${name(2)} <strong>contra</strong> ${name(1)} + ${name(3)} · primeiro a 12
    </div>
    <div class="truco-table mt">
      ${s.vira ? `<div class="center">
        <div class="muted" style="font-size:.85rem;font-weight:800">VIRA</div>
        ${playingCard(s.vira)}
        <div class="gold" style="font-weight:900;font-size:.9rem">Manilha: ${s.manilha}</div>
      </div>` : `<div class="center">
        <div class="muted" style="font-size:.85rem;font-weight:800">MANILHAS FIXAS</div>
        <div class="gold" style="font-weight:900;font-size:.95rem">${room.game === 'trucoMineiro' ? '4♣ &gt; 7♥ &gt; A♠ &gt; 7♦' : 'A♠ &gt; A♣ &gt; 7♠ &gt; 7♦'}</div>
      </div>`}
      <div class="truco-trick">
        ${(s.trick.length ? s.trick : (s.lastTrick?.cards || [])).map((t) => `
          <div class="center"><div class="muted" style="font-size:.78rem;font-weight:800">${name(t.seat)}</div>${playingCard(t.card, { small: true })}</div>`).join('')
          || '<p class="muted center">Mesa vazia — quem começa joga a primeira carta.</p>'}
      </div>
    </div>
    <div class="center muted" style="font-size:.9rem">
      Vazas desta mão: ${s.trickResults.map((r) => r === null ? '🤝 canga' : `dupla ${r + 1}`).join(' · ') || 'nenhuma ainda'}
      ${pending ? `<br><strong class="gold" style="font-size:1.15rem">🔥 ${raiseLabel}</strong> ${name(pending.bySeat)} pediu ${pending.proposed}!` : ''}
    </div>
    <h4 class="center" style="margin:14px 0 6px">Suas cartas</h4>
    <div class="hand-row">
      ${(s.myHand || []).map((c, i) => playingCard(c, {
        onclick: myTurn && !pending && s.phase === 'play' ? `sendMove({action:'play',index:${i}})` : '',
      })).join('') || '<span class="muted">Sem cartas nesta mão.</span>'}
    </div>
    ${actions}
    <p class="center muted" style="font-size:.88rem">${esc(s.help || 'Manilhas são as cartas logo acima da vira (paus > copas > espadas > ouros). Mão vale 1; truco 3, seis 6, nove 9, doze 12. Na mão de onze (dupla com 11) a mão vale 3 e não pode pedir truco.')}</p>
  </div>`;
}

// --- Blackjack (21)
function boardBlackjack(s, finished) {
  let actions = '';
  if (!finished && s.phase === 'bet') {
    actions = `<h4 class="center">Sua aposta (fichas de pontos, sem dinheiro)</h4>
      <div class="row mt" style="justify-content:center;flex-wrap:wrap">
        ${(s.legalMoves || []).map((m) => `<button class="btn-gold" style="flex:0 1 auto" onclick="sendMove({action:'bet',amount:${m.amount}})">${m.amount} fichas</button>`).join('')}
      </div>`;
  } else if (!finished && s.phase === 'play') {
    actions = `<div class="row mt">
      <button class="btn" onclick="sendMove({action:'hit'})">🂡 Pedir carta</button>
      <button class="btn-outline" onclick="sendMove({action:'stand'})">✋ Parar</button>
      ${(s.legalMoves || []).some((m) => m.action === 'double')
        ? `<button class="btn-gold" onclick="sendMove({action:'double'})">⏫ Dobrar</button>` : ''}
    </div>`;
  }
  return `<div class="card felt">
    <div class="center" style="font-weight:900">💰 Saldo da sessão: <span class="gold">${s.balance} fichas</span>
      ${s.bet ? `<span class="muted">· aposta: ${s.bet}${s.doubled ? ' (dobrada)' : ''}</span>` : ''}</div>
    <h4 class="center" style="margin:14px 0 6px">Banca ${s.dealerValue !== null && s.dealerValue !== undefined ? `· ${s.dealerValue}${s.phase !== 'done' && s.dealerCards.length ? '+' : ''}` : ''}</h4>
    <div class="hand-row">${(s.dealerCards || []).map((c) => playingCard(c)).join('') || '<span class="muted">Aguardando aposta...</span>'}</div>
    <h4 class="center" style="margin:14px 0 6px">Você ${s.playerValue !== null && s.playerValue !== undefined ? `· ${s.playerValue}` : ''}</h4>
    <div class="hand-row">${(s.playerCards || []).map((c) => playingCard(c)).join('') || '<span class="muted">Escolha a aposta para receber as cartas.</span>'}</div>
    ${actions}
    <p class="center muted" style="font-size:.88rem">Chegue perto de 21 sem estourar. A banca para em todo 17.
    Blackjack natural (Ás + carta de 10) paga 3:2 nas fichas. Fichas são só da sessão — sem dinheiro.</p>
  </div>`;
}

// --- Pife
function boardPife(s, finished) {
  const myTurn = !finished && s.turn === room.seat;
  const canBeatIdx = new Set((s.legalMoves || []).filter((m) => m.canBeat).map((m) => m.index));
  let actions = '';
  if (!finished && myTurn && s.phase === 'draw') {
    actions = `<div class="row mt">
      <button class="btn" onclick="sendMove({action:'drawStock'})">🂠 Comprar do monte (${s.stockCount})</button>
      <button class="btn-outline" onclick="sendMove({action:'drawDiscard'})">♻️ Pegar o descarte</button>
    </div>`;
  } else if (!finished && myTurn && s.phase === 'discard') {
    actions = `<p class="center muted">Toque na carta que quer descartar.${canBeatIdx.size ? ' <strong class="gold">Você pode BATER!</strong> Toque na carta destacada.' : ''}</p>`;
  }
  return `<div class="card felt">
    <div class="row" style="justify-content:center;gap:26px">
      <div class="center"><div class="muted" style="font-size:.85rem;font-weight:800">MONTE (${s.stockCount})</div>
        <div class="pcard back">👑</div></div>
      <div class="center"><div class="muted" style="font-size:.85rem;font-weight:800">DESCARTE</div>
        ${playingCard(s.discardTop)}</div>
    </div>
    ${finished && s.revealedHands ? `<h4 class="center mt">Mãos reveladas</h4>
      ${s.revealedHands.map((h, seat) => `<div class="center muted" style="font-size:.9rem;font-weight:800">${esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`)}</div>
        <div class="hand-row small-hand">${h.map((c) => playingCard(c, { small: true })).join('')}</div>`).join('')}` : ''}
    <h4 class="center" style="margin:14px 0 6px">Suas cartas (${(s.myHand || []).length})</h4>
    <div class="hand-row pife-hand">
      ${(s.myHand || []).map((c, i) => playingCard(c, {
        small: true, sel: canBeatIdx.has(i),
        onclick: myTurn && s.phase === 'discard'
          ? `sendMove({action:'discard',index:${i}${canBeatIdx.has(i) ? ',declare:true' : ''}})` : '',
      })).join('')}
    </div>
    ${actions}
    <p class="center muted" style="font-size:.88rem">Bata ficando com 9 cartas em <strong>3 jogos</strong>: trinca (mesmo valor, naipes diferentes)
    ou sequência do mesmo naipe (Ás vale A-2-3 ou Q-K-A). Sem coringa.</p>
  </div>`;
}

// --- Paciência Klondike
let klonSel = null; // {type:'waste'|'foundation'|'tableau', index, cardIndex}
window.klonSelect = (type, index, cardIndex) => {
  if (klonSel && klonSel.type === type && klonSel.index === index && klonSel.cardIndex === cardIndex) klonSel = null;
  else klonSel = { type, index, cardIndex };
  renderRoom(false);
};
window.klonDest = async (type, index) => {
  if (!klonSel) return toast('Primeiro toque numa carta para selecionar.');
  const from = { ...klonSel };
  klonSel = null;
  await sendMove({ action: 'move', from, to: { type, index } });
};
window.klonAutoFoundation = async () => {
  const s = room.state;
  // Tenta mandar a carta selecionada (ou o topo do descarte) p/ uma fundação.
  const from = klonSel || (s.wasteTop ? { type: 'waste', index: 0 } : null);
  if (!from) return toast('Selecione uma carta primeiro.');
  klonSel = null;
  for (let i = 0; i < 4; i++) {
    try {
      room = await api(`/api/rooms/${room.code}/move`, { method: 'POST', body: { move: { action: 'move', from, to: { type: 'foundation', index: i } } } });
      renderRoom(false);
      if (room.state?.finished) refreshMe();
      return;
    } catch { /* tenta a próxima fundação */ }
  }
  toast('Essa carta ainda não vai para a fundação.');
  renderRoom(false);
};
function boardKlondike(s, finished) {
  const secs = Math.max(0, Math.floor((Date.now() - (s.startedAt || Date.now())) / 1000));
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const isSel = (type, index, cardIndex) => klonSel && klonSel.type === type && klonSel.index === index
    && (cardIndex === undefined || klonSel.cardIndex === cardIndex);
  return `<div class="card felt klondike">
    <div class="center" style="font-weight:900">Movimentos: <span class="gold">${s.moves}</span>
      <span class="muted">· tempo ${time} · fundações ${s.foundations.reduce((a, f) => a + f.length, 0)}/52</span></div>
    <div class="klon-top mt">
      <div class="center">
        <div class="muted klon-label">MONTE (${s.stockCount})</div>
        ${s.stockCount ? `<div class="pcard back" onclick="sendMove({action:'draw'})" role="button">👑</div>`
          : `<div class="pcard empty" onclick="sendMove({action:'draw'})" role="button">↻</div>`}
      </div>
      <div class="center">
        <div class="muted klon-label">DESCARTE</div>
        ${s.wasteTop ? playingCard(s.wasteTop, { sel: isSel('waste', 0), onclick: "klonSelect('waste',0)" })
          : '<div class="pcard empty"></div>'}
      </div>
      <div class="klon-foundations">
        ${s.foundations.map((f, i) => `<div class="center">
          <div class="muted klon-label">${['♠', '♥', '♦', '♣'][i]}</div>
          ${f.length ? playingCard(f[f.length - 1], { sel: isSel('foundation', i), onclick: `klonDest('foundation',${i})` })
            : `<div class="pcard empty" onclick="klonDest('foundation',${i})" role="button">A</div>`}
        </div>`).join('')}
      </div>
    </div>
    <div class="klon-tableau mt">
      ${s.tableau.map((pile, col) => `<div class="klon-col">
        ${pile.length ? pile.map((c, i) => c.up
          ? `<div class="klon-card" style="margin-top:${i ? -46 : 0}px">${playingCard(c, {
              sel: isSel('tableau', col, i),
              onclick: klonSel && !(klonSel.type === 'tableau' && klonSel.index === col) && i === pile.length - 1
                ? `klonDest('tableau',${col})` : `klonSelect('tableau',${col},${i})`,
            })}</div>`
          : `<div class="klon-card" style="margin-top:${i ? -46 : 0}px"><div class="pcard back">👑</div></div>`).join('')
          : `<div class="pcard empty" onclick="klonDest('tableau',${col})" role="button">K</div>`}
      </div>`).join('')}
    </div>
    ${finished ? '' : `<div class="row mt" style="flex-wrap:wrap">
      <button class="btn-ghost" onclick="klonAutoFoundation()">⬆️ Mandar p/ fundação</button>
      <button class="btn-ghost" onclick="sendMove({action:'undo'})" ${s.undoCount ? '' : 'disabled style="opacity:.5"'}>↩️ Desfazer</button>
      <button class="btn-ghost" onclick="if(confirm('Começar um jogo novo?'))sendMove({action:'newGame'})">🔄 Novo jogo</button>
    </div>
    <p class="center muted" style="font-size:.88rem">Toque numa carta e depois no destino. Tableau: cores alternadas em ordem decrescente;
    fundações por naipe do Ás ao Rei; só Rei entra em coluna vazia. Comprar 1 carta do monte.</p>`}
  </div>`;
}

// --- Sinuca Bola 8 (experiência mobile: mesa em tela cheia, mira por
// arrasto suave, força puxando e soltando, som/vibração e animação 60fps)
let poolAim = { angle: 0, targetAngle: 0, power: 0.55 };
let poolAnimatedSeq = 0;
let poolShooting = false;
let poolAnimating = false; // animando a tacada (quadros do servidor)
let poolAimKey = null; // mira automática uma vez por vez/tacada
let poolBannerKey = null;
let poolDrag = null; // arrasto de mira / bola na mão em andamento
let poolCharging = null; // puxando a barra de força
let poolPlace = null; // bola na mão: {x, y, valid} arrastável
let poolFineTimer = null;
const poolSpin = new Map(); // rolamento visual de cada bola (ângulo acumulado)
let poolSoundOn = true;
try { poolSoundOn = localStorage.getItem('arena_pool_sound') !== 'off'; } catch { /* sem armazenamento */ }
let poolAudioCtx = null;
function poolAudio() {
  if (!poolSoundOn) return null;
  try {
    if (!poolAudioCtx) poolAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (poolAudioCtx.state === 'suspended') poolAudioCtx.resume();
    return poolAudioCtx;
  } catch { return null; }
}
// Sons gerados na hora (sem arquivos): tacada, clique de bolas, caçapa, falta, vitória.
function poolSound(kind, vol = 0.5) {
  const ctx = poolAudio();
  if (!ctx) return;
  const t = ctx.currentTime;
  const tone = (freq, dur, gain, type = 'sine', slideTo = null, at = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t + at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + at + dur);
    g.gain.setValueAtTime(gain, t + at);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
    o.connect(g).connect(ctx.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
  };
  const noise = (dur, gain, freq, at = 0) => {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.1;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(ctx.destination); src.start(t + at);
  };
  const v = Math.min(1, Math.max(0.05, vol));
  if (kind === 'strike') { noise(0.05, 0.5 * v, 2600); tone(190, 0.07, 0.25 * v, 'triangle', 90); }
  else if (kind === 'click') { noise(0.035, 0.42 * v, 3400); tone(1500, 0.04, 0.12 * v, 'sine', 900); }
  else if (kind === 'cushion') { tone(120, 0.09, 0.22 * v, 'triangle', 70); }
  else if (kind === 'pocket') { tone(220, 0.16, 0.4 * v, 'sine', 65); noise(0.12, 0.25 * v, 700, 0.03); noise(0.08, 0.16 * v, 1100, 0.13); }
  else if (kind === 'foul') { tone(196, 0.22, 0.25, 'square', 147); }
  else if (kind === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 0.22, 'triangle', null, i * 0.13)); }
}
function poolVibrate(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* sem vibração */ }
}
window.poolToggleSound = () => {
  poolSoundOn = !poolSoundOn;
  try { localStorage.setItem('arena_pool_sound', poolSoundOn ? 'on' : 'off'); } catch { /* ok */ }
  const btn = document.getElementById('poolSoundBtn');
  if (btn) btn.textContent = poolSoundOn ? '🔊' : '🔇';
  if (poolSoundOn) poolSound('click', 0.6);
  toast(poolSoundOn ? '🔊 Som da sinuca ligado.' : '🔇 Som da sinuca desligado.');
};
const poolShortAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const POOL_COLORS = { 1: '#f6c90e', 2: '#1d4ed8', 3: '#dc2626', 4: '#6d28d9', 5: '#f97316', 6: '#15803d', 7: '#7f1d1d', 8: '#111827' };
function poolBallColor(n) { return POOL_COLORS[n > 8 ? n - 8 : n] || '#fff'; }
// Geometria da vista: mesa lógica 1000x500 (servidor) dentro do trilho de madeira.
// No celular em pé a mesa GIRA (comprimento na vertical) para ocupar a tela
// inteira e as bolas ficarem grandes; deitado/desktop, mesa horizontal.
function poolView() {
  const portrait = window.innerHeight >= window.innerWidth;
  return portrait
    ? { W: 600, H: 1120, rail: 56, portrait: true }
    : { W: 1120, H: 600, rail: 56, portrait: false };
}
// Ponto lógico (x: 0..1000 comprimento, y: 0..500 largura) -> tela do canvas.
function poolPt(x, y) {
  const v = poolView();
  return v.portrait
    ? [v.rail + (y / 500) * (v.W - v.rail * 2), v.rail + (x / 1000) * (v.H - v.rail * 2)]
    : [v.rail + (x / 1000) * (v.W - v.rail * 2), v.rail + (y / 500) * (v.H - v.rail * 2)];
}
const poolScale = (1120 - 56 * 2) / 1000; // igual nas duas orientações
// Girar o celular / entrar em tela cheia redesenha a mesa na nova orientação.
let poolResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(poolResizeTimer);
  poolResizeTimer = setTimeout(() => {
    const canvas = document.getElementById('poolCanvas');
    if (canvas && room?.game === 'sinuca8' && canvas.dataset.portrait !== String(poolView().portrait))
      renderRoom(false);
  }, 180);
});
window.poolFullscreen = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { toast('Tela cheia não disponível neste navegador — a mesa já está no tamanho máximo.'); }
};

function poolRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPoolBall(ctx, b, scale = 1) {
  const [x, y] = poolPt(b.x, b.y); const r = 15 * poolScale * scale;
  if (r <= 0.5) return;
  // Sombra
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.18, y + r * 0.32, r * 0.95, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  if (b.n === 0 || b.n > 8) {
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.15, x, y, r * 1.15);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#f3f4f6'); g.addColorStop(1, '#c9ced6');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const spin = poolSpin.get(b.n) || 0; // rolamento visual acumulado
  if (b.n > 8) { // faixa colorida das listadas, girando conforme a bola rola
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
    const g = ctx.createLinearGradient(0, -r * 0.6, 0, r * 0.6);
    g.addColorStop(0, poolBallColor(b.n)); g.addColorStop(0.5, poolBallColor(b.n)); g.addColorStop(1, 'rgba(0,0,0,.28)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.52);
    ctx.quadraticCurveTo(0, -r * 0.78, r, -r * 0.52);
    ctx.lineTo(r, r * 0.52);
    ctx.quadraticCurveTo(0, r * 0.78, -r, r * 0.52);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (b.n !== 0) { // lisas: esfera colorida com degradê
    const g = ctx.createRadialGradient(x - r * 0.42, y - r * 0.48, r * 0.12, x, y, r * 1.18);
    g.addColorStop(0, 'rgba(255,255,255,.75)');
    g.addColorStop(0.28, poolBallColor(b.n));
    g.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = poolBallColor(b.n); ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Sombreamento esférico por cima de tudo
  const shade = ctx.createRadialGradient(x - r * 0.38, y - r * 0.44, r * 0.1, x, y, r * 1.12);
  shade.addColorStop(0, 'rgba(255,255,255,.5)');
  shade.addColorStop(0.35, 'rgba(255,255,255,0)');
  shade.addColorStop(0.82, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,.38)');
  ctx.fillStyle = shade; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  // Número/pontinho orbitam um pouco com o rolamento (sem perder a leitura).
  const ox = Math.cos(spin) * r * 0.16, oy = Math.sin(spin) * r * 0.16;
  if (b.n === 0) { // pontinhos vermelhos da branca
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(x + ox + r * 0.2, y + oy - r * 0.12, r * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x - ox - r * 0.2, y - oy + r * 0.12, r * 0.13, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x + ox, y + oy, r * 0.54, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.font = `900 ${Math.max(9, r * 0.78)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(b.n), x + ox, y + oy + r * 0.04);
  }
  // Brilho especular
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.46, r * 0.2, r * 0.13, -0.6, 0, Math.PI * 2); ctx.fill();
}

// Linha guia: trajetória da branca até a 1ª bola, bola fantasma e direção prevista.
function poolAimGuide(balls, angle) {
  const cue = balls.find((b) => b.n === 0 && !b.pocketed);
  if (!cue) return null;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let tCushion = Infinity;
  if (dx > 0.0001) tCushion = Math.min(tCushion, (986 - cue.x) / dx);
  if (dx < -0.0001) tCushion = Math.min(tCushion, (14 - cue.x) / dx);
  if (dy > 0.0001) tCushion = Math.min(tCushion, (486 - cue.y) / dy);
  if (dy < -0.0001) tCushion = Math.min(tCushion, (14 - cue.y) / dy);
  let hit = null, tHit = Infinity;
  for (const b of balls) {
    if (b.n === 0 || b.pocketed) continue;
    const ox = b.x - cue.x, oy = b.y - cue.y;
    const proj = ox * dx + oy * dy;
    if (proj <= 0) continue;
    const perp2 = ox * ox + oy * oy - proj * proj;
    const rr = 28 * 28;
    if (perp2 >= rr) continue;
    const t = proj - Math.sqrt(rr - perp2);
    if (t > 0 && t < tHit) { tHit = t; hit = b; }
  }
  if (hit && tHit < tCushion) {
    const gx = cue.x + dx * tHit, gy = cue.y + dy * tHit;
    const nx = (hit.x - gx) / 28, ny = (hit.y - gy) / 28;
    const dot = dx * nx + dy * ny;
    const tx = dx - dot * nx, ty = dy - dot * ny;
    const tLen = Math.hypot(tx, ty);
    return {
      cue, ghost: { x: gx, y: gy }, target: hit,
      objectDir: { x: nx, y: ny },
      cueDir: tLen > 0.18 ? { x: tx / tLen, y: ty / tLen } : null,
    };
  }
  return { cue, ghost: { x: cue.x + dx * tCushion, y: cue.y + dy * tCushion }, target: null };
}

function drawPoolCue(ctx, cue, angle, power, extraPull = 0) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const px = -dy, py = dx;
  const gap = 20 + power * 52 + extraPull; // puxa para trás conforme a força
  const len = 470;
  const tip = { x: cue.x - dx * gap, y: cue.y - dy * gap };
  const butt = { x: cue.x - dx * (gap + len), y: cue.y - dy * (gap + len) };
  const seg = (from, to, wFrom, wTo, fill) => {
    const a = { x: cue.x - dx * from, y: cue.y - dy * from };
    const b = { x: cue.x - dx * to, y: cue.y - dy * to };
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(...poolPt(a.x + px * wFrom, a.y + py * wFrom));
    ctx.lineTo(...poolPt(b.x + px * wTo, b.y + py * wTo));
    ctx.lineTo(...poolPt(b.x - px * wTo, b.y - py * wTo));
    ctx.lineTo(...poolPt(a.x - px * wFrom, a.y - py * wFrom));
    ctx.closePath(); ctx.fill();
  };
  // Sombra do taco
  ctx.save();
  ctx.translate(5, 7);
  ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineCap = 'round'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(...poolPt(tip.x, tip.y)); ctx.lineTo(...poolPt(butt.x, butt.y)); ctx.stroke();
  ctx.restore();
  const wood = ctx.createLinearGradient(...poolPt(tip.x, tip.y), ...poolPt(butt.x, butt.y));
  wood.addColorStop(0, '#f2d5a0'); wood.addColorStop(0.45, '#d9a05b'); wood.addColorStop(0.62, '#8a4b16');
  seg(gap, gap + len * 0.58, 2.6, 4.6, wood); // vareta
  seg(gap + len * 0.58, gap + len * 0.96, 4.6, 6.4, '#1f2937'); // empunhadura
  seg(gap + len * 0.66, gap + len * 0.72, 5.1, 5.4, '#d4af37'); // anel dourado
  seg(gap + len * 0.96, gap + len, 6.4, 6.6, '#0b0f14'); // culatra
  seg(gap + 7, gap + 16, 2.7, 2.9, '#f8fafc'); // virola branca
  seg(gap, gap + 7, 2.5, 2.7, '#2563eb'); // sola azul
}

// Mesa estática (madeira/feltro/caçapas) desenhada uma vez e reaproveitada
// a cada quadro — é o que permite mirar/animar suave a 60fps no celular.
let poolTableCache = null;
function drawPoolTable(ctx, W, H, rail, portrait) {
  // --- Trilho de madeira trabalhada
  const wood = ctx.createLinearGradient(0, 0, W, H);
  wood.addColorStop(0, '#9a5a1e'); wood.addColorStop(0.35, '#6b3a10');
  wood.addColorStop(0.62, '#8a4b16'); wood.addColorStop(1, '#4a2408');
  ctx.fillStyle = wood;
  poolRoundRect(ctx, 2, 2, W - 4, H - 4, 34); ctx.fill();
  // Veios da madeira (determinísticos)
  ctx.save();
  poolRoundRect(ctx, 2, 2, W - 4, H - 4, 34); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = (i * 67) % H;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + ((i * 29) % 17) - 8, W * 0.7, y + ((i * 41) % 15) - 7, W, y + ((i * 13) % 11) - 5);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,214,150,.14)';
  for (let i = 0; i < 14; i++) {
    const y = (i * 97 + 30) % H;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + ((i * 19) % 13) - 6); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(212,175,55,.8)'; ctx.lineWidth = 3;
  poolRoundRect(ctx, 7, 7, W - 14, H - 14, 30); ctx.stroke();
  // --- Tabelas (cushions) verdes com chanfro
  const cush = ctx.createLinearGradient(0, rail - 22, 0, H - rail + 22);
  cush.addColorStop(0, '#0d7a38'); cush.addColorStop(0.5, '#095c2a'); cush.addColorStop(1, '#074d23');
  ctx.fillStyle = cush;
  poolRoundRect(ctx, rail - 22, rail - 22, W - (rail - 22) * 2, H - (rail - 22) * 2, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2;
  poolRoundRect(ctx, rail - 22, rail - 22, W - (rail - 22) * 2, H - (rail - 22) * 2, 26); ctx.stroke();
  // --- Feltro verde vivo com degradê e vinheta
  const felt = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, Math.max(W, H) * 0.62);
  felt.addColorStop(0, '#17a74b'); felt.addColorStop(0.55, '#0d8a3c'); felt.addColorStop(1, '#06652b');
  ctx.fillStyle = felt;
  ctx.fillRect(rail, rail, W - rail * 2, H - rail * 2);
  ctx.save();
  ctx.beginPath(); ctx.rect(rail, rail, W - rail * 2, H - rail * 2); ctx.clip();
  // textura fina do feltro
  ctx.fillStyle = 'rgba(255,255,255,.035)';
  for (let i = 0; i < 420; i++) {
    const x = rail + ((i * 173) % (W - rail * 2));
    const y = rail + ((i * 271) % (H - rail * 2));
    ctx.fillRect(x, y, 2.2, 1.1);
  }
  // linha de saída + semicírculo + pontos da mesa
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(...poolPt(250, 0)); ctx.lineTo(...poolPt(250, 500)); ctx.stroke();
  ctx.beginPath();
  if (portrait) ctx.arc(...poolPt(250, 250), 72 * poolScale, Math.PI, Math.PI * 2);
  else ctx.arc(...poolPt(250, 250), 72 * poolScale, Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  for (const [sx, sy] of [[250, 250], [500, 250], [700, 250]]) {
    ctx.beginPath(); ctx.arc(...poolPt(sx, sy), 4, 0, Math.PI * 2); ctx.fill();
  }
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.34)');
  ctx.fillStyle = vig; ctx.fillRect(rail, rail, W - rail * 2, H - rail * 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2;
  ctx.strokeRect(rail, rail, W - rail * 2, H - rail * 2);
  // --- Diamantes incrustados no trilho
  const diamond = (x, y) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    const g = ctx.createLinearGradient(-6, -6, 6, 6);
    g.addColorStop(0, '#fff7dd'); g.addColorStop(1, '#d4af37');
    ctx.fillStyle = g; ctx.fillRect(-5.5, -5.5, 11, 11);
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1; ctx.strokeRect(-5.5, -5.5, 11, 11);
    ctx.restore();
  };
  for (const f of [0.125, 0.25, 0.375, 0.625, 0.75, 0.875]) {
    const along = poolPt(f * 1000, 250)[portrait ? 1 : 0];
    if (portrait) { diamond(rail / 2 + 2, along); diamond(W - rail / 2 - 2, along); }
    else { diamond(along, rail / 2 + 2); diamond(along, H - rail / 2 - 2); }
  }
  for (const f of [0.25, 0.5, 0.75]) {
    const along = poolPt(500, f * 500)[portrait ? 0 : 1];
    if (portrait) { diamond(along, rail / 2 + 2); diamond(along, H - rail / 2 - 2); }
    else { diamond(rail / 2 + 2, along); diamond(W - rail / 2 - 2, along); }
  }
  // --- Caçapas escuras com aro de couro e filete dourado
  for (const [px, py] of [[0, 0], [500, 0], [1000, 0], [0, 500], [500, 500], [1000, 500]]) {
    const [x, y] = poolPt(px, py);
    ctx.fillStyle = '#2b1608';
    ctx.beginPath(); ctx.arc(x, y, 31, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.stroke();
    const hole = ctx.createRadialGradient(x - 6, y - 7, 3, x, y, 27);
    hole.addColorStop(0, '#1a1a1a'); hole.addColorStop(0.7, '#050505'); hole.addColorStop(1, '#000');
    ctx.fillStyle = hole;
    ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 25, Math.PI * 0.15, Math.PI * 0.55); ctx.stroke();
  }
}

function drawPool(canvas, balls, aim, opts = {}) {
  const ctx = canvas.getContext('2d');
  const { W, H, rail, portrait } = poolView();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw; canvas.height = ch; canvas.dataset.portrait = String(portrait);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cacheKey = `${portrait ? 'p' : 'l'}:${dpr}`;
  if (!poolTableCache || poolTableCache.key !== cacheKey) {
    const off = document.createElement('canvas');
    off.width = cw; off.height = ch;
    const octx = off.getContext('2d');
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPoolTable(octx, W, H, rail, portrait);
    poolTableCache = { key: cacheKey, canvas: off };
  }
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(poolTableCache.canvas, 0, 0, W, H);
  // --- Linha guia + taco (só na sua vez, mirando)
  const guide = aim ? poolAimGuide(balls, aim.angle) : null;
  if (aim && guide) {
    const { cue, ghost, target } = guide;
    ctx.save();
    ctx.beginPath(); ctx.rect(rail, rail, W - rail * 2, H - rail * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 3;
    ctx.beginPath();
    ctx.moveTo(...poolPt(cue.x, cue.y));
    ctx.lineTo(...poolPt(ghost.x, ghost.y));
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (target) {
      // bola fantasma no ponto do contato
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(...poolPt(ghost.x, ghost.y), 15 * poolScale, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // direção prevista da bola alvo
      const ox = target.x + guide.objectDir.x * 120, oy = target.y + guide.objectDir.y * 120;
      ctx.strokeStyle = target.n === 8 ? '#f8fafc' : poolBallColor(target.n);
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(...poolPt(target.x, target.y)); ctx.lineTo(...poolPt(ox, oy)); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath(); ctx.arc(...poolPt(ox, oy), 5, 0, Math.PI * 2); ctx.fill();
      // desvio previsto da branca
      if (guide.cueDir) {
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(...poolPt(ghost.x, ghost.y));
        ctx.lineTo(...poolPt(ghost.x + guide.cueDir.x * 72, ghost.y + guide.cueDir.y * 72));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(...poolPt(ghost.x, ghost.y), 9, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    drawPoolCue(ctx, guide.cue, aim.angle, aim.power, opts.cuePull || 0);
  }
  if (aim && guide?.target) { // anel pulsante na bola que a mira vai acertar
    const [tx, ty] = poolPt(guide.target.x, guide.target.y);
    const pulse = 1 + Math.sin((opts.now || 0) / 180) * 0.12;
    ctx.strokeStyle = 'rgba(250,204,21,.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(tx, ty, 15 * poolScale * 1.35 * pulse, 0, Math.PI * 2); ctx.stroke();
  }
  // --- Bolas
  for (const b of balls) if (!b.pocketed) drawPoolBall(ctx, b);
  if (opts.placeGhost) { // bola na mão: fantasma arrastável com validade
    const g = opts.placeGhost;
    const [gx, gy] = poolPt(g.x, g.y);
    ctx.strokeStyle = g.valid ? 'rgba(74,222,128,.95)' : 'rgba(248,113,113,.95)';
    ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(rail, gy); ctx.lineTo(W - rail, gy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, rail); ctx.lineTo(gx, H - rail); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.92;
    drawPoolBall(ctx, { n: 0, x: g.x, y: g.y });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = g.valid ? '#4ade80' : '#f87171'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(gx, gy, 15 * poolScale * 1.45, 0, Math.PI * 2); ctx.stroke();
  }
  // Bolas caindo na caçapa (animação)
  for (const f of opts.falling || []) drawPoolBall(ctx, f, Math.max(0.05, 1 - f.t));
}

function poolSyncPower() {
  const fill = document.getElementById('poolPowerFill');
  const pct = document.getElementById('poolPowerPct');
  if (fill) fill.style.height = `${Math.round(poolAim.power * 100)}%`;
  if (pct) pct.textContent = `${Math.round(poolAim.power * 100)}%`;
}
function poolMyAimTurn() {
  const s = room?.state;
  return !!(s && room.game === 'sinuca8' && !s.finished && s.turn === room.seat && s.phase === 'aim');
}
function poolPlaceValid(x, y) {
  const s = room?.state;
  if (!s || x < 14 || x > 986 || y < 14 || y > 486) return false;
  return !s.balls.some((b) => b.n !== 0 && !b.pocketed && Math.hypot(b.x - x, b.y - y) < 28);
}
function poolFreeSpot() {
  for (const [x, y] of [[250, 250], [200, 160], [200, 340], [320, 250], [160, 250], [420, 250], [500, 160], [500, 340]])
    if (poolPlaceValid(x, y)) return { x, y };
  for (let x = 60; x < 960; x += 40) for (let y = 60; y < 460; y += 40)
    if (poolPlaceValid(x, y)) return { x, y };
  return { x: 250, y: 250 };
}
// Mira automática no começo da vez (que nem jogo mobile): saída mira no
// triângulo com força; depois, na melhor bola do grupo. O jogador ajusta.
function poolAutoAim(s) {
  const cue = s.balls.find((b) => b.n === 0 && !b.pocketed);
  if (!cue) return;
  if (s.breakShot) {
    poolAim.angle = poolAim.targetAngle = Math.atan2(250 - cue.y, 700 - cue.x);
    poolAim.power = 0.88;
    return;
  }
  const group = s.groups[room.seat];
  const cleared = group && s.balls.every((b) => b.pocketed
    || (group === 'lisas' ? !(b.n >= 1 && b.n <= 7) : !(b.n >= 9 && b.n <= 15)));
  const targets = s.balls.filter((b) => !b.pocketed && b.n !== 0
    && (cleared ? b.n === 8 : !group ? b.n !== 8
      : group === 'lisas' ? b.n >= 1 && b.n <= 7 : b.n >= 9 && b.n <= 15));
  let best = null;
  for (const t of targets) for (const [px, py] of [[0, 0], [500, 0], [1000, 0], [0, 500], [500, 500], [1000, 500]]) {
    const dx = px - t.x, dy = py - t.y, d = Math.hypot(dx, dy) || 1;
    const ghost = { x: t.x - (dx / d) * 28, y: t.y - (dy / d) * 28 };
    const angle = Math.atan2(ghost.y - cue.y, ghost.x - cue.x);
    const cut = Math.abs(poolShortAngle(Math.atan2(dy, dx) - angle));
    const score = Math.hypot(ghost.x - cue.x, ghost.y - cue.y) + d * 0.6 + cut * 500;
    if (!best || score < best.score) best = { angle, score };
  }
  if (best) poolAim.angle = poolAim.targetAngle = best.angle;
  poolAim.power = 0.55;
}
function poolDrawAim(now = 0) {
  const canvas = document.getElementById('poolCanvas');
  const s = room?.state;
  if (!canvas || !s?.balls) return;
  const placing = s.phase === 'place' && s.turn === room.seat && !s.finished;
  const pull = poolCharging ? poolAim.power * 46
    : poolMyAimTurn() ? Math.sin(now / 620) * 4 : 0; // taco "respira" parado
  drawPool(canvas, s.balls, poolMyAimTurn() ? poolAim : null, {
    now, cuePull: pull,
    placeGhost: placing && poolPlace ? poolPlace : null,
  });
  poolSyncPower();
}
// Loop de mira a 60fps: suaviza o giro até o ângulo alvo e anima o taco.
let poolAimLoopOn = false;
function poolStartAimLoop() {
  if (poolAimLoopOn) return;
  poolAimLoopOn = true;
  const tick = (now) => {
    const s = room?.state;
    const active = room?.game === 'sinuca8' && s && !s.finished
      && s.turn === room.seat && (s.phase === 'aim' || s.phase === 'place')
      && document.getElementById('poolCanvas');
    if (!active) { poolAimLoopOn = false; return; }
    if (!poolAnimating && !poolShooting) {
      const diff = poolShortAngle(poolAim.targetAngle - poolAim.angle);
      poolAim.angle += diff * 0.35; // giro suave, sem tranco
      if (Math.abs(diff) < 0.0004) poolAim.angle = poolAim.targetAngle;
      poolDrawAim(now);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function poolPointerLogical(ev) {
  const canvas = document.getElementById('poolCanvas');
  const rect = canvas.getBoundingClientRect();
  const v = poolView();
  const fx = ((ev.clientX - rect.left) / rect.width) * v.W;
  const fy = ((ev.clientY - rect.top) / rect.height) * v.H;
  return {
    x: v.portrait ? ((fy - v.rail) / (v.H - v.rail * 2)) * 1000 : ((fx - v.rail) / (v.W - v.rail * 2)) * 1000,
    y: v.portrait ? ((fx - v.rail) / (v.W - v.rail * 2)) * 500 : ((fy - v.rail) / (v.H - v.rail * 2)) * 500,
    rect,
  };
}
function poolCueClientPos() {
  const canvas = document.getElementById('poolCanvas');
  const cue = room?.state?.balls?.find((b) => b.n === 0);
  if (!canvas || !cue) return null;
  const rect = canvas.getBoundingClientRect();
  const v = poolView();
  const [cx, cy] = poolPt(cue.x, cue.y);
  return { x: rect.left + (cx / v.W) * rect.width, y: rect.top + (cy / v.H) * rect.height };
}
// Arrastar em qualquer lugar da mesa gira a mira ao redor da branca
// (relativo, suave, sem o dedo tapar a bola); toque rápido mira no ponto.
window.poolPointerDown = (ev) => {
  const s = room?.state;
  if (!s || s.finished || s.turn !== room.seat || poolAnimating || poolShooting) return;
  ev.preventDefault();
  poolAudio(); // gesto do usuário libera o som
  try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch { /* ok */ }
  const cuePos = poolCueClientPos();
  poolDrag = {
    id: ev.pointerId, startX: ev.clientX, startY: ev.clientY, lastX: ev.clientX, lastY: ev.clientY,
    startAngle: poolAim.targetAngle, startAt: performance.now(), moved: 0,
    pointerAngle: cuePos ? Math.atan2(ev.clientY - cuePos.y, ev.clientX - cuePos.x) : 0,
    radius: cuePos ? Math.hypot(ev.clientX - cuePos.x, ev.clientY - cuePos.y) : 0,
    mode: s.phase === 'place' ? 'place' : 'aim',
  };
  if (poolDrag.mode === 'place') {
    const p = poolPointerLogical(ev);
    poolPlace = { x: Math.min(986, Math.max(14, p.x)), y: Math.min(486, Math.max(14, p.y)) };
    poolPlace.valid = poolPlaceValid(poolPlace.x, poolPlace.y);
    poolSyncPlaceBtn();
  }
  poolStartAimLoop();
};
window.poolPointerMove = (ev) => {
  if (!poolDrag || ev.pointerId !== poolDrag.id) return;
  const s = room?.state;
  if (!s || s.turn !== room.seat) return;
  poolDrag.moved = Math.max(poolDrag.moved,
    Math.hypot(ev.clientX - poolDrag.startX, ev.clientY - poolDrag.startY));
  if (poolDrag.mode === 'place') {
    const p = poolPointerLogical(ev);
    poolPlace = { x: Math.min(986, Math.max(14, p.x)), y: Math.min(486, Math.max(14, p.y)) };
    poolPlace.valid = poolPlaceValid(poolPlace.x, poolPlace.y);
    poolSyncPlaceBtn();
    return;
  }
  if (s.phase !== 'aim') return;
  const cuePos = poolCueClientPos();
  if (cuePos && poolDrag.radius > 46) {
    // Giro ao redor da branca seguindo o dedo.
    const nowAngle = Math.atan2(ev.clientY - cuePos.y, ev.clientX - cuePos.x);
    // No retrato a mesa está girada 90°: o giro do dedo inverte no eixo lógico.
    const dir = poolView().portrait ? -1 : 1;
    poolAim.targetAngle = poolDrag.startAngle + dir * poolShortAngle(nowAngle - poolDrag.pointerAngle);
  } else {
    // Perto da branca, deslizar gira fino (como o ajuste dos jogos mobile).
    const dx = ev.clientX - poolDrag.lastX, dy = ev.clientY - poolDrag.lastY;
    poolAim.targetAngle += (dx - dy) * 0.0016;
  }
  poolDrag.lastX = ev.clientX; poolDrag.lastY = ev.clientY;
};
window.poolPointerUp = (ev) => {
  if (!poolDrag || ev.pointerId !== poolDrag.id) return;
  const drag = poolDrag; poolDrag = null;
  const s = room?.state;
  if (!s || s.turn !== room.seat || s.finished) return;
  // Toque rápido sem arrastar: mira direto no ponto tocado.
  if (drag.mode === 'aim' && drag.moved < 9 && performance.now() - drag.startAt < 350) {
    const p = poolPointerLogical(ev);
    const cue = s.balls.find((b) => b.n === 0);
    if (cue && Math.hypot(p.x - cue.x, p.y - cue.y) > 34)
      poolAim.targetAngle = Math.atan2(p.y - cue.y, p.x - cue.x);
  }
};
function poolSyncPlaceBtn() {
  const btn = document.getElementById('poolShootBtn');
  if (btn && room?.state?.phase === 'place') {
    btn.disabled = !poolPlace?.valid;
    btn.innerHTML = poolPlace?.valid ? '✓<br>COLOCAR' : '✕<br>AQUI NÃO';
  }
}
window.poolConfirmPlace = () => {
  if (!poolPlace?.valid) return toast('A branca não pode ficar aí — arraste para um espaço livre.');
  const { x, y } = poolPlace;
  poolPlace = null; poolAimKey = null;
  poolSound('click', 0.5);
  sendMove({ action: 'placeCue', x: Math.round(x), y: Math.round(y) });
};
// Mira fina segurando o botão (gira devagar e contínuo).
window.poolFineStart = (dir) => {
  poolAudio();
  poolAim.targetAngle += dir * 0.006;
  clearInterval(poolFineTimer);
  poolFineTimer = setInterval(() => { poolAim.targetAngle += dir * 0.0045; }, 30);
  poolStartAimLoop();
};
window.poolFineStop = () => { clearInterval(poolFineTimer); poolFineTimer = null; };
// Força estilo mobile: puxar a barra para baixo carrega (taco recua junto)
// e soltar taca. Toque rápido na barra só ajusta a força, sem tacar.
window.poolPowerDown = (ev) => {
  if (!poolMyAimTurn() || poolAnimating || poolShooting) return;
  ev.preventDefault();
  poolAudio();
  try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch { /* ok */ }
  poolCharging = { id: ev.pointerId, startY: ev.clientY, startPower: poolAim.power, dragged: 0 };
  document.getElementById('poolPowerBar')?.classList.add('charging');
  poolStartAimLoop();
};
window.poolPowerMove = (ev) => {
  if (!poolCharging || ev.pointerId !== poolCharging.id) return;
  const dy = ev.clientY - poolCharging.startY;
  poolCharging.dragged = Math.max(poolCharging.dragged, Math.abs(dy));
  if (poolCharging.dragged > 8)
    poolAim.power = Math.min(1, Math.max(0.08, poolCharging.startPower + dy / 230));
};
window.poolPowerUp = (ev) => {
  if (!poolCharging || ev.pointerId !== poolCharging.id) return;
  const charging = poolCharging; poolCharging = null;
  document.getElementById('poolPowerBar')?.classList.remove('charging');
  if (charging.dragged > 26) { poolShoot(); return; } // soltou: tacou!
  // Toque: ajusta a força pela posição na barra, sem tacar.
  const bar = document.getElementById('poolPowerBar');
  if (bar) {
    const rect = bar.getBoundingClientRect();
    poolAim.power = Math.min(1, Math.max(0.1, 1 - (ev.clientY - rect.top) / rect.height));
    poolSyncPower();
  }
};
window.poolShoot = () => {
  if (poolShooting || poolAnimating || !poolMyAimTurn()) return;
  poolShooting = true;
  poolAudio();
  const canvas = document.getElementById('poolCanvas');
  const balls = room?.state?.balls;
  poolAim.angle = poolAim.targetAngle;
  const shot = { action: 'shoot', angle: poolAim.angle, power: poolAim.power };
  if (!canvas || !balls) { poolShooting = false; sendMove(shot); return; }
  // Taco recua e avança até bater na branca, aí a tacada vai ao servidor.
  const start = performance.now();
  const fromPull = poolAim.power * 46;
  const anim = (now) => {
    const t = Math.min(1, (now - start) / 260);
    const pull = t < 0.45 ? fromPull + (t / 0.45) * 22 : (fromPull + 22) * (1 - (t - 0.45) / 0.55) - 14 * ((t - 0.45) / 0.55);
    if (document.getElementById('poolCanvas'))
      drawPool(canvas, balls, poolAim, { now, cuePull: pull });
    if (t < 1) requestAnimationFrame(anim);
    else {
      poolShooting = false;
      poolSound('strike', 0.35 + poolAim.power * 0.65);
      poolVibrate(12);
      sendMove(shot);
    }
  };
  requestAnimationFrame(anim);
};

function poolMiniBall(n, down) {
  const color = poolBallColor(n);
  const bg = n > 8
    ? `linear-gradient(180deg,#fff 22%,${color} 22%,${color} 78%,#fff 78%)`
    : `radial-gradient(circle at 35% 30%,rgba(255,255,255,.85),${color} 55%,rgba(0,0,0,.45))`;
  return `<span class="pool-mini${down ? ' down' : ''}" style="background:${bg}" title="Bola ${n}${down ? ' (já caiu)' : ''}"><i>${n}</i></span>`;
}
// Animação da tacada: interpola os quadros do servidor a 60fps (mesmo
// resultado nos dois aparelhos), com taco do adversário, sons, vibração,
// rolamento das bolas e queda na caçapa.
function poolAnimateShot(s, shot, myTurn) {
  const canvas = document.getElementById('poolCanvas');
  if (!canvas || !shot.frames?.length) return;
  poolAnimating = true;
  const frames = shot.frames;
  const frameMs = shot.frameMs || 25;
  const duration = Math.max(320, frames.length * frameMs);
  const speedUp = Math.max(1, duration / 3000); // saída forte não arrasta
  const pockets = [[0, 0], [500, 0], [1000, 0], [0, 500], [500, 500], [1000, 500]];
  const falling = new Map(); // n -> {x, y, px, py, start}
  const sounded = new Set();
  let lastClickAt = 0;
  let prevBalls = null;
  const startBalls = frames[0].map(([n, x, y, pk]) => ({ n, x, y, pocketed: !!pk }));
  const cueStart = startBalls.find((b) => b.n === 0);
  const showCue = shot.by !== room.seat && cueStart && !cueStart.pocketed;
  const cueMs = showCue ? 420 : 0;
  let struck = !showCue;
  const start = performance.now();
  const ballsAt = (tMs) => {
    const pos = Math.min(frames.length - 1, Math.max(0, tMs / frameMs));
    const i = Math.floor(pos), frac = pos - i;
    const a = frames[i], b = frames[Math.min(frames.length - 1, i + 1)];
    return a.map(([n, x, y, pk], k) => {
      const [, bx, by, bpk] = b[k];
      return {
        n,
        x: x + (bx - x) * frac,
        y: y + (by - y) * frac,
        pocketed: !!pk,
        pocketing: !pk && !!bpk,
      };
    });
  };
  const step = (now) => {
    if (!document.getElementById('poolCanvas')) { poolAnimating = false; return; }
    const elapsed = now - start;
    if (elapsed < cueMs) {
      // Taco do adversário/computador recua e avança antes de bater.
      const t = elapsed / cueMs;
      const pull = t < 0.6 ? (t / 0.6) * (26 + (shot.power || 0.5) * 46)
        : (26 + (shot.power || 0.5) * 46) * (1 - (t - 0.6) / 0.4) - 12 * ((t - 0.6) / 0.4);
      drawPool(canvas, startBalls, { angle: shot.angle || 0, power: shot.power || 0.5 },
        { now, cuePull: pull });
      requestAnimationFrame(step);
      return;
    }
    if (!struck) {
      struck = true;
      poolSound('strike', 0.35 + (shot.power || 0.5) * 0.65);
      if (shot.by === room.seat) poolVibrate(12);
    }
    const tMs = (elapsed - cueMs) * speedUp;
    const balls = ballsAt(tMs);
    // Rolamento visual + sons de colisão a partir do movimento real.
    if (prevBalls) {
      for (const b of balls) {
        const before = prevBalls.find((o) => o.n === b.n);
        if (!before || b.pocketed) continue;
        const dist = Math.hypot(b.x - before.x, b.y - before.y);
        if (dist > 0.01) poolSpin.set(b.n, (poolSpin.get(b.n) || 0) + dist / 14);
        const speedBefore = before.speed || 0;
        b.speed = dist;
        // Bola parada que de repente anda = clique de colisão.
        if (b.n !== 0 && speedBefore < 0.6 && dist > 2.2 && now - lastClickAt > 50) {
          lastClickAt = now;
          poolSound('click', Math.min(1, dist / 16));
        }
        if (b.pocketing && !falling.has(b.n)) {
          const [px, py] = pockets.reduce((best, pk) =>
            Math.hypot(pk[0] - b.x, pk[1] - b.y) < Math.hypot(best[0] - b.x, best[1] - b.y) ? pk : best);
          falling.set(b.n, { n: b.n, x: b.x, y: b.y, px, py, start: now });
        }
      }
    } else {
      for (const b of balls) b.speed = 0;
    }
    prevBalls = balls;
    const fallingList = [];
    for (const f of falling.values()) {
      const t = Math.min(1, (now - f.start) / 240);
      if (!sounded.has(f.n)) {
        sounded.add(f.n);
        poolSound('pocket', f.n === 0 ? 0.7 : 0.9);
        poolVibrate(f.n === 0 ? [40, 40, 40] : 35);
      }
      fallingList.push({
        n: f.n, t,
        x: f.x + (f.px - f.x) * t,
        y: f.y + (f.py - f.y) * t,
      });
    }
    drawPool(canvas, balls.filter((b) => !falling.has(b.n)), null,
      { now, falling: fallingList.filter((f) => f.t < 1) });
    if (tMs < duration) { requestAnimationFrame(step); return; }
    poolAnimating = false;
    if (s.finished) {
      poolSound(s.winner === room.seat ? 'win' : 'foul', 0.9);
      if (s.winner === room.seat) poolVibrate([60, 60, 60, 60, 160]);
    } else if (/^Falta:/.test(s.message || '') && shot.by === room.seat) {
      poolSound('foul', 0.8);
    }
    poolDrawAim(now);
    poolStartAimLoop();
  };
  requestAnimationFrame(step);
}

function boardSinuca(s, finished) {
  const myTurn = !finished && s.turn === room.seat;
  const name = (seat) => esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`);
  const isBotSeat = (seat) => (room.players || []).find((pl) => pl.seat === seat)?.isBot;
  const groupBalls = (seat) => s.groups[seat] === 'lisas' ? [1, 2, 3, 4, 5, 6, 7]
    : s.groups[seat] === 'listadas' ? [9, 10, 11, 12, 13, 14, 15] : null;
  const panel = (seat) => {
    const balls = groupBalls(seat);
    const left = balls ? balls.filter((n) => !s.balls.find((b) => b.n === n)?.pocketed).length : null;
    const onEight = balls && left === 0;
    return `<div class="pool-player${!finished && s.turn === seat ? ' turn' : ''}">
      <span class="pool-avatar">${isBotSeat(seat) ? '🤖' : esc((name(seat) || '?')[0].toUpperCase())}</span>
      <div class="pool-player-main">
        <div class="pool-player-head">
          <span class="pool-player-name">${name(seat)}${seat === room.seat ? ' (você)' : ''}</span>
          ${!finished && s.turn === seat ? '<span class="pool-turn-tag">NA VEZ</span>' : ''}
        </div>
        <div class="pool-player-group">${balls
          ? `${s.groups[seat] === 'lisas' ? 'Lisas 1–7' : 'Listadas 9–15'}${onEight ? ' · <strong class="gold">agora a 8! 🎱</strong>' : ` · faltam ${left}`}`
          : 'Mesa aberta · 1ª bola define o grupo'}</div>
      </div>
      <div class="pool-minis">${balls
        ? balls.map((n) => poolMiniBall(n, !!s.balls.find((b) => b.n === n)?.pocketed)).join('') + (onEight ? poolMiniBall(8, false) : '')
        : ''}</div>
    </div>`;
  };
  const wins = s.session?.wins || [0, 0];
  // Mira automática + bola na mão inicial, uma vez por vez/tacada.
  const aimKey = `${s.shotSeq}:${s.turn}:${s.phase}:${finished ? 'fim' : ''}`;
  if (myTurn && s.phase === 'aim' && poolAimKey !== aimKey) {
    poolAimKey = aimKey;
    poolAutoAim(s);
  }
  if (myTurn && s.phase === 'place' && poolAimKey !== aimKey) {
    poolAimKey = aimKey;
    poolPlace = poolFreeSpot();
    poolPlace.valid = poolPlaceValid(poolPlace.x, poolPlace.y);
  }
  // Banner de vez (aparece uma vez por troca de vez, estilo jogo mobile).
  const bannerKey = `${room.code}:${s.shotSeq}:${s.turn}:${finished ? 'fim' : s.phase}`;
  let banner = '';
  if (!finished && poolBannerKey !== bannerKey) {
    poolBannerKey = bannerKey;
    banner = s.breakShot && myTurn ? '🎱 SAÍDA! Quebre o triângulo!'
      : myTurn && s.phase === 'place' ? '🎱 BOLA NA MÃO!'
      : myTurn ? '🟢 SUA VEZ!'
      : `⏳ Vez de ${name(s.turn)}`;
  }
  setTimeout(() => {
    const canvas = document.getElementById('poolCanvas');
    if (!canvas) return;
    const shot = s.lastShot;
    if (shot && shot.seq !== poolAnimatedSeq && shot.frames?.length) {
      poolAnimatedSeq = shot.seq;
      poolAnimateShot(s, shot, myTurn);
    } else if (!poolAnimating) {
      poolDrawAim(performance.now());
    }
    poolSyncPower();
    poolSyncPlaceBtn();
    poolStartAimLoop();
  }, 30);
  const view = poolView();
  const placing = myTurn && s.phase === 'place';
  const status = finished ? esc(s.message || '')
    : placing ? '🎱 Bola na mão: arraste a branca para onde quiser e aperte COLOCAR.'
    : s.message ? esc(s.message)
    : myTurn ? '🟢 Sua vez: arraste para mirar, puxe a força e solte para tacar.'
    : '⏳ Vez do adversário...';
  return `<div class="card pool-card">
    <div class="pool-stage">
      <canvas id="poolCanvas" width="${view.W}" height="${view.H}" data-portrait="${view.portrait}"
        class="pool-canvas ${view.portrait ? 'portrait' : 'landscape'}"
        onpointerdown="poolPointerDown(event)" onpointermove="poolPointerMove(event)"
        onpointerup="poolPointerUp(event)" onpointercancel="poolPointerUp(event)"></canvas>
      <div class="pool-hud">
        <div class="pool-scoreboard">
          ${panel(room.seat)}
          <div class="pool-center">
            <div class="pool-league">🏆 ${esc(room.league || '')}</div>
            <div class="pool-vs">${wins[room.seat] || 0} × ${wins[1 - room.seat] || 0}</div>
            <div class="pool-winpts">vitória vale ${room.winPoints || ''} pts</div>
          </div>
          ${panel(1 - room.seat)}
        </div>
      </div>
      ${banner ? `<div class="pool-banner" aria-live="polite">${banner}</div>` : ''}
      ${finished ? `<div class="pool-banner pool-banner-final">${s.winner === room.seat ? '🏆 VOCÊ VENCEU!' : '💪 FIM DE PARTIDA'}</div>` : ''}
      ${status ? `<div class="pool-status" title="${status}">${status}</div>` : ''}
      <div class="pool-side${myTurn ? '' : ' off'}">
        <div class="pool-power-label">FORÇA</div>
        <div class="pool-power-bar" id="poolPowerBar" role="slider" aria-label="Força da tacada: puxe para baixo e solte para tacar"
          onpointerdown="poolPowerDown(event)" onpointermove="poolPowerMove(event)"
          onpointerup="poolPowerUp(event)" onpointercancel="poolPowerUp(event)">
          <div class="pool-power-fill" id="poolPowerFill" style="height:${Math.round(poolAim.power * 100)}%"></div>
          <div class="pool-power-ticks"></div>
          <div class="pool-power-cue" id="poolPowerCue"></div>
        </div>
        <div class="pool-power-pct" id="poolPowerPct">${Math.round(poolAim.power * 100)}%</div>
        <div class="pool-fine">
          <button onpointerdown="poolFineStart(-1)" onpointerup="poolFineStop()" onpointerleave="poolFineStop()" onpointercancel="poolFineStop()" aria-label="Mirar um pouco para a esquerda (segure)">⟲</button>
          <button onpointerdown="poolFineStart(1)" onpointerup="poolFineStop()" onpointerleave="poolFineStop()" onpointercancel="poolFineStop()" aria-label="Mirar um pouco para a direita (segure)">⟳</button>
        </div>
        ${placing
          ? `<button class="pool-shoot" id="poolShootBtn" onclick="poolConfirmPlace()" ${poolPlace?.valid ? '' : 'disabled'}>✓<br>COLOCAR</button>`
          : `<button class="pool-shoot" id="poolShootBtn" onclick="poolShoot()" ${myTurn && s.phase === 'aim' ? '' : 'disabled'}>🎱<br>TACAR</button>`}
      </div>
      <details class="pool-rules"><summary>📖 Regras</summary>
        <p>Mesa aberta até a 1ª bola cair (define lisas/listadas). Encaçapar do seu grupo continua a vez.
        Falta (branca cair, não acertar nada ou acertar bola errada primeiro) dá bola na mão ao adversário:
        arraste a branca para onde quiser e aperte <strong>COLOCAR</strong>.
        A <strong>bola 8 é por último</strong>: cair antes da hora ou junto com a branca perde; na saída ela volta para a mesa.
        <strong>Como jogar:</strong> arraste em qualquer lugar da mesa para girar a mira ao redor da branca
        (a linha mostra a trajetória, a bola fantasma e a direção da bola alvo); segure ⟲/⟳ para ajuste fino;
        <strong>puxe a barra de força para baixo e solte para tacar</strong> (ou ajuste e aperte <strong>TACAR</strong>).
        Nesta versão não há efeito (spin) na branca — a tacada é sempre no centro dela.</p>
      </details>
    </div>
  </div>`;
}

// --- Poker (Hold'em / Omaha / 5 Card Draw) — fichas de pontos, sem dinheiro
const POKER_PHASE = { preflop: 'Pré-flop', flop: 'Flop', turn: 'Turn', river: 'River',
  preDraw: 'Apostas (antes da troca)', draw: 'Troca de cartas', postDraw: 'Apostas (depois da troca)', handEnd: 'Fim da mão' };
window.pokerRaise = () => {
  const v = Number(document.getElementById('raiseAmt')?.value);
  if (!v || v <= 0) return toast('Digite quanto quer colocar no aumento.');
  sendMove({ action: 'raise', amount: v });
};
window.pokerDiscard = () => sendMove({ action: 'discard', indexes: [...selCards].sort((a, b) => a - b) });
function boardPoker(s, finished) {
  const myTurn = !finished && s.turn === room.seat;
  const name = (seat) => esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`);
  const legal = s.legalMoves || [];
  const raise = legal.find((m) => m.action === 'raise' && !m.allIn);
  const allIn = legal.find((m) => m.action === 'raise' && m.allIn);
  let actions = '';
  if (!finished && s.phase === 'handEnd') {
    actions = `<button class="btn-gold mt" onclick="sendMove({action:'nextHand'})">▶ Próxima mão</button>`;
  } else if (myTurn && s.phase === 'draw') {
    actions = `<p class="center muted">Toque nas cartas que quer trocar (até 3) e confirme. Sem selecionar, mantém a mão.</p>
      <div class="center"><button class="btn-gold" onclick="pokerDiscard()">🔄 Trocar ${selCards.size} carta${selCards.size === 1 ? '' : 's'}</button></div>`;
  } else if (myTurn) {
    actions = `<div class="row mt" style="flex-wrap:wrap">
      ${legal.some((m) => m.action === 'fold') ? `<button class="btn-outline" onclick="sendMove({action:'fold'})">🏃 Correr</button>` : ''}
      ${legal.some((m) => m.action === 'check') ? `<button class="btn" onclick="sendMove({action:'check'})">✋ Passar (check)</button>` : ''}
      ${legal.some((m) => m.action === 'call') ? `<button class="btn" onclick="sendMove({action:'call'})">✅ Pagar ${s.toCall ?? ''}</button>` : ''}
      ${allIn ? `<button class="btn-gold" onclick="sendMove({action:'raise',amount:${allIn.amount}})">🔥 ALL-IN (${allIn.amount})</button>` : ''}
    </div>
    ${raise ? `<div class="row mt" style="align-items:center">
      <input type="number" id="raiseAmt" value="${raise.minAmount}" min="${raise.minAmount}" max="${raise.maxAmount}" step="10" style="flex:1">
      <button class="btn-gold" style="flex:1" onclick="pokerRaise()">⬆️ Aumentar (mín. ${raise.minAmount})</button>
    </div>
    <p class="center muted" style="font-size:.85rem">O valor é o total de fichas que você coloca nesta ação.</p>` : ''}`;
  }
  return `<div class="card felt">
    <div class="center" style="font-weight:900">💰 Pote: <span class="gold">${s.pot} fichas</span>
      <span class="muted">· mão ${s.handNumber}/${s.maxHands} · ${POKER_PHASE[s.phase] || s.phase} · blinds ${s.smallBlind}/${s.bigBlind}</span></div>
    <div class="poker-seats mt">
      ${(s.stacks || []).map((stack, seat) => `<div class="poker-seat ${s.turn === seat && !finished ? 'turn' : ''} ${s.folded?.[seat] ? 'folded' : ''}">
        <strong>${name(seat)}${seat === room.seat ? ' (você)' : ''}</strong>
        ${seat === s.dealer ? ' <span class="gold" title="dealer">Ⓓ</span>' : ''}
        <br><span class="gold" style="font-weight:900">${stack} fichas</span>
        ${s.bets?.[seat] ? `<br><span class="muted">aposta: ${s.bets[seat]}</span>` : ''}
        ${s.folded?.[seat] ? '<br><span class="muted">correu</span>' : s.allIn?.[seat] ? '<br><strong class="gold">ALL-IN</strong>' : ''}
        ${s.active?.[seat] === false && !s.folded?.[seat] ? '<br><span class="muted">sem fichas</span>' : ''}
      </div>`).join('')}
    </div>
    ${room.game !== 'draw5' ? `<h4 class="center" style="margin:14px 0 6px">Mesa</h4>
    <div class="hand-row">${(s.board || []).map((c) => playingCard(c)).join('')
      || '<span class="muted">As cartas da mesa aparecem no flop.</span>'}</div>` : ''}
    ${s.revealedHands?.some(Boolean) ? `<h4 class="center mt">Mãos reveladas</h4>
      ${s.revealedHands.map((h, seat) => h ? `<div class="center muted" style="font-size:.9rem;font-weight:800">${name(seat)}</div>
        <div class="hand-row small-hand">${h.map((c) => playingCard(c, { small: true })).join('')}</div>` : '').join('')}` : ''}
    <h4 class="center" style="margin:14px 0 6px">Suas cartas</h4>
    <div class="hand-row">
      ${(s.myHand || []).map((c, i) => playingCard(c, {
        sel: selCards.has(i),
        onclick: myTurn && s.phase === 'draw' ? `toggleSelCard(${i})` : '',
      })).join('') || '<span class="muted">Sem cartas nesta mão.</span>'}
    </div>
    ${actions}
    <p class="center muted" style="font-size:.88rem">${esc(s.help || '')}</p>
  </div>`;
}

// --- Buraco / Canastra (dupla) e Cacheta
window.meldSelected = () => {
  if (selCards.size < 3) return toast('Selecione pelo menos 3 cartas para baixar o jogo.');
  sendMove({ action: 'meld', indexes: [...selCards].sort((a, b) => a - b) });
};
window.meldDiscard = () => {
  if (selCards.size !== 1) return toast('Selecione exatamente 1 carta para descartar.');
  sendMove({ action: 'discard', index: [...selCards][0] });
};
window.meldAdd = (meldIndex) => {
  if (selCards.size !== 1) return toast('Selecione 1 carta da sua mão e toque no jogo da sua dupla para acrescentar.');
  sendMove({ action: 'addToMeld', meldIndex, index: [...selCards][0] });
};
function boardMeld(s, finished) {
  const myTurn = !finished && s.turn === room.seat;
  const myTeam = room.seat % 2;
  const name = (seat) => esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`);
  let actions = '';
  if (!finished && s.phase === 'handEnd') {
    actions = `<button class="btn-gold mt" onclick="sendMove({action:'nextHand'})">▶ Próxima mão</button>`;
  } else if (myTurn && s.phase === 'draw') {
    actions = `<div class="row mt">
      <button class="btn" onclick="sendMove({action:'drawStock'})">🂠 Comprar do monte (${s.stockCount})</button>
      <button class="btn-outline" onclick="sendMove({action:'drawDiscard'})" ${s.discardCount ? '' : 'disabled style="opacity:.5"'}>♻️ Pegar o lixo inteiro (${s.discardCount})</button>
    </div>`;
  } else if (myTurn) {
    actions = `<p class="center muted">Toque nas cartas para selecionar: baixe jogos de 3+, acrescente num jogo da sua dupla ou descarte 1 para passar.</p>
      <div class="row mt" style="flex-wrap:wrap">
        <button class="btn-gold" onclick="meldSelected()">⬇️ Baixar jogo (${selCards.size} selecionada${selCards.size === 1 ? '' : 's'})</button>
        <button class="btn" onclick="meldDiscard()">🗑️ Descartar selecionada</button>
      </div>`;
  }
  const meldsHtml = (team) => (s.melds?.[team] || []).length
    ? s.melds[team].map((m, mi) => `<div class="meld-row" ${myTurn && s.phase === 'play' && team === myTeam ? `onclick="meldAdd(${mi})" role="button" title="Acrescentar a carta selecionada"` : ''}>
        <div class="hand-row small-hand" style="justify-content:flex-start">${m.cards.map((c) => playingCard(c, { small: true })).join('')}</div>
        <span class="muted" style="font-size:.82rem;font-weight:800">${m.cards.length >= 7 ? '🏆 canastra!' : `${m.cards.length} cartas`}</span>
      </div>`).join('')
    : '<p class="muted" style="font-size:.9rem">Nenhum jogo baixado ainda.</p>';
  return `<div class="card felt">
    <div class="center" style="font-weight:900">Placar: <span class="gold">${s.score[0]}</span> × <span class="gold">${s.score[1]}</span>
      <span class="muted">· mão ${s.handNumber} · meta ${s.target} · ${name(0)}+${name(2)} contra ${name(1)}+${name(3)}</span></div>
    <div class="row mt" style="justify-content:center;gap:26px">
      <div class="center"><div class="muted" style="font-size:.85rem;font-weight:800">MONTE (${s.stockCount})</div>
        <div class="pcard back">👑</div></div>
      <div class="center"><div class="muted" style="font-size:.85rem;font-weight:800">LIXO (${s.discardCount})</div>
        ${s.discardTop ? playingCard(s.discardTop) : s.discardCount ? '<div class="pcard back">👑</div>' : '<div class="pcard empty"></div>'}
        ${room.game === 'buracoFechado' && s.discardCount ? '<div class="muted" style="font-size:.8rem">fechado</div>' : ''}</div>
      <div class="center"><div class="muted" style="font-size:.85rem;font-weight:800">MORTOS</div>
        <div style="font-weight:900">${(s.mortoCounts || []).map((n, t) => `dupla ${t + 1}: ${n ? '🂠' : '✅ pego'}`).join('<br>')}</div></div>
    </div>
    <h4 class="mt" style="margin-bottom:4px">Jogos da dupla adversária</h4>
    ${meldsHtml(1 - myTeam)}
    <h4 class="mt" style="margin-bottom:4px">Jogos da sua dupla ${myTurn && s.phase === 'play' ? '<span class="muted" style="font-size:.85rem">(toque num jogo p/ acrescentar a carta selecionada)</span>' : ''}</h4>
    ${meldsHtml(myTeam)}
    ${finished && s.revealedHands ? `<h4 class="center mt">Mãos reveladas</h4>
      ${s.revealedHands.map((h, seat) => `<div class="center muted" style="font-size:.9rem;font-weight:800">${name(seat)}</div>
        <div class="hand-row small-hand">${h.map((c) => playingCard(c, { small: true })).join('')}</div>`).join('')}` : ''}
    <h4 class="center" style="margin:14px 0 6px">Suas cartas (${(s.myHand || []).length})</h4>
    <div class="hand-row pife-hand">
      ${(s.myHand || []).map((c, i) => playingCard(c, {
        small: true, sel: selCards.has(i),
        onclick: myTurn && s.phase === 'play' ? `toggleSelCard(${i})` : '',
      })).join('')}
    </div>
    ${actions}
    <p class="center muted" style="font-size:.88rem">${esc(s.help || '')}</p>
  </div>`;
}
function boardCacheta(s, finished) {
  const myTurn = !finished && s.turn === room.seat;
  const canBeatIdx = new Set((s.legalMoves || []).filter((m) => m.canBeat).map((m) => m.index));
  let actions = '';
  if (myTurn && s.phase === 'draw') {
    actions = `<div class="row mt">
      <button class="btn" onclick="sendMove({action:'drawStock'})">🂠 Comprar do monte (${s.stockCount})</button>
      <button class="btn-outline" onclick="sendMove({action:'drawDiscard'})" ${s.discardTop ? '' : 'disabled style="opacity:.5"'}>♻️ Pegar o descarte</button>
    </div>`;
  } else if (myTurn && s.phase === 'discard') {
    actions = `<p class="center muted">Toque na carta que quer descartar.${canBeatIdx.size ? ' <strong class="gold">Você pode BATER!</strong> Toque na carta destacada.' : ''}</p>`;
  }
  return `<div class="card felt">
    <div class="row" style="justify-content:center;gap:26px">
      <div class="center"><div class="muted" style="font-size:.85rem;font-weight:800">VIRA</div>
        ${playingCard(s.vira)}<div class="gold" style="font-weight:900;font-size:.9rem">Coringa: ${s.wildRank} e JK</div></div>
      <div class="center"><div class="muted" style="font-size:.85rem;font-weight:800">MONTE (${s.stockCount})</div>
        <div class="pcard back">👑</div></div>
      <div class="center"><div class="muted" style="font-size:.85rem;font-weight:800">DESCARTE</div>
        ${playingCard(s.discardTop)}</div>
    </div>
    ${finished && s.revealedHands ? `<h4 class="center mt">Mãos reveladas</h4>
      ${s.revealedHands.map((h, seat) => `<div class="center muted" style="font-size:.9rem;font-weight:800">${esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`)}</div>
        <div class="hand-row small-hand">${h.map((c) => playingCard(c, { small: true })).join('')}</div>`).join('')}` : ''}
    <h4 class="center" style="margin:14px 0 6px">Suas cartas (${(s.myHand || []).length})</h4>
    <div class="hand-row pife-hand">
      ${(s.myHand || []).map((c, i) => playingCard(c, {
        small: true, sel: canBeatIdx.has(i),
        onclick: myTurn && s.phase === 'discard'
          ? `sendMove({action:'discard',index:${i}${canBeatIdx.has(i) ? ',declare:true' : ''}})` : '',
      })).join('')}
    </div>
    ${actions}
    <p class="center muted" style="font-size:.88rem">${esc(s.help || '')}</p>
  </div>`;
}

// --- Sueca / Copas
window.copasPass = () => {
  if (selCards.size !== 3) return toast('Selecione exatamente 3 cartas para passar.');
  sendMove({ action: 'pass', indexes: [...selCards].sort((a, b) => a - b) });
};
function boardTrick(s, finished) {
  const name = (seat) => esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`);
  const isCopas = room.game === 'copas';
  const myTurn = !finished && s.turn === room.seat;
  const passPhase = isCopas && s.phase === 'pass' && !finished;
  const iMustPass = passPhase && (s.pendingPass || []).includes(room.seat);
  const legalIdx = new Set(myTurn && !passPhase ? (s.legalMoves || []).map((m) => m.index) : []);
  let actions = '';
  if (!finished && s.phase === 'handEnd') {
    actions = `<button class="btn-gold mt" onclick="sendMove({action:'nextHand'})">▶ Próxima mão</button>`;
  } else if (iMustPass) {
    actions = `<p class="center muted">Selecione <strong>3 cartas</strong> para passar ${s.passDirection ? `(${esc(s.passDirection)})` : ''}.</p>
      <div class="center"><button class="btn-gold" onclick="copasPass()">➡️ Passar ${selCards.size}/3 cartas</button></div>`;
  } else if (passPhase) {
    actions = '<p class="center muted">⏳ Aguardando os outros passarem as cartas...</p>';
  } else if (myTurn) {
    actions = '<p class="center muted">Toque numa carta para jogar (siga o naipe da vaza).</p>';
  }
  const trick = (s.trick?.length ? s.trick : (s.lastTrick?.cards || s.lastTrick || []));
  return `<div class="card felt">
    <div class="center" style="font-weight:900">
      ${isCopas
        ? `Pontos (menor é melhor): ${(s.score || []).map((v, seat) => `${name(seat)} <span class="gold">${v}</span>`).join(' · ')}
           <span class="muted">· rodada ${s.handNumber} · copas ${s.heartsBroken ? 'abertas ♥' : 'fechadas'}</span>`
        : `Jogos: <span class="gold">${s.score[0]}</span> × <span class="gold">${s.score[1]}</span>
           <span class="muted">· mão ${s.handNumber} · pontos da mão ${s.handPoints?.[0] ?? 0} × ${s.handPoints?.[1] ?? 0} · primeiro a ${s.targetGames || 4} jogos</span>`}
    </div>
    ${!isCopas && s.trumpCard ? `<div class="center mt"><span class="muted" style="font-weight:800;font-size:.85rem">TRUNFO ${esc(s.trumpSuit || '')}</span><br>${playingCard(s.trumpCard, { small: true })}</div>` : ''}
    <h4 class="center" style="margin:14px 0 6px">Vaza ${s.trickNumber ? s.trickNumber : ''}</h4>
    <div class="truco-trick">
      ${(Array.isArray(trick) ? trick : []).map((t) => `
        <div class="center"><div class="muted" style="font-size:.78rem;font-weight:800">${name(t.seat)}</div>${playingCard(t.card, { small: true })}</div>`).join('')
        || '<p class="muted center">Mesa vazia — quem começa joga a primeira carta.</p>'}
    </div>
    <h4 class="center" style="margin:14px 0 6px">Suas cartas (${(s.myHand || []).length})</h4>
    <div class="hand-row pife-hand">
      ${(s.myHand || []).map((c, i) => playingCard(c, {
        small: true, sel: selCards.has(i),
        onclick: iMustPass ? `toggleSelCard(${i})`
          : myTurn && legalIdx.has(i) ? `sendMove({action:'play',index:${i}})` : '',
      })).join('')}
    </div>
    ${myTurn && !passPhase && legalIdx.size < (s.myHand || []).length
      ? '<p class="center muted" style="font-size:.85rem">Só dá para jogar carta do naipe da vaza (renúncia é recusada).</p>' : ''}
    ${actions}
    <p class="center muted" style="font-size:.88rem">${esc(s.help || '')}</p>
  </div>`;
}

// --- Escopa
function boardEscopa(s, finished) {
  const name = (seat) => esc((room.players || []).find((pl) => pl.seat === seat)?.name || `Jogador ${seat + 1}`);
  const myTurn = !finished && s.turn === room.seat;
  const team = (s.handCounts?.length) === 4;
  let actions = '';
  if (!finished && s.phase === 'handEnd') {
    actions = `<button class="btn-gold mt" onclick="sendMove({action:'nextHand'})">▶ Próxima mão</button>`;
  } else if (myTurn) {
    actions = `<p class="center muted">Escolha a jogada: capturar somando <strong>15</strong> é obrigatório quando dá.</p>
      <div class="center" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">
      ${(s.legalMoves || []).map((m) => `<button class="btn-outline btn-sm" onclick="sendMove({action:'play',index:${m.index},capture:${JSON.stringify(m.capture || [])}})">
        Jogar ${m.card.r}${m.card.s}${m.capture?.length ? ` e capturar ${(m.captureCards || []).map((c) => c.r + c.s).join(' + ')}` : ' na mesa'}${m.escopa ? ' 🎉 ESCOBA!' : ''}
      </button>`).join('')}
      </div>`;
  }
  return `<div class="card felt">
    <div class="center" style="font-weight:900">Placar: <span class="gold">${s.score[0]}</span> × <span class="gold">${s.score[1]}</span>
      <span class="muted">· mão ${s.handNumber} · meta ${s.targetScore || 11} · monte ${s.deckCount}
      ${team ? `· ${name(0)}+${name(2)} contra ${name(1)}+${name(3)}` : ''}</span></div>
    <div class="center muted" style="font-size:.9rem">Capturadas: ${(s.capturedCounts || []).map((n, seat) => `${name(seat)} ${n}`).join(' · ')}
      · escopas na mão: ${(s.handEscopas || []).join(' × ')}</div>
    <h4 class="center" style="margin:14px 0 6px">Mesa</h4>
    <div class="hand-row">${(s.table || []).map((c) => playingCard(c)).join('')
      || '<span class="muted">Mesa limpa!</span>'}</div>
    <h4 class="center" style="margin:14px 0 6px">Suas cartas</h4>
    <div class="hand-row">${(s.myHand || []).map((c) => playingCard(c)).join('')
      || '<span class="muted">Sem cartas — redistribuindo...</span>'}</div>
    ${actions}
    <p class="center muted" style="font-size:.88rem">${esc(s.help || '')}</p>
  </div>`;
}

// --- Spider / FreeCell (solo)
function solitaireHeader(s, extra) {
  const secs = Math.max(0, Math.floor((Date.now() - (s.startedAt || Date.now())) / 1000));
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  return `<div class="center" style="font-weight:900">Movimentos: <span class="gold">${s.moves}</span>
    <span class="muted">· tempo ${time} ${extra || ''}</span></div>`;
}
function solitaireButtons(s, finished) {
  if (finished) return '';
  return `<div class="row mt" style="flex-wrap:wrap">
    <button class="btn-ghost" onclick="sendMove({action:'undo'})" ${s.undoCount ? '' : 'disabled style="opacity:.5"'}>↩️ Desfazer</button>
    <button class="btn-ghost" onclick="if(confirm('Começar um jogo novo?'))sendMove({action:'newGame'})">🔄 Novo jogo</button>
  </div>`;
}
function tableauHtml(s, finished, overlap) {
  const isSel = (col, i) => klonSel && klonSel.type === 'tableau' && klonSel.index === col && klonSel.cardIndex === i;
  return `<div class="klon-tableau mt" style="grid-template-columns:repeat(${s.tableau.length},1fr)">
    ${s.tableau.map((pile, col) => `<div class="klon-col">
      ${pile.length ? pile.map((c, i) => c.up === false
        ? `<div class="klon-card" style="margin-top:${i ? -overlap : 0}px"><div class="pcard back small">👑</div></div>`
        : `<div class="klon-card" style="margin-top:${i ? -overlap : 0}px">${playingCard(c, {
            small: true, sel: isSel(col, i),
            onclick: finished ? '' : klonSel && !(klonSel.type === 'tableau' && klonSel.index === col) && i === pile.length - 1
              ? `klonDest('tableau',${col})` : `klonSelect('tableau',${col},${i})`,
          })}</div>`).join('')
        : `<div class="pcard empty small" ${finished ? '' : `onclick="klonDest('tableau',${col})" role="button"`}></div>`}
    </div>`).join('')}
  </div>`;
}
function boardSpider(s, finished) {
  return `<div class="card felt klondike">
    ${solitaireHeader(s, `· sequências completas ${s.completedCount || 0}/8 · monte ${s.stockCount}`)}
    <div class="center mt">
      ${s.stockCount ? `<div class="pcard back" ${finished ? '' : `onclick="sendMove({action:'deal'})" role="button"`}>👑</div>
        <div class="muted" style="font-size:.85rem;font-weight:800">MONTE — toque p/ comprar linha (${s.dealsLeft ?? Math.floor(s.stockCount / 10)} linhas)</div>`
        : '<span class="muted">Monte vazio.</span>'}
    </div>
    ${tableauHtml(s, finished, 40)}
    ${solitaireButtons(s, finished)}
    <p class="center muted" style="font-size:.88rem">${esc(s.help || '')}</p>
  </div>`;
}
function boardFreecell(s, finished) {
  const isSel = (type, index) => klonSel && klonSel.type === type && klonSel.index === index;
  return `<div class="card felt klondike">
    ${solitaireHeader(s, `· fundações ${s.foundationCount || 0}/52`)}
    <div class="klon-top mt" style="grid-template-columns:1fr 1fr">
      <div>
        <div class="muted klon-label center">CÉLULAS LIVRES</div>
        <div class="hand-row small-hand">
          ${(s.freeCells || []).map((c, i) => c
            ? playingCard(c, { small: true, sel: isSel('freeCell', i),
                onclick: finished ? '' : klonSel && !(klonSel.type === 'freeCell' && klonSel.index === i)
                  ? `klonDest('freeCell',${i})` : `klonSelect('freeCell',${i})` })
            : `<div class="pcard empty small" ${finished ? '' : `onclick="klonDest('freeCell',${i})" role="button"`}>⬜</div>`).join('')}
        </div>
      </div>
      <div>
        <div class="muted klon-label center">FUNDAÇÕES</div>
        <div class="hand-row small-hand">
          ${(s.foundations || []).map((f, i) => f.length
            ? playingCard(f[f.length - 1], { small: true, sel: isSel('foundation', i),
                onclick: finished ? '' : `klonDest('foundation',${i})` })
            : `<div class="pcard empty small" ${finished ? '' : `onclick="klonDest('foundation',${i})" role="button"`}>A</div>`).join('')}
        </div>
      </div>
    </div>
    ${tableauHtml(s, finished, 40)}
    ${finished ? '' : `<div class="row mt" style="flex-wrap:wrap">
      <button class="btn-ghost" onclick="klonAutoFoundation()">⬆️ Mandar p/ fundação</button>
    </div>`}
    ${solitaireButtons(s, finished)}
    <p class="center muted" style="font-size:.88rem">${esc(s.help || '')}</p>
  </div>`;
}


// ------------------------------------------------------------------ categorias CARTAS / SINUCA
function catalogScreen(title, icon, catalog, backLabel) {
  $app.innerHTML = `
    <div class="topbar">
      <button class="btn-ghost btn-sm" onclick="go('home')">← Início</button>
      <strong>${icon} ${title}</strong>
      <div style="font-size:28px">👑</div>
    </div>
    <div class="catalog-grid">
      ${catalog.map(([id, ic, name, desc, playable]) => `
        <div class="catalog-card ${playable ? '' : 'soon'}">
          <div class="cat-icon">${ic}</div>
          <strong>${name}</strong>
          <small>${desc}</small>
          ${playable
            ? `<button class="btn btn-sm mt" onclick="pickGame('${id}')">▶ JOGAR</button>`
            : '<button class="btn-ghost btn-sm mt" disabled>Em breve</button>'}
        </div>`).join('')}
    </div>
    <p class="muted center" style="font-size:.9rem">Novos jogos entram aos poucos, testados um a um. Tudo gratuito, valendo pontos.</p>
    ${nav('lobby')}`;
}
function renderCards() { catalogScreen('CARTAS', '🃏', CARD_CATALOG); }
function renderPool() { catalogScreen('SINUCA', '🎱', POOL_CATALOG); }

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
          <div><strong>${GAMES[r.game]?.icon || '🎮'} ${GAMES[r.game]?.name || r.game}</strong> · ${r.league}${r.round > 1 ? ` · rodada ${r.round}` : ''}<br>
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
  if (screen === 'cards') return renderCards();
  if (screen === 'pool') return renderPool();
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
