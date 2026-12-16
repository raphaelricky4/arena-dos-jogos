// Teste de ponta a ponta: sobe o servidor, cria 2 jogadores, joga os 6 jogos
// online alternando turnos pelo link/código e confere pontos e ranking.
// Uso: npm test
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 3457;
const BASE = `http://localhost:${PORT}`;
const dbFile = path.join(os.tmpdir(), `arena-test-${Date.now()}.db`);
let failures = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) failures++;
}
async function call(method, url, token, body) {
  const res = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-token': token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const engine = require('../lib/engine');

async function playGame(game, host, guest, maxSteps) {
  const created = await call('POST', '/api/rooms', host.token, { game, league: 'Bronze', mode: 'online' });
  const code = created.data.code;
  check(`${game}: sala criada com código`, !!code, code);

  const page = await fetch(`${BASE}/sala/${code}`);
  check(`${game}: link de convite /sala/${code} abre o app`, page.status === 200 && (await page.text()).includes('Arena dos Jogos'));

  let joined = await call('POST', `/api/rooms/${code}/join`, guest.token, {});
  if (game === 'domino') // sala de espera: anfitrião começa (individual, 2 jogadores)
    joined = await call('POST', `/api/rooms/${code}/start`, host.token, {});
  check(`${game}: convidado entrou pelo código e partida começou`, joined.data.status === 'playing');

  const third = await call('POST', '/api/players', null, { name: 'Terceiro' });
  const full = await call('POST', `/api/rooms/${code}/join`, third.data.token, {});
  check(`${game}: terceiro jogador é recusado (sala cheia)`, full.status === 409);

  const players = [host, guest];
  let view = joined.data;
  let steps = 0;
  while (view.status === 'playing' && steps < maxSteps) {
    steps++;
    if (game === 'bingo') {
      // Sorteia respeitando o ritmo do servidor e tenta gritar bingo.
      const draw = await call('POST', `/api/rooms/${code}/move`, host.token, { move: { action: 'draw' } });
      if (draw.status !== 200) { await new Promise((r) => setTimeout(r, 2600)); continue; }
      view = draw.data;
      for (const p of players) {
        const claim = await call('POST', `/api/rooms/${code}/move`, p.token, { move: { action: 'claim', kind: 'line' } });
        if (claim.status === 200) { view = claim.data; break; }
      }
      if (view.state?.finished) break; // vitória: sessão aguarda revanche
      if (steps >= 12) break; // não espera a cartela fechar no teste
      continue;
    }
    if (view.state?.finished && !view.state.draw) break; // vitória: aguarda revanche
    if (view.state?.finished && view.state.draw) {
      // Empate: nova rodada na mesma sala, sem sair da partida.
      view = (await call('POST', `/api/rooms/${code}/rematch`, host.token, {})).data;
      continue;
    }
    const seat = view.state.turn;
    const mine = await call('GET', `/api/rooms/${code}`, players[seat].token);
    const moves = mine.data.state.legalMoves;
    if (!moves.length) break;
    const res = await call('POST', `/api/rooms/${code}/move`, players[seat].token, { move: pick(moves) });
    if (res.status !== 200) { check(`${game}: jogada legal aceita`, false, res.data.error); break; }
    view = res.data;
  }
  check(`${game}: partida avançou (${steps} passos, status ${view.status})`, steps > 0);
  return { code, view };
}

async function main() {
  const server = spawn('node', ['server.js'], {
    cwd: path.join(__dirname, '..'),
    // Prazo de aceite da revanche curto no teste (produção: 60s).
    env: { ...process.env, PORT: String(PORT), DB_PATH: dbFile, REMATCH_ACCEPT_MS: '3000', BINGO_DRAW_MS: '300', LUDO_BOT_STEP_MS: '250' },
    stdio: 'pipe',
  });
  try {
    await new Promise((resolve, reject) => {
      server.stdout.on('data', (d) => { if (String(d).includes('no ar')) resolve(); });
      server.stderr.on('data', (d) => process.stderr.write(d));
      setTimeout(() => reject(new Error('servidor não subiu')), 8000);
    });
    check('servidor subiu', true);

    const host = (await call('POST', '/api/players', null, { name: 'Raphael' })).data;
    const guest = (await call('POST', '/api/players', null, { name: 'Convidada' })).data;
    check('perfis criados com 100 pontos', host.points === 100 && guest.points === 100);

    // Empate joga de novo sem sair da partida (jogo da velha online).
    const dHost = (await call('POST', '/api/players', null, { name: 'EmpateA' })).data;
    const dGuest = (await call('POST', '/api/players', null, { name: 'EmpateB' })).data;
    const dRoom = await call('POST', '/api/rooms', dHost.token, { game: 'velha', league: 'Bronze', mode: 'online' });
    const dCode = dRoom.data.code;
    await call('POST', `/api/rooms/${dCode}/join`, dGuest.token, {});
    // Sequência que empata: X O X / X O O / O X X
    const drawSeq = [[dHost, 0], [dGuest, 1], [dHost, 2], [dGuest, 4], [dHost, 3], [dGuest, 5], [dHost, 7], [dGuest, 6], [dHost, 8]];
    let dView;
    for (const [p, cell] of drawSeq)
      dView = (await call('POST', `/api/rooms/${dCode}/move`, p.token, { move: { cell } })).data;
    check('empate: sala continua em andamento (não encerra)', dView.status === 'playing' && dView.state.draw === true);
    check('empate: placar da sessão registra 1 empate', dView.state.session.draws === 1 && dView.state.round === 1);
    const dMe1 = await call('GET', '/api/me', dHost.token);
    const dMe2 = await call('GET', '/api/me', dGuest.token);
    check('empate: +10 pontos para cada um, uma única vez', dMe1.data.points === 110 && dMe2.data.points === 110
      && dMe1.data.draws === 1 && dMe2.data.draws === 1, `${dMe1.data.points}/${dMe2.data.points} pts`);
    const dHist = await call('GET', '/api/history', dHost.token);
    check('empate: registrado no histórico', dHist.data.history.length === 1 && dHist.data.history[0].result === 'empate');
    // Botão "Jogar de novo agora": rodada 2 na mesma sala, convidado começa.
    const rematch = await call('POST', `/api/rooms/${dCode}/rematch`, dGuest.token, {});
    check('empate: rodada 2 começa na mesma sala, tabuleiro limpo',
      rematch.data.code === dCode && rematch.data.status === 'playing' && rematch.data.state.round === 2
      && rematch.data.state.board.every((v) => v === 0) && rematch.data.state.turn === 1);
    // Rodada 2: convidado (O) vence na linha de cima.
    const winSeq = [[dGuest, 0], [dHost, 3], [dGuest, 1], [dHost, 4], [dGuest, 2]];
    for (const [p, cell] of winSeq)
      dView = (await call('POST', `/api/rooms/${dCode}/move`, p.token, { move: { cell } })).data;
    check('rodada 2: vitória mantém a sessão aberta p/ revanche, placar atualizado',
      dView.status === 'playing' && dView.state.finished && dView.state.session.wins[1] === 1
      && dView.state.session.draws === 1
      && dView.state.rematch.accepts[0] === false && dView.state.rematch.accepts[1] === false);
    const dMe3 = await call('GET', '/api/me', dHost.token);
    const dMe4 = await call('GET', '/api/me', dGuest.token);
    check('rodada 2: pontos sem duplicar o empate', dMe3.data.points === 115 && dMe4.data.points === 140,
      `${dMe3.data.points}/${dMe4.data.points} pts`);
    const dHist2 = await call('GET', '/api/history', dHost.token);
    check('histórico: empate e rodada 2 registrados', dHist2.data.history.length === 2
      && dHist2.data.history.some((h) => h.result === 'empate')
      && dHist2.data.history.some((h) => h.result === 'derrota' && h.round === 2));
    // Revanche online: um aceita e aguarda; o outro aceita e a rodada 3
    // começa na mesma sala, sem voltar ao menu e sem pontos duplicados.
    const acc1 = await call('POST', `/api/rooms/${dCode}/rematch`, dHost.token, {});
    check('revanche: só um aceitou, aguardando o adversário na mesma sala',
      acc1.data.code === dCode && acc1.data.status === 'playing' && acc1.data.state.round === 2
      && acc1.data.state.rematch.accepts[0] === true && acc1.data.state.rematch.accepts[1] === false);
    const acc2 = await call('POST', `/api/rooms/${dCode}/rematch`, dGuest.token, {});
    check('revanche: os dois aceitaram, rodada 3 na mesma sala, tabuleiro limpo',
      acc2.data.code === dCode && acc2.data.status === 'playing' && acc2.data.state.round === 3
      && !acc2.data.state.finished && acc2.data.state.board.every((v) => v === 0)
      && acc2.data.state.turn === 0 && acc2.data.state.session.wins[1] === 1);
    const dMe5 = await call('GET', '/api/me', dHost.token);
    const dMe6 = await call('GET', '/api/me', dGuest.token);
    check('revanche: aceitar não duplica pontos', dMe5.data.points === 115 && dMe6.data.points === 140);

    // Revanche: um aceita, o outro sai -> sessão encerra sem pontos extras.
    const rHost = (await call('POST', '/api/players', null, { name: 'RevancheA' })).data;
    const rGuest = (await call('POST', '/api/players', null, { name: 'RevancheB' })).data;
    const rRoom = await call('POST', '/api/rooms', rHost.token, { game: 'velha', league: 'Bronze', mode: 'online' });
    const rCode = rRoom.data.code;
    await call('POST', `/api/rooms/${rCode}/join`, rGuest.token, {});
    let rView;
    for (const [p, cell] of [[rHost, 0], [rGuest, 3], [rHost, 1], [rGuest, 4], [rHost, 2]])
      rView = (await call('POST', `/api/rooms/${rCode}/move`, p.token, { move: { cell } })).data;
    check('revanche: vitória abre tela de resultado na mesma sala',
      rView.status === 'playing' && rView.state.winner === 0 && !!rView.state.rematch);
    const rAcc = await call('POST', `/api/rooms/${rCode}/rematch`, rHost.token, {});
    check('revanche: vencedor aceitou e aguarda', rAcc.data.state.rematch.accepts[0] === true
      && rAcc.data.state.round === 1);
    const rLeave = await call('POST', `/api/rooms/${rCode}/resign`, rGuest.token, {});
    check('revanche: outro saiu, sessão encerra sem prender ninguém',
      rLeave.data.status === 'finished' && rLeave.data.state.rematch.declinedBy === 1);
    const rMe1 = await call('GET', '/api/me', rHost.token);
    const rMe2 = await call('GET', '/api/me', rGuest.token);
    check('revanche: sair não gera pontos extras', rMe1.data.points === 130 && rMe2.data.points === 105,
      `${rMe1.data.points}/${rMe2.data.points} pts`);

    // Revanche: ninguém aceita no prazo -> expira e encerra a sessão.
    const tRoom = await call('POST', '/api/rooms', rHost.token, { game: 'velha', league: 'Bronze', mode: 'online' });
    const tCode = tRoom.data.code;
    await call('POST', `/api/rooms/${tCode}/join`, rGuest.token, {});
    for (const [p, cell] of [[rHost, 0], [rGuest, 3], [rHost, 1], [rGuest, 4], [rHost, 2]])
      await call('POST', `/api/rooms/${tCode}/move`, p.token, { move: { cell } });
    await call('POST', `/api/rooms/${tCode}/rematch`, rGuest.token, {});
    await new Promise((r) => setTimeout(r, 3200));
    const tView = await call('GET', `/api/rooms/${tCode}`, rGuest.token);
    check('revanche: prazo estourou, sessão encerrada como expirada',
      tView.data.status === 'finished' && tView.data.state.rematch.expired === true);

    // Contra o computador: "Jogar novamente" começa na hora, mesma sessão.
    const bPlayer = (await call('POST', '/api/players', null, { name: 'BotRevanche' })).data;
    const bRoom = await call('POST', '/api/rooms', bPlayer.token, { game: 'velha', league: 'Bronze', mode: 'bot' });
    const bResign = await call('POST', `/api/rooms/${bRoom.data.code}/resign`, bPlayer.token, {});
    check('bot: fim de partida oferece revanche (computador já aceitou)',
      bResign.data.status === 'playing' && bResign.data.state.rematch.accepts[1] === true);
    const bAgain = await call('POST', `/api/rooms/${bRoom.data.code}/rematch`, bPlayer.token, {});
    check('bot: jogar novamente abre rodada 2 na mesma sala',
      bAgain.data.code === bRoom.data.code && bAgain.data.status === 'playing'
      && bAgain.data.state.round === 2 && !bAgain.data.state.finished
      && bAgain.data.state.session.wins[1] === 1);
    const bMe = await call('GET', '/api/me', bPlayer.token);
    check('bot: pontos da rodada 1 sem duplicar', bMe.data.points === 105);

    const velha = await playGame('velha', host, guest, 20);
    check('velha: rodada terminou aguardando revanche', velha.view.status === 'playing'
      && velha.view.state.finished && !!velha.view.state.rematch);

    // Jogada fora da vez / ilegal é recusada
    const room2 = await call('POST', '/api/rooms', host.token, { game: 'xadrez', league: 'Ouro', mode: 'online' });
    await call('POST', `/api/rooms/${room2.data.code}/join`, guest.token, {});
    const illegal = await call('POST', `/api/rooms/${room2.data.code}/move`, host.token, { move: { from: 60, to: 36 } });
    check('xadrez: jogada ilegal recusada pelo servidor', illegal.status === 400, illegal.data.error);
    const wrongTurn = await call('POST', `/api/rooms/${room2.data.code}/move`, guest.token, { move: { from: 12, to: 28 } });
    check('xadrez: jogar fora da vez é recusado', wrongTurn.status === 400, wrongTurn.data.error);
    const resign = await call('POST', `/api/rooms/${room2.data.code}/resign`, guest.token, {});
    check('xadrez: desistência dá vitória ao outro e oferece revanche',
      resign.data.status === 'playing' && resign.data.winnerName === 'Raphael' && !!resign.data.state.rematch);
    const decline = await call('POST', `/api/rooms/${room2.data.code}/resign`, guest.token, {});
    check('xadrez: sair na tela de resultado encerra a sessão',
      decline.data.status === 'finished' && decline.data.state.rematch.declinedBy === 1);

    await playGame('damas', host, guest, 400);
    await playGame('domino', host, guest, 300);

    // ---- Dominó clássico: cadeia em cobra, compra/passe, batida/tranca ----
    // Layout da mesa (função pura do cliente): cadeia longa dobra nas pontas
    // sem sobrepor pedras e sem sair da largura da mesa.
    const appJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
    const layoutSrc = appJs.match(/function dominoLayout[\s\S]*?\n}\nconst PIP_POS/);
    check('dominó: layout da cadeia existe no cliente', !!layoutSrc);
    const dominoLayout = eval(`(${layoutSrc[0].replace(/\nconst PIP_POS$/, '')})`);
    const longChain = [[6,6],[6,5],[5,5],[5,4],[4,4],[4,3],[3,3],[3,2],[2,2],[2,1],[1,1],[1,0],[0,0],[0,6],[6,4],[4,2],[2,0],[0,5],[5,3],[3,1]];
    const placed = dominoLayout(longChain);
    const overlap = placed.some((a, i) => placed.some((b, j) => j > i
      && Math.abs(a.cx - b.cx) * 2 < a.w + b.w - 0.02 && Math.abs(a.cy - b.cy) * 2 < a.h + b.h - 0.02));
    check('dominó: cadeia longa dobra (curvas de 90°) sem sobrepor pedras',
      placed.length === longChain.length && placed.some((p) => p.corner) && !overlap);
    check('dominó: cadeia cabe na mesa (sem rolagem horizontal)',
      placed.every((p) => p.cx - p.w / 2 >= -0.01 && p.cx + p.w / 2 <= 12.51));
    check('dominó: carroças ficam em pé atravessadas',
      placed.filter((p) => p.tile[0] === p.tile[1]).every((p) => p.vert));

    // Partida completa contra o computador: compra do monte, passa quando o
    // monte acaba, bate ou tranca, com contagem e mão revelada no fim.
    const domPlayer = (await call('POST', '/api/players', null, { name: 'DominoBot' })).data;
    const domRoom = await call('POST', '/api/rooms', domPlayer.token, { game: 'domino', league: 'Bronze', mode: 'bot' });
    let dv = domRoom.data, dGuard = 0, sawDraw = false, sawPass = false, handHidden = true;
    while (dv.status === 'playing' && dGuard++ < 400) {
      if (dv.state?.finished && dv.state.draw) {
        dv = (await call('POST', `/api/rooms/${dv.code}/rematch`, domPlayer.token, {})).data;
        continue;
      }
      if (dv.state?.finished) break;
      if (dv.state.hands[1].length) handHidden = false; // mão do bot escondida
      const moves = dv.state.legalMoves;
      if (!moves.length) break;
      if (moves.some((m) => m.action === 'draw')) sawDraw = true;
      if (moves.some((m) => m.action === 'pass')) sawPass = true;
      const res = await call('POST', `/api/rooms/${dv.code}/move`, domPlayer.token, { move: moves[0] });
      if (res.status !== 200) { check('dominó: jogada legal aceita', false, res.data.error); break; }
      dv = res.data;
    }
    check('dominó contra o computador: rodada terminou (batida ou tranca)',
      dv.status === 'playing' && dv.state.finished && !!dv.state.rematch,
      `compras=${sawDraw} passes=${sawPass} cadeia=${dv.state.chain.length}`);
    check('dominó: mão do adversário escondida durante a rodada', handHidden);
    const domSums = dv.state.hands.map((h) => h.reduce((a, t) => a + t[0] + t[1], 0));
    check('dominó: contagem de pontos na mão confere e mão é revelada no fim',
      JSON.stringify(domSums) === JSON.stringify(dv.state.sums)
      && dv.state.hands[1].length === dv.state.opponentCount,
      `pontos na mão ${domSums.join(' × ')}`);
    const domAgain = await call('POST', `/api/rooms/${dv.code}/rematch`, domPlayer.token, {});
    check('dominó: revanche continua na mesma partida',
      domAgain.data.code === dv.code && domAgain.data.state.round === dv.state.round + 1
      && !domAgain.data.state.finished && domAgain.data.state.chain.length <= 1);
    // Motor: 4 jogadores em dupla, tranca soma a dupla; batida vence a dupla.
    const domTeam = engine.createGame('domino', 4, { teamMode: true });
    check('dominó dupla motor: 4 jogadores, 7 pedras cada, monte vazio',
      domTeam.teamMode && domTeam.hands.every((h) => h.length === 7) && domTeam.pile.length === 0);
    const dom3 = engine.createGame('domino', 3);
    check('dominó motor: 3 jogadores individual, 7 pedras cada, monte com 7',
      !dom3.teamMode && dom3.hands.every((h) => h.length === 7) && dom3.pile.length === 7);
    const domLock = engine.createGame('domino', 4, { teamMode: true });
    domLock.chain = [[6, 6]]; domLock.left = 6; domLock.right = 6; domLock.pile = [];
    domLock.hands = [[[0, 1]], [[5, 5]], [[0, 2]], [[4, 4]]]; // duplas: 3 x 18
    for (let i = 0; i < 4; i++) engine.applyMove('domino', domLock, domLock.turn, { action: 'pass' });
    check('dominó dupla motor: tranca soma os parceiros e vence a dupla com menos pontos',
      domLock.finished && domLock.winnerTeam === 0
      && JSON.stringify(domLock.winningSeats) === '[0,2]'
      && JSON.stringify(domLock.teamSums) === '[3,18]');
    const domBat = engine.createGame('domino', 4, { teamMode: true });
    domBat.chain = [[6, 6]]; domBat.left = 6; domBat.right = 6; domBat.pile = [];
    domBat.hands = [[[0, 1]], [[5, 5]], [[6, 3]], [[4, 4]]];
    domBat.turn = 2;
    engine.applyMove('domino', domBat, 2, { tile: [6, 3], side: 'right' });
    check('dominó dupla motor: parceiro bateu, vitória da dupla inteira',
      domBat.finished && domBat.winnerTeam === 0
      && JSON.stringify(domBat.winningSeats) === '[0,2]');

    // Sala em dupla com 4 jogadores até o fim da rodada + revanche.
    const dp = [];
    for (const name of ['DomAna', 'DomBia', 'DomCaio', 'DomDuda'])
      dp.push((await call('POST', '/api/players', null, { name })).data);
    const dTeamRoom = await call('POST', '/api/rooms', dp[0].token, { game: 'domino', league: 'Bronze', mode: 'online' });
    const dtCode = dTeamRoom.data.code;
    check('dominó 4 jogadores: sala criada aguardando, 1/4',
      dTeamRoom.data.status === 'waiting' && dTeamRoom.data.playerCount === 1 && dTeamRoom.data.maxPlayers === 4);
    for (let i = 1; i < 4; i++) await call('POST', `/api/rooms/${dtCode}/join`, dp[i].token, {});
    const dtWait = await call('GET', `/api/rooms/${dtCode}`, dp[0].token);
    check('dominó 4 jogadores: sala de espera cheia 4/4', dtWait.data.playerCount === 4 && dtWait.data.status === 'waiting');
    const dtFifth = (await call('POST', '/api/players', null, { name: 'DomQuinto' })).data;
    const dtFull = await call('POST', `/api/rooms/${dtCode}/join`, dtFifth.token, {});
    check('dominó 4 jogadores: quinto jogador é recusado (sala cheia)', dtFull.status === 409);
    const dtStartGuest = await call('POST', `/api/rooms/${dtCode}/start`, dp[1].token, { teamMode: true });
    check('dominó dupla: só o anfitrião começa e escolhe o modo', dtStartGuest.status === 403);
    let dtView = (await call('POST', `/api/rooms/${dtCode}/start`, dp[0].token, { teamMode: true })).data;
    check('dominó dupla: começou 2x2, 7 pedras cada, monte vazio, mãos escondidas',
      dtView.status === 'playing' && dtView.state.teamMode === true
      && dtView.players.every((pl) => pl.tileCount === 7) && dtView.state.pileCount === 0
      && dtView.state.hands[0].length === 7 && dtView.state.hands[1].length === 0
      && dtView.state.hands[2].length === 0 && dtView.state.hands[3].length === 0);
    let dtSteps = 0, dtTurns = [];
    while (!dtView.state.finished && dtSteps++ < 300) {
      const seat = dtView.state.turn;
      dtTurns.push(seat);
      const mine = (await call('GET', `/api/rooms/${dtCode}`, dp[seat].token)).data;
      const moves = mine.state.legalMoves;
      if (!moves.length) break;
      const res = await call('POST', `/api/rooms/${dtCode}/move`, dp[seat].token, { move: moves[0] });
      if (res.status !== 200) { check('dominó dupla: jogada legal aceita', false, res.data.error); break; }
      dtView = res.data;
    }
    check('dominó dupla: rodada completa terminou (batida ou tranca) com placar por dupla',
      dtView.state.finished && (dtView.state.draw || dtView.state.winningSeats?.length === 2)
      && Array.isArray(dtView.state.teamSums) && Array.isArray(dtView.state.sums)
      && dtView.state.hands.every((h, seat) => h.length === dtView.players[seat].tileCount),
      dtView.state.draw ? 'empate de duplas' : `dupla vencedora: assentos ${dtView.state.winningSeats} em ${dtSteps} jogadas`);
    check('dominó dupla: turnos alternaram entre as duplas (1,2,3,4...)',
      dtTurns.slice(0, 8).every((seat, i) => seat === i % 4), dtTurns.slice(0, 8).join(','));
    const dtPoints = [];
    for (const pl of dp) dtPoints.push((await call('GET', '/api/me', pl.token)).data.points);
    const dtExpected = dp.map((_, seat) => dtView.state.draw ? 110
      : dtView.state.winningSeats.includes(seat) ? 130 : 105);
    check('dominó dupla: pontos uma única vez (dupla vencedora 30 cada, outra 5)',
      JSON.stringify(dtPoints) === JSON.stringify(dtExpected), dtPoints.join('/'));
    if (!dtView.state.draw) {
      const partnerSeat = dtView.state.winningSeats[1];
      const dtHist = await call('GET', '/api/history', dp[partnerSeat].token);
      check('dominó dupla: histórico do parceiro registra vitória',
        dtHist.data.history.length === 1 && dtHist.data.history[0].result === 'vitória');
    }
    const dtWant = await call('POST', `/api/rooms/${dtCode}/rematch`, dp[1].token, {});
    if (!dtView.state.draw)
      check('dominó dupla revanche: convidado pede e aguarda o anfitrião',
        dtWant.data.state.round === 1 && dtWant.data.state.finished);
    const dtAgain = await call('POST', `/api/rooms/${dtCode}/rematch`, dp[0].token, {});
    check('dominó dupla revanche: rodada 2 na mesma sala, mesmas duplas',
      dtAgain.data.code === dtCode && dtAgain.data.state.round === 2
      && dtAgain.data.state.teamMode === true && dtAgain.data.playerCount === 4
      && !dtAgain.data.state.finished
      && dtAgain.data.players.every((pl) => pl.tileCount === 7));
    const dtPoints2 = [];
    for (const pl of dp) dtPoints2.push((await call('GET', '/api/me', pl.token)).data.points);
    check('dominó dupla revanche: não duplica pontos',
      JSON.stringify(dtPoints2) === JSON.stringify(dtPoints));

    // Individual com 3 jogadores.
    const ip = [];
    for (const name of ['DomIndA', 'DomIndB', 'DomIndC'])
      ip.push((await call('POST', '/api/players', null, { name })).data);
    const iRoom = await call('POST', '/api/rooms', ip[0].token, { game: 'domino', league: 'Bronze', mode: 'online' });
    await call('POST', `/api/rooms/${iRoom.data.code}/join`, ip[1].token, {});
    await call('POST', `/api/rooms/${iRoom.data.code}/join`, ip[2].token, {});
    let iView = (await call('POST', `/api/rooms/${iRoom.data.code}/start`, ip[0].token, {})).data;
    check('dominó individual 3 jogadores: começou sem dupla, monte com 7',
      iView.status === 'playing' && iView.playerCount === 3 && !iView.state.teamMode
      && iView.state.pileCount === 7 && iView.players.every((pl) => pl.tileCount === 7));
    let iSteps = 0;
    while (!iView.state.finished && iSteps++ < 400) {
      const seat = iView.state.turn;
      const mine = (await call('GET', `/api/rooms/${iRoom.data.code}`, ip[seat].token)).data;
      const moves = mine.state.legalMoves;
      if (!moves.length) break;
      const res = await call('POST', `/api/rooms/${iRoom.data.code}/move`, ip[seat].token, { move: moves[0] });
      if (res.status !== 200) { check('dominó individual: jogada legal aceita', false, res.data.error); break; }
      iView = res.data;
    }
    check('dominó individual 3 jogadores: rodada completa terminou com contagem',
      iView.state.finished && Array.isArray(iView.state.sums) && iView.state.sums.length === 3,
      `vencedor: ${iView.winnerName || 'empate'} em ${iSteps} jogadas`);

    await playGame('xadrez', host, guest, 120);

    // ---- Ludo clássico: até 4 jogadores, captura, turno extra, revanche ----
    // Motor: captura de vários adversários, casa segura, três 6 e centro exato.
    const ls = engine.createGame('ludo', 4);
    check('ludo motor: 4 jogadores, 4 peões cada, cores na ordem clássica',
      ls.pawns.length === 4 && ls.pawns.every((pawns) => pawns.length === 4)
      && JSON.stringify(engine.ludo.COLORS) === JSON.stringify(['vermelho', 'verde', 'amarelo', 'azul'])
      && JSON.stringify(engine.ludo.STARTS) === JSON.stringify([0, 13, 26, 39]));
    ls.pawns[0][0] = 0; ls.pawns[1][0] = 42; ls.pawns[2][0] = 29; // todos na casa absoluta 3
    ls.phase = 'move'; ls.dice = 3;
    engine.applyMove('ludo', ls, 0, { pawn: 0 });
    check('ludo motor: captura volta todos os adversários da casa e dá turno extra',
      ls.pawns[1][0] === -1 && ls.pawns[2][0] === -1 && ls.turn === 0 && ls.lastMove.captured === 2);
    ls.pawns[0][0] = 5; ls.pawns[1][0] = 47; // casa absoluta 8 = segura (★)
    ls.phase = 'move'; ls.dice = 3;
    engine.applyMove('ludo', ls, 0, { pawn: 0 });
    check('ludo motor: casa segura (★) não captura', ls.pawns[1][0] === 47 && ls.turn === 1);
    const ls6 = engine.createGame('ludo', 4);
    const realRandom = Math.random;
    Math.random = () => 0.99; // dado sempre 6
    engine.applyMove('ludo', ls6, 0, { action: 'roll' });
    engine.applyMove('ludo', ls6, 0, { pawn: 0 }); // sai da base, turno extra
    const afterSix = ls6.turn === 0 && ls6.pawns[0][0] === 0;
    engine.applyMove('ludo', ls6, 0, { action: 'roll' });
    engine.applyMove('ludo', ls6, 0, { pawn: 0 });
    engine.applyMove('ludo', ls6, 0, { action: 'roll' }); // terceiro 6 seguido
    Math.random = realRandom;
    check('ludo motor: 6 sai da base com turno extra; três 6 seguidos perde a vez',
      afterSix && ls6.turn === 1 && ls6.dice === null);
    const ls1 = engine.createGame('ludo', 4);
    ls1.phase = 'move'; ls1.dice = 1;
    const exitWithOne = engine.legalMoves('ludo', ls1, 0).length === 4;
    engine.applyMove('ludo', ls1, 0, { pawn: 0 });
    check('ludo motor: 1 sai da base, mas NÃO dá turno extra',
      exitWithOne && ls1.pawns[0][0] === 0 && ls1.turn === 1 && ls1.phase === 'roll');
    const blockedExit = [2, 3, 4, 5].every((dice) => {
      const st = engine.createGame('ludo', 4);
      st.phase = 'move'; st.dice = dice;
      return engine.legalMoves('ludo', st, 0).length === 0;
    });
    check('ludo motor: 2, 3, 4 e 5 não saem da base', blockedExit);
    const lsBot1 = engine.createGame('ludo', 4);
    lsBot1.pawns[0] = [-1, 10, 56, 56];
    lsBot1.phase = 'move'; lsBot1.dice = 1;
    const botExit = engine.botMove('ludo', lsBot1, 0);
    engine.applyMove('ludo', lsBot1, 0, botExit);
    check('ludo motor: computador também sai da base com 1',
      botExit.pawn === 0 && lsBot1.pawns[0][0] === 0 && lsBot1.turn === 1);
    // Partida completa só com computadores (semente fixa p/ teste estável).
    let ludoSeed = 12345;
    Math.random = () => {
      ludoSeed = (ludoSeed * 1103515245 + 12345) % 2147483648;
      return ludoSeed / 2147483648;
    };
    const lsFull = engine.createGame('ludo', 4);
    let ludoSteps = 0, ludoErr = null, exitsWithOne = 0;
    while (!lsFull.finished && ludoSteps < 20000) {
      const p = lsFull.turn;
      const move = engine.botMove('ludo', lsFull, p);
      if (!move) { ludoErr = 'sem movimento'; break; }
      const before = move.pawn !== undefined ? lsFull.pawns[p][move.pawn] : null;
      ludoErr = engine.applyMove('ludo', lsFull, p, move);
      ludoSteps++;
      if (ludoErr) break;
      if (before === -1 && lsFull.lastMove?.dice === 1) exitsWithOne++;
    }
    Math.random = realRandom;
    check('ludo motor: partida completa simulada termina com vencedor',
      lsFull.finished && lsFull.winner !== null && lsFull.finishOrder.length === 4 && !ludoErr,
      `${ludoSteps} passos, ${exitsWithOne} saídas da base com 1`);
    check('ludo motor: histórico guarda quem rolou, quanto e quando (últimas rolagens)',
      lsFull.rollHistory.length >= 5 && lsFull.rollHistory.length <= 12
      && lsFull.lastRollInfo.seq === lsFull.rollSeq
      && lsFull.rollHistory[lsFull.rollHistory.length - 1].seq === lsFull.rollSeq
      && lsFull.rollHistory.every((r, i, arr) => r.value >= 1 && r.value <= 6
        && r.player >= 0 && r.player < 4 && typeof r.at === 'number'
        && (i === 0 || r.seq > arr[i - 1].seq)),
      `${lsFull.rollSeq} rolagens, histórico com ${lsFull.rollHistory.length}`);
    const lsWin = engine.createGame('ludo', 4);
    lsWin.pawns[2] = [56, 56, 56, 55]; lsWin.turn = 2; lsWin.phase = 'move'; lsWin.dice = 2;
    const exactBlocked = engine.legalMoves('ludo', lsWin, 2).length === 0;
    lsWin.dice = 1;
    engine.applyMove('ludo', lsWin, 2, { pawn: 3 });
    check('ludo motor: centro só com número exato e vitória com ordem de chegada',
      exactBlocked && lsWin.finished && lsWin.winner === 2 && lsWin.finishOrder.length === 4
      && lsWin.finishOrder[0] === 2);

    // Dado visível para todos: um rola, o outro enxerga quem tirou quanto.
    const diceA = (await call('POST', '/api/players', null, { name: 'DadoAna' })).data;
    const diceB = (await call('POST', '/api/players', null, { name: 'DadoBia' })).data;
    const diceRoom = await call('POST', '/api/rooms', diceA.token, { game: 'ludo', league: 'Bronze', mode: 'online' });
    await call('POST', `/api/rooms/${diceRoom.data.code}/join`, diceB.token, {});
    await call('POST', `/api/rooms/${diceRoom.data.code}/start`, diceA.token, {});
    const diceRoll = await call('POST', `/api/rooms/${diceRoom.data.code}/move`, diceA.token, { move: { action: 'roll' } });
    const diceSeenByB = (await call('GET', `/api/rooms/${diceRoom.data.code}`, diceB.token)).data;
    check('ludo dado visível: outro jogador vê quem rolou e o número que saiu',
      diceRoll.status === 200
      && diceSeenByB.state.lastRollInfo?.player === 0
      && diceSeenByB.state.lastRollInfo?.value === diceRoll.data.state.lastRoll
      && diceSeenByB.state.lastRollInfo?.value >= 1 && diceSeenByB.state.lastRollInfo?.value <= 6
      && typeof diceSeenByB.state.lastRollInfo?.at === 'number'
      && diceSeenByB.state.rollHistory?.length === 1
      && diceSeenByB.players[0].name === 'DadoAna',
      `DadoAna tirou ${diceSeenByB.state.lastRollInfo?.value}`);

    // Sala online com 4 jogadores entrando por código.
    const lp = [];
    for (const name of ['LudoAna', 'LudoBia', 'LudoCaio', 'LudoDuda'])
      lp.push((await call('POST', '/api/players', null, { name })).data);
    const lRoom = await call('POST', '/api/rooms', lp[0].token, { game: 'ludo', league: 'Bronze', mode: 'online' });
    const lCode = lRoom.data.code;
    check('ludo 4 jogadores: sala criada aguardando, 1/4, anfitrião vermelho',
      lRoom.data.status === 'waiting' && lRoom.data.playerCount === 1 && lRoom.data.maxPlayers === 4
      && lRoom.data.players[0].color === 'vermelho');
    for (let i = 1; i < 4; i++)
      await call('POST', `/api/rooms/${lCode}/join`, lp[i].token, {});
    const lWait = await call('GET', `/api/rooms/${lCode}`, lp[0].token);
    check('ludo 4 jogadores: sala de espera cheia com as 4 cores',
      lWait.data.status === 'waiting' && lWait.data.playerCount === 4
      && JSON.stringify(lWait.data.players.map((pl) => pl.color))
        === JSON.stringify(['vermelho', 'verde', 'amarelo', 'azul']));
    const lFifth = (await call('POST', '/api/players', null, { name: 'LudoQuinto' })).data;
    const lFull = await call('POST', `/api/rooms/${lCode}/join`, lFifth.token, {});
    check('ludo 4 jogadores: quinto jogador é recusado (sala cheia)', lFull.status === 409);
    const lOpen = await call('GET', '/api/rooms', lp[0].token);
    const lOpenRoom = lOpen.data.rooms.find((r) => r.code === lCode);
    check('ludo 4 jogadores: salas abertas mostram 4/4', !!lOpenRoom
      && lOpenRoom.playerCount === 4 && lOpenRoom.maxPlayers === 4);
    const lStartGuest = await call('POST', `/api/rooms/${lCode}/start`, lp[1].token, {});
    check('ludo 4 jogadores: só o anfitrião começa', lStartGuest.status === 403);
    const lStart = await call('POST', `/api/rooms/${lCode}/start`, lp[0].token, {});
    check('ludo 4 jogadores: anfitrião começou, vermelho rola primeiro',
      lStart.data.status === 'playing' && lStart.data.playerCount === 4
      && lStart.data.state.turn === 0 && lStart.data.state.pawns.length === 4);
    const lLate = await call('POST', `/api/rooms/${lCode}/join`, lFifth.token, {});
    check('ludo 4 jogadores: entrar depois que começou é recusado', lLate.status === 409);

    // Partida completa entre os 4 (estratégia: capturar > sair > avançar).
    const lStarts = [0, 13, 26, 39], lSafe = [0, 8, 13, 21, 26, 34, 39, 47];
    let lView = lStart.data, lSteps = 0, sawCapture = false, sawExtra = false;
    while (!lView.state.finished && lSteps++ < 6000) {
      const seat = lView.state.turn;
      const mine = (await call('GET', `/api/rooms/${lCode}`, lp[seat].token)).data;
      const moves = mine.state.legalMoves;
      if (!moves.length) break;
      let move = moves[0];
      if (moves[0].pawn !== undefined) {
        let best = -Infinity;
        for (const m of moves) {
          const prog = mine.state.pawns[seat][m.pawn];
          const dest = prog === -1 ? 0 : prog + mine.state.dice;
          let score = dest;
          if (prog === -1) score += 20;
          if (dest <= 50) {
            const abs = (lStarts[seat] + dest) % 52;
            if (!lSafe.includes(abs))
              mine.state.pawns.forEach((pawns, q) => {
                if (q !== seat) score += pawns.filter((x) => x >= 0 && x <= 50
                  && (lStarts[q] + x) % 52 === abs).length * 40;
              });
          }
          if (score > best) { best = score; move = m; }
        }
      }
      const res = await call('POST', `/api/rooms/${lCode}/move`, lp[seat].token, { move });
      if (res.status !== 200) { check('ludo 4 jogadores: jogada legal aceita', false, res.data.error); break; }
      lView = res.data;
      if (lView.state.lastMove?.captured) sawCapture = true;
      if (move.pawn !== undefined && !lView.state.finished && lView.state.turn === seat) sawExtra = true;
    }
    check('ludo 4 jogadores: partida completa terminou com vencedor e ordem de chegada',
      lView.state.finished && lView.state.winner !== null && lView.state.finishOrder?.length === 4,
      `vencedor: ${lView.winnerName} em ${lSteps} passos`);
    check('ludo 4 jogadores: houve turno extra na partida (captura conferida no motor)', sawExtra, `capturas na partida: ${sawCapture}`);
    const lPoints = [];
    for (const pl of lp) lPoints.push((await call('GET', '/api/me', pl.token)).data.points);
    const lExpected = lp.map((_, seat) => seat === lView.state.winner ? 130 : 105);
    check('ludo 4 jogadores: pontos uma única vez (vitória 30, participação 5)',
      JSON.stringify(lPoints) === JSON.stringify(lExpected), lPoints.join('/'));
    const lHist = await call('GET', '/api/history', lp[lView.state.winner].token);
    check('ludo 4 jogadores: histórico do vencedor registra a partida',
      lHist.data.history.length === 1 && lHist.data.history[0].result === 'vitória'
      && lHist.data.history[0].opponent === '3 jogadores');
    // Revanche: convidado pede, anfitrião decide, rodada 2 na mesma sala.
    const lWant = await call('POST', `/api/rooms/${lCode}/rematch`, lp[1].token, {});
    check('ludo revanche: convidado pede e aguarda o anfitrião',
      lWant.data.state.round === 1 && lWant.data.state.finished);
    const lAgain = await call('POST', `/api/rooms/${lCode}/rematch`, lp[0].token, {});
    check('ludo revanche: anfitrião joga novamente, rodada 2 na mesma sala c/ 4 jogadores',
      lAgain.data.code === lCode && lAgain.data.status === 'playing' && lAgain.data.state.round === 2
      && lAgain.data.playerCount === 4 && !lAgain.data.state.finished
      && lAgain.data.state.pawns.every((pawns) => pawns.every((x) => x === -1)));
    const lPoints2 = [];
    for (const pl of lp) lPoints2.push((await call('GET', '/api/me', pl.token)).data.points);
    check('ludo revanche: não duplica pontos', JSON.stringify(lPoints2) === JSON.stringify(lPoints));
    // Sair no meio: jogo continua; anfitrião sai, próximo assume.
    const lLeave = await call('POST', `/api/rooms/${lCode}/resign`, lp[3].token, {});
    check('ludo: um sai e o jogo continua com 3', lLeave.data.status === 'playing' && lLeave.data.playerCount === 3);
    await call('POST', `/api/rooms/${lCode}/resign`, lp[0].token, {});
    const lNewHost = (await call('GET', `/api/rooms/${lCode}`, lp[1].token)).data;
    check('ludo: anfitrião saiu, próximo jogador assume', lNewHost.isHost === true
      && lNewHost.status === 'playing' && lNewHost.playerCount === 2);

    // Completar a mesa até 4 com o computador (opção do anfitrião).
    const fHost = (await call('POST', '/api/players', null, { name: 'LudoFillA' })).data;
    const fGuest = (await call('POST', '/api/players', null, { name: 'LudoFillB' })).data;
    const fRoom = await call('POST', '/api/rooms', fHost.token, { game: 'ludo', league: 'Bronze', mode: 'online' });
    await call('POST', `/api/rooms/${fRoom.data.code}/join`, fGuest.token, {});
    const fStart = await call('POST', `/api/rooms/${fRoom.data.code}/start`, fHost.token, { fillBots: true });
    check('ludo completar com computador: 2 humanos + 2 computadores = 4',
      fStart.data.status === 'playing' && fStart.data.playerCount === 4
      && fStart.data.players.filter((pl) => pl.isBot).length === 2);
    const fPlayers = [fHost, fGuest];
    let fView = fStart.data, fBotPlayed = false, fBotRollSeen = false;
    for (let i = 0; i < 300 && !fView.state.finished; i++) {
      if (fView.state.lastRollInfo?.player > 1) fBotRollSeen = true;
      const seat = fView.state.turn;
      if (seat > 1) { // computador joga uma ação por vez: espera e consulta
        await new Promise((r) => setTimeout(r, 120));
        fView = (await call('GET', `/api/rooms/${fRoom.data.code}`, fHost.token)).data;
        if (fView.state.lastMove?.player > 1) fBotPlayed = true;
        continue;
      }
      const mine = (await call('GET', `/api/rooms/${fRoom.data.code}`, fPlayers[seat].token)).data;
      const moves = mine.state.legalMoves;
      if (!moves.length) break;
      fView = (await call('POST', `/api/rooms/${fRoom.data.code}/move`, fPlayers[seat].token, { move: moves[0] })).data;
      if (fView.state.lastMove?.player > 1) fBotPlayed = true;
      if (fBotPlayed && fBotRollSeen && fView.state.turn <= 1) break;
    }
    check('ludo completar com computador: computadores jogam sozinhos na vez deles',
      fBotPlayed && fView.state.turn <= 1);
    check('ludo dado visível: rolagem do computador aparece p/ os humanos',
      fBotRollSeen && fView.state.rollHistory.some((r) => r.player > 1));

    // Jogo rápido de ludo: entra na sala aberta em vez de criar outra.
    const lq1 = (await call('POST', '/api/players', null, { name: 'LudoRapido1' })).data;
    const lq2 = (await call('POST', '/api/players', null, { name: 'LudoRapido2' })).data;
    const lqr1 = await call('POST', '/api/rooms', lq1.token, { game: 'ludo', league: 'Prata', mode: 'quick' });
    const lqr2 = await call('POST', '/api/rooms', lq2.token, { game: 'ludo', league: 'Prata', mode: 'quick' });
    check('ludo rápido: os dois caem na mesma sala aberta (2/4)',
      lqr1.data.code === lqr2.data.code && lqr2.data.status === 'waiting' && lqr2.data.playerCount === 2);

    // Sozinho contra o computador: você + 3 computadores, revanche na sala.
    const solo = (await call('POST', '/api/players', null, { name: 'LudoSolo' })).data;
    const soloRoom = await call('POST', '/api/rooms', solo.token, { game: 'ludo', league: 'Bronze', mode: 'bot' });
    check('ludo sozinho: mesa com você + 3 computadores',
      soloRoom.data.status === 'playing' && soloRoom.data.playerCount === 4
      && soloRoom.data.players.filter((pl) => pl.isBot).length === 3
      && soloRoom.data.players[0].color === 'vermelho');
    let soloView = soloRoom.data, soloBotPlayed = false, soloBotRollBeforeMove = false;
    for (let i = 0; i < 400 && !soloView.state.finished; i++) {
      // Dado do computador visível ANTES de ele mover: fase 'move', vez dele.
      if (soloView.state.turn > 0 && soloView.state.phase === 'move'
        && soloView.state.lastRollInfo?.player === soloView.state.turn
        && soloView.state.lastRollInfo?.value === soloView.state.dice)
        soloBotRollBeforeMove = true;
      if (soloView.state.turn !== 0) {
        await new Promise((r) => setTimeout(r, 90));
        soloView = (await call('GET', `/api/rooms/${soloRoom.data.code}`, solo.token)).data;
        if (soloView.state.lastMove?.player > 0) soloBotPlayed = true;
        continue;
      }
      const moves = soloView.state.legalMoves;
      if (!moves.length) break;
      soloView = (await call('POST', `/api/rooms/${soloRoom.data.code}/move`, solo.token, { move: moves[0] })).data;
      if (soloView.state.lastMove?.player > 0) soloBotPlayed = true;
      if (soloBotPlayed && soloBotRollBeforeMove && i > 6) break;
    }
    check('ludo sozinho: computadores jogam e a vez volta para você',
      soloBotPlayed && (soloView.state.turn === 0 || soloView.state.finished));
    check('ludo dado visível: número do computador aparece antes de ele mover',
      soloBotRollBeforeMove);
    if (!soloView.state.finished)
      soloView = (await call('POST', `/api/rooms/${soloRoom.data.code}/resign`, solo.token, {})).data;
    check('ludo sozinho: desistir encerra a rodada oferecendo revanche',
      soloView.state.finished && !!soloView.state.rematch);
    const soloAgain = await call('POST', `/api/rooms/${soloRoom.data.code}/rematch`, solo.token, {});
    check('ludo sozinho: jogar novamente abre rodada 2 na mesma sala',
      soloAgain.data.code === soloRoom.data.code && soloAgain.data.state.round === 2
      && !soloAgain.data.state.finished && soloAgain.data.playerCount === 4);


    // ---- Bingo com vários jogadores: sala p/ até 10, bolinha sozinha ----
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const bp = [];
    for (const name of ['BingoAna', 'BingoBia', 'BingoCaio', 'BingoDuda'])
      bp.push((await call('POST', '/api/players', null, { name })).data);
    const bRoom2 = await call('POST', '/api/rooms', bp[0].token, { game: 'bingo', league: 'Bronze', mode: 'online' });
    const bCode = bRoom2.data.code;
    check('bingo multi: sala criada aguardando, 1/10', bRoom2.data.status === 'waiting'
      && bRoom2.data.playerCount === 1 && bRoom2.data.maxPlayers === 10);
    for (let i = 1; i < 4; i++)
      await call('POST', `/api/rooms/${bCode}/join`, bp[i].token, {});
    const bWait = await call('GET', `/api/rooms/${bCode}`, bp[0].token);
    check('bingo multi: 4 jogadores na sala de espera', bWait.data.status === 'waiting'
      && bWait.data.playerCount === 4 && bWait.data.players.length === 4);
    const bOpen = await call('GET', '/api/rooms', bp[0].token);
    const bOpenRoom = bOpen.data.rooms.find((r) => r.code === bCode);
    check('bingo multi: salas abertas mostram 4/10', !!bOpenRoom
      && bOpenRoom.playerCount === 4 && bOpenRoom.maxPlayers === 10);
    const bStartGuest = await call('POST', `/api/rooms/${bCode}/start`, bp[1].token, {});
    check('bingo multi: só o anfitrião começa', bStartGuest.status === 403);
    const bStart = await call('POST', `/api/rooms/${bCode}/start`, bp[0].token, {});
    check('bingo multi: anfitrião começou com 4 jogadores', bStart.data.status === 'playing'
      && bStart.data.playerCount === 4);
    check('bingo: ritmo padrão novo é 2s por bola (um pouco mais rápido)',
      engine.createGame('bingo', 2).drawIntervalMs === 2000);
    const bLatePlayer = (await call('POST', '/api/players', null, { name: 'BingoTarde' })).data;
    const bLateJoin = await call('POST', `/api/rooms/${bCode}/join`, bLatePlayer.token, {});
    check('bingo multi: entrar depois que começou é recusado', bLateJoin.status === 409);
    const bCards = [];
    for (const pl of bp) bCards.push((await call('GET', `/api/rooms/${bCode}`, pl.token)).data.state.myCard.join(','));
    check('bingo multi: cartelas distintas p/ cada jogador', new Set(bCards).size === 4);
    const bFalse = await call('POST', `/api/rooms/${bCode}/move`, bp[1].token, { move: { action: 'claim', kind: 'line' } });
    check('bingo multi: bingo falso recusado pelo servidor', bFalse.status === 400, bFalse.data.error);
    const bDrawManual = await call('POST', `/api/rooms/${bCode}/move`, bp[0].token, { move: { action: 'draw' } });
    check('bingo multi: sorteio manual recusado (bolinha sorteia sozinha)', bDrawManual.status === 400);
    // Pausar pelo anfitrião congela o sorteio; convidado não pausa.
    await call('POST', `/api/rooms/${bCode}/move`, bp[0].token, { move: { action: 'pause' } });
    const bPaused1 = (await call('GET', `/api/rooms/${bCode}`, bp[0].token)).data.state.drawn.length;
    const bPauseGuest = await call('POST', `/api/rooms/${bCode}/move`, bp[2].token, { move: { action: 'resume' } });
    await sleep(1000);
    const bPaused2 = (await call('GET', `/api/rooms/${bCode}`, bp[0].token)).data.state.drawn.length;
    check('bingo multi: pausa do anfitrião congela as bolas', bPaused1 === bPaused2 && bPauseGuest.status === 403,
      `${bPaused1} -> ${bPaused2} bolas`);
    const bSpeedSlow = await call('POST', `/api/rooms/${bCode}/move`, bp[0].token, { move: { action: 'speed', speed: 'devagar' } });
    const bSpeedFast = await call('POST', `/api/rooms/${bCode}/move`, bp[0].token, { move: { action: 'speed', speed: 'rapido' } });
    const bSpeedNormal = await call('POST', `/api/rooms/${bCode}/move`, bp[0].token, { move: { action: 'speed', speed: 'normal' } });
    check('bingo: velocidades do anfitrião coerentes (devagar 3s, rápido 1,2s, normal volta ao padrão do servidor)',
      bSpeedSlow.data.state.drawIntervalMs === 3000
      && bSpeedFast.data.state.drawIntervalMs === 1200
      && bSpeedNormal.data.state.drawIntervalMs === 300); // 300 = BINGO_DRAW_MS do teste; produção: 2000
    await call('POST', `/api/rooms/${bCode}/move`, bp[0].token, { move: { action: 'resume' } });
    // Sorteio automático: sem ninguém apertar nada, as bolas avançam.
    const bBefore = (await call('GET', `/api/rooms/${bCode}`, bp[0].token)).data.state.drawn.length;
    await sleep(1600);
    const bAfter = (await call('GET', `/api/rooms/${bCode}`, bp[0].token)).data.state.drawn.length;
    check('bingo multi: bolinha sorteia sozinha', bAfter > bBefore, `${bBefore} -> ${bAfter} bolas`);
    // Joga até alguém fechar linha e gritar (ou empate na mesma bola).
    const hasLine = (view) => {
      const drawn = new Set(view.state.drawn);
      const m = view.state.myCard.map((n) => n === 0 || drawn.has(n));
      const lines = [];
      for (let r = 0; r < 5; r++) lines.push([0,1,2,3,4].map((c) => r * 5 + c));
      for (let c = 0; c < 5; c++) lines.push([0,1,2,3,4].map((r) => r * 5 + c));
      lines.push([0,6,12,18,24], [4,8,12,16,20]);
      return lines.some((l) => l.every((i) => m[i]));
    };
    let bView = (await call('GET', `/api/rooms/${bCode}`, bp[0].token)).data;
    for (let i = 0; i < 160 && !bView.state.finished; i++) {
      for (const pl of bp) {
        const mine = (await call('GET', `/api/rooms/${bCode}`, pl.token)).data;
        if (mine.state.finished) { bView = mine; break; }
        if (hasLine(mine)) {
          const claim = await call('POST', `/api/rooms/${bCode}/move`, pl.token, { move: { action: 'claim', kind: 'line' } });
          if (claim.status === 200) { bView = claim.data; break; }
        }
      }
      if (!bView.state.finished) { await sleep(350); bView = (await call('GET', `/api/rooms/${bCode}`, bp[0].token)).data; }
    }
    check('bingo multi: rodada terminou com vencedor ou empate na mesma bola',
      bView.state.finished && (bView.state.winner !== null || bView.state.draw),
      bView.state.draw ? 'empate' : `vencedor: ${bView.winnerName}`);
    check('bingo multi: cartela vencedora é revelada', bView.state.draw
      ? (bView.state.winnerCards?.length >= 2 || bView.state.drawn.length >= 75)
      : !!bView.state.winnerCard);
    const bPoints = [];
    for (const pl of bp) bPoints.push((await call('GET', '/api/me', pl.token)).data.points);
    const bExpected = bp.map((_, seat) => bView.state.draw ? 110 : seat === bView.state.winner ? 130 : 105);
    check('bingo multi: pontos uma única vez (vitória 30, participação 5, empate 10)',
      JSON.stringify(bPoints) === JSON.stringify(bExpected), bPoints.join('/'));
    // Revanche: convidado pede, mas quem começa é o anfitrião, na mesma sala.
    const bWant = await call('POST', `/api/rooms/${bCode}/rematch`, bp[1].token, {});
    check('bingo multi: convidado pede revanche e aguarda o anfitrião',
      bWant.data.state.round === 1 && bWant.data.state.finished);
    const bingoAgain = await call('POST', `/api/rooms/${bCode}/rematch`, bp[0].token, {});
    check('bingo multi: anfitrião joga novamente, rodada 2 na mesma sala c/ 4 jogadores',
      bingoAgain.data.code === bCode && bingoAgain.data.status === 'playing' && bingoAgain.data.state.round === 2
      && bingoAgain.data.playerCount === 4 && !bingoAgain.data.state.finished);
    const bPoints2 = [];
    for (const pl of bp) bPoints2.push((await call('GET', '/api/me', pl.token)).data.points);
    check('bingo multi: revanche não duplica pontos', JSON.stringify(bPoints2) === JSON.stringify(bPoints));
    // Sair no meio: jogo continua p/ os demais; anfitrião sai, outro assume.
    const bLeave = await call('POST', `/api/rooms/${bCode}/resign`, bp[3].token, {});
    check('bingo multi: um sai e o jogo continua', bLeave.data.status === 'playing' && bLeave.data.playerCount === 3);
    await call('POST', `/api/rooms/${bCode}/resign`, bp[0].token, {});
    const bNewHost = (await call('GET', `/api/rooms/${bCode}`, bp[1].token)).data;
    check('bingo multi: anfitrião saiu, próximo jogador assume', bNewHost.isHost === true
      && bNewHost.status === 'playing' && bNewHost.playerCount === 2);

    // Jogo rápido de bingo: entra na sala aberta em vez de criar outra.
    const q1 = (await call('POST', '/api/players', null, { name: 'BingoRapido1' })).data;
    const q2 = (await call('POST', '/api/players', null, { name: 'BingoRapido2' })).data;
    const q3 = (await call('POST', '/api/players', null, { name: 'BingoRapido3' })).data;
    const qr1 = await call('POST', '/api/rooms', q1.token, { game: 'bingo', league: 'Prata', mode: 'quick' });
    const qr2 = await call('POST', '/api/rooms', q2.token, { game: 'bingo', league: 'Prata', mode: 'quick' });
    const qr3 = await call('POST', '/api/rooms', q3.token, { game: 'bingo', league: 'Prata', mode: 'quick' });
    check('bingo rápido: todos caem na mesma sala aberta (3/10)',
      qr1.data.code === qr2.data.code && qr2.data.code === qr3.data.code
      && qr3.data.status === 'waiting' && qr3.data.playerCount === 3);

    // Bingo contra o computador: bolinha sozinha e revanche na mesma sala.
    const botBingo = (await call('POST', '/api/players', null, { name: 'BingoBot' })).data;
    const bbRoom = await call('POST', '/api/rooms', botBingo.token, { game: 'bingo', league: 'Bronze', mode: 'bot' });
    await sleep(1300);
    const bbView = (await call('GET', `/api/rooms/${bbRoom.data.code}`, botBingo.token)).data;
    check('bingo bot: bolinha sorteia sozinha contra o computador',
      bbView.status === 'playing' && (bbView.state.drawn.length >= 2 || bbView.state.finished),
      `${bbView.state.drawn.length} bolas`);
    if (!bbView.state.finished)
      await call('POST', `/api/rooms/${bbRoom.data.code}/resign`, botBingo.token, {});
    const bbingoAgain = await call('POST', `/api/rooms/${bbRoom.data.code}/rematch`, botBingo.token, {});
    check('bingo bot: jogar novamente abre rodada 2 na mesma sala',
      bbingoAgain.data.code === bbRoom.data.code && bbingoAgain.data.state.round === 2 && !bbingoAgain.data.state.finished);

    // Jogo rápido (pareamento)
    const quick1 = await call('POST', '/api/rooms', host.token, { game: 'velha', league: 'Prata', mode: 'quick' });
    const quick2 = await call('POST', '/api/rooms', guest.token, { game: 'velha', league: 'Prata', mode: 'quick' });
    check('pareamento rápido juntou os dois na mesma sala', quick1.data.code === quick2.data.code && quick2.data.status === 'playing');

    // Contra o computador
    const botRoom = await call('POST', '/api/rooms', host.token, { game: 'velha', league: 'Bronze', mode: 'bot' });
    let bv = botRoom.data, guard = 0;
    while (bv.status === 'playing' && guard++ < 40) {
      if (bv.state?.finished && bv.state.draw) {
        bv = (await call('POST', `/api/rooms/${bv.code}/rematch`, host.token, {})).data;
        continue;
      }
      if (!bv.state.legalMoves.length) break;
      const res = await call('POST', `/api/rooms/${bv.code}/move`, host.token, { move: pick(bv.state.legalMoves) });
      bv = res.data;
    }
    check('contra o computador: rodada terminou aguardando revanche',
      bv.status === 'playing' && bv.state.finished && !!bv.state.rematch);

    const me = await call('GET', '/api/me', host.token);
    check('pontos atualizados após partidas', me.data.points !== 100, `${me.data.points} pts, ${me.data.wins}V/${me.data.draws}E/${me.data.losses}D`);
    const ranking = await call('GET', '/api/ranking', host.token);
    check('ranking lista jogadores', ranking.data.ranking.length >= 2);
    const history = await call('GET', '/api/history', host.token);
    check('histórico registra partidas', history.data.history.length >= 2);

    // Token inválido (ex.: banco resetado no plano gratuito): o servidor
    // sinaliza invalid_token e o cliente recria o perfil com o mesmo nome,
    // repetindo a ação de jogar sem travar em "crie seu perfil".
    const stale = await call('POST', '/api/rooms', 'token-que-nao-existe-mais', { game: 'velha', league: 'Bronze', mode: 'bot' });
    check('token inválido sinaliza invalid_token', stale.status === 401 && stale.data.code === 'invalid_token');
    const recovered = await call('POST', '/api/players', null, { name: 'Raphael' });
    const retry = await call('POST', '/api/rooms', recovered.data.token, { game: 'velha', league: 'Bronze', mode: 'bot' });
    check('perfil recuperado com o mesmo nome volta a jogar', retry.status === 201 && retry.data.status === 'playing');

    const expired = await call('POST', '/api/rooms/ZZZZZZ/join', guest.token, {});
    check('código inexistente mostra erro claro', expired.status === 404);
  } finally {
    server.kill();
    try { fs.unlinkSync(dbFile); } catch {}
  }
  console.log(failures ? `\n${failures} falha(s).` : '\nTodos os testes passaram. 🎉');
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
