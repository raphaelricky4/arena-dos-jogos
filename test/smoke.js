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

async function playGame(game, host, guest, maxSteps) {
  const created = await call('POST', '/api/rooms', host.token, { game, league: 'Bronze', mode: 'online' });
  const code = created.data.code;
  check(`${game}: sala criada com código`, !!code, code);

  const page = await fetch(`${BASE}/sala/${code}`);
  check(`${game}: link de convite /sala/${code} abre o app`, page.status === 200 && (await page.text()).includes('Arena dos Jogos'));

  const joined = await call('POST', `/api/rooms/${code}/join`, guest.token, {});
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
      if (steps >= 12) break; // não espera a cartela fechar no teste
      continue;
    }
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
    env: { ...process.env, PORT: String(PORT), DB_PATH: dbFile },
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
    check('rodada 2: vitória encerra a sessão com placar atualizado',
      dView.status === 'finished' && dView.state.session.wins[1] === 1 && dView.state.session.draws === 1);
    const dMe3 = await call('GET', '/api/me', dHost.token);
    const dMe4 = await call('GET', '/api/me', dGuest.token);
    check('rodada 2: pontos sem duplicar o empate', dMe3.data.points === 115 && dMe4.data.points === 140,
      `${dMe3.data.points}/${dMe4.data.points} pts`);
    const dHist2 = await call('GET', '/api/history', dHost.token);
    check('histórico: empate e rodada 2 registrados', dHist2.data.history.length === 2
      && dHist2.data.history.some((h) => h.result === 'empate')
      && dHist2.data.history.some((h) => h.result === 'derrota' && h.round === 2));

    const velha = await playGame('velha', host, guest, 20);
    check('velha: partida terminou', velha.view.status === 'finished');

    // Jogada fora da vez / ilegal é recusada
    const room2 = await call('POST', '/api/rooms', host.token, { game: 'xadrez', league: 'Ouro', mode: 'online' });
    await call('POST', `/api/rooms/${room2.data.code}/join`, guest.token, {});
    const illegal = await call('POST', `/api/rooms/${room2.data.code}/move`, host.token, { move: { from: 60, to: 36 } });
    check('xadrez: jogada ilegal recusada pelo servidor', illegal.status === 400, illegal.data.error);
    const wrongTurn = await call('POST', `/api/rooms/${room2.data.code}/move`, guest.token, { move: { from: 12, to: 28 } });
    check('xadrez: jogar fora da vez é recusado', wrongTurn.status === 400, wrongTurn.data.error);
    const resign = await call('POST', `/api/rooms/${room2.data.code}/resign`, guest.token, {});
    check('xadrez: desistência encerra e dá vitória ao outro', resign.data.status === 'finished' && resign.data.winnerName === 'Raphael');

    await playGame('damas', host, guest, 400);
    await playGame('domino', host, guest, 300);
    await playGame('xadrez', host, guest, 120);
    await playGame('ludo', host, guest, 1500);
    await playGame('bingo', host, guest, 12);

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
    check('contra o computador: partida terminou', bv.status === 'finished');

    const me = await call('GET', '/api/me', host.token);
    check('pontos atualizados após partidas', me.data.points !== 100, `${me.data.points} pts, ${me.data.wins}V/${me.data.draws}E/${me.data.losses}D`);
    const ranking = await call('GET', '/api/ranking', host.token);
    check('ranking lista jogadores', ranking.data.ranking.length >= 2);
    const history = await call('GET', '/api/history', host.token);
    check('histórico registra partidas', history.data.history.length >= 2);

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
