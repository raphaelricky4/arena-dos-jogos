// Arena dos Jogos — família "baixar jogos": buraco (aberto, fechado e STBL),
// canastra e cacheta. Motores validados no servidor, tudo gratuito valendo
// pontos da Arena. Sem dinheiro, carteira ou apostas.
//
// Contrato igual ao de lib/cards-pool.js (pife/truco): cada motor é
// { create(playerCount, options), legal(s,p), apply(s,p,m)->erro|null,
//   view(s,p), bot(s,p) }. Estado 100% JSON. A view esconde as mãos alheias
// (myHand + handCounts) e o monte/mortos só aparecem como contagem. O bot só
// usa a própria mão, os jogos baixados na mesa (públicos), contagens e — no
// lixo aberto — a carta do topo do lixo; nunca lê mãos escondidas, monte,
// mortos nem o conteúdo do lixo fechado.
//
// BURACO (aberto/fechado/STBL) e CANASTRA — regras e simplificações:
// - Dupla 2x2 (lugares 0+2 contra 1+3), 11 cartas para cada um, 2 baralhos
//   de 52 + 4 coringas (JK) = 108 cartas, 2 mortos de 11 (um por dupla) e o
//   resto é o monte. O lixo começa vazio.
// - Na vez: comprar 1 do monte ({action:'drawStock'}) OU pegar o lixo inteiro
//   ({action:'drawDiscard'}); depois pode baixar jogos na mesa da dupla
//   ({action:'meld', indexes:[...]}) e acrescentar cartas a jogos já baixados
//   ({action:'addToMeld', meldIndex, index}), quantas vezes quiser; descarta
//   1 carta ({action:'discard', index}) para passar a vez. Baixar/acrescentar
//   só depois de comprar e antes de descartar.
// - Jogos: sequência do mesmo naipe (mín. 3, Ás baixo A-2-3 ou alto Q-K-A,
//   sem virar K-A-2) e trinca do mesmo valor (mín. 3; naipes podem repetir,
//   pois são 2 baralhos). STBL = só sequências, sem trincas. Nesta versão a
//   canastra também aceita trincas (simplificação; sem 3 vermelhos etc.).
// - Curingas: o JK e qualquer 2 (o 2 do naipe da sequência, na posição
//   natural 2, conta como carta natural). Máximo de 1 curinga por jogo.
//   Trinca de 2 não vale (2 é curinga).
// - Canastra: jogo de 7+ cartas. Limpa (sem curinga) vale 200; suja (com
//   curinga) vale 100.
// - Pegar o morto: ao zerar a mão pela 1ª vez (baixando, acrescentando ou
//   descartando), o jogador pega o morto da dupla e continua; se zerou
//   descartando, a vez passa (simplificação: sem distinção direto/indireto).
// - Bater: zerar a mão de novo só é permitido se a dupla já tem canastra
//   (limpa ou suja); sem canastra, baixar/acrescentar deixando 0 ou 1 carta
//   e descartar a última carta são recusados. Bater encerra a mão.
// - Sem mínimo de pontos para baixar a 1ª vez (simplificação).
// - Pontuação da mão, por dupla: bônus das canastras + pontos das cartas
//   baixadas − pontos das cartas que sobraram nas mãos dos dois parceiros.
//   Valores: JK 20, Ás 15, K/Q/J/10/9/8 = 10, 2 = 10, 7/6/5/4/3 = 5.
//   (Sem bônus de bater nem multa de morto não pego: simplificação.)
// - Se o monte acabar quando um jogador for comprar dele, a mão encerra e
//   conta os pontos. Limite de segurança: 300 descartes por mão também
//   encerra a mão com contagem (evita lixo indo e voltando para sempre).
// - Partida até 1500 pontos da dupla (options.target muda). Entre mãos:
//   fase 'handEnd' e {action:'nextHand'}. Se as duas duplas passarem de
//   1500 empatadas, joga-se outra mão.
// - Aberto/STBL/canastra: lixo aberto — a view mostra a carta do topo.
//   Fechado: lixo fechado — a view mostra só a contagem do lixo (nem o topo,
//   nem a carta do último descarte); pega-se o lixo sem ver o conteúdo.
//
// CACHETA — regras e simplificações:
// - 2 a 6 jogadores, individual, 9 cartas cada. Baralho de 52 + 2 coringas
//   (JK); com 5–6 jogadores usam-se 2 baralhos (104 + 4 JK), porque um só
//   não basta para distribuir 9 para todos e ainda ter monte (documentado).
// - Vira-se uma carta: as cartas do valor seguinte são coringas (se vira 5,
//   todos os 6 são coringa; se vira K, os Ases são coringa), além dos JK.
//   Se virar um JK, troca-se a vira por outra carta do monte. A vira fica na
//   mesa e não entra no jogo. O coringa também pode valer como carta natural
//   do seu valor (ex.: 6 natural numa sequência 5-6-7 do mesmo naipe).
// - Na vez: comprar do monte ou pegar a carta do topo do descarte
//   ({action:'drawStock'|'drawDiscard'}) e descartar 1. Bate quem descartar
//   declarando ({action:'discard', index, declare:true}) e ficar com 9
//   cartas formando 3 jogos de 3 (trinca de naipes diferentes ou sequência
//   do mesmo naipe; máx. 1 coringa por jogo). Batida inválida é recusada e
//   nada muda. Sem declarar, não bate (mesmo com os 3 jogos prontos).
// - Mão única = partida (winner). Se o monte acabar, embaralha-se o descarte
//   (mantendo o topo); limite de segurança de 400 descartes encerra em empate.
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
const RANKS52 = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const rankNum = (r) => RANKS52.indexOf(r) + 1; // A=1 ... K=13
function deckWithJokers(jokers) {
  const d = [];
  for (const s of SUITS) for (const r of RANKS52) d.push({ r, s });
  for (let i = 0; i < jokers; i++) d.push({ r: 'JK', s: '★' });
  return d;
}

// ------------------------------------------------------------ jogos (melds)
// Valida um jogo de buraco/canastra. Devolve {type:'seq'|'set', clean, wilds}
// ou null. Curingas: JK e 2 (o 2 do naipe, na posição natural, é natural).
function seqFits(naturals, n) {
  if (!naturals.length) return false;
  if (!naturals.every((c) => c.s === naturals[0].s)) return false;
  if (new Set(naturals.map((c) => c.r)).size !== naturals.length) return false;
  const vals = naturals.map((c) => rankNum(c.r));
  const variants = [vals];
  if (vals.includes(1)) variants.push(vals.map((v) => (v === 1 ? 14 : v))); // Ás alto
  return variants.some((vs) => {
    const mn = Math.min(...vs), mx = Math.max(...vs);
    if (mx - mn + 1 > n) return false;
    // Existe janela de n posições dentro de [1,14] contendo todas as naturais?
    return Math.max(1, mx - n + 1) <= Math.min(mn, 14 - n + 1);
  });
}
function validateMeld(cards, allowSets = true) {
  if (!Array.isArray(cards) || cards.length < 3) return null;
  const jokers = cards.filter((c) => c.r === 'JK');
  const twos = cards.filter((c) => c.r === '2');
  const nat = cards.filter((c) => c.r !== 'JK' && c.r !== '2');
  const results = [];
  const seqTries = [{ naturals: nat, wilds: jokers.length + twos.length }];
  if (twos.length && nat.length && twos.some((c) => c.s === nat[0].s))
    seqTries.push({
      naturals: [...nat, twos.find((c) => c.s === nat[0].s)],
      wilds: jokers.length + twos.length - 1,
    });
  for (const t of seqTries)
    if (t.wilds <= 1 && seqFits(t.naturals, cards.length))
      results.push({ type: 'seq', clean: t.wilds === 0, wilds: t.wilds });
  if (allowSets && nat.length && nat.every((c) => c.r === nat[0].r)) {
    const wilds = jokers.length + twos.length;
    if (wilds <= 1) results.push({ type: 'set', clean: wilds === 0, wilds });
  }
  if (!results.length) return null;
  results.sort((a, b) => (b.clean - a.clean) || (a.type === 'seq' ? -1 : 1));
  return results[0];
}
function cardPoints(c) {
  if (c.r === 'JK') return 20;
  if (c.r === 'A') return 15;
  if (['K', 'Q', 'J', '10', '9', '8', '2'].includes(c.r)) return 10;
  return 5; // 7 6 5 4 3
}
function canastraBonus(cards, allowSets = true) {
  if (!cards || cards.length < 7) return 0;
  const v = validateMeld(cards, allowSets);
  return v && v.clean ? 200 : 100;
}
const isWild = (c) => c.r === 'JK' || c.r === '2';

// ------------------------------------------------- BURACO / CANASTRA (dupla)
const MELD_VARIANTS = {
  buracoAberto: { allowSets: true, openDiscard: true, label: 'Buraco aberto' },
  buracoFechado: { allowSets: true, openDiscard: false, label: 'Buraco fechado' },
  buracoSTBL: { allowSets: false, openDiscard: true, label: 'Buraco STBL (sem trinca)' },
  canastra: { allowSets: true, openDiscard: true, label: 'Canastra' },
};
function meldHelp(game) {
  const cfg = MELD_VARIANTS[game];
  return [
    `${cfg.label}: dupla 2x2 (0+2 contra 1+3), 11 cartas cada, 2 baralhos + 4 coringas, 2 mortos de 11.`,
    'Na vez: compre do monte ou pegue o lixo inteiro; baixe jogos na mesa da dupla, acrescente cartas aos jogos baixados e descarte 1 para passar.',
    cfg.allowSets
      ? 'Jogos: sequência do mesmo naipe (mín. 3) ou trinca do mesmo valor (mín. 3).'
      : 'STBL: só sequências do mesmo naipe (mín. 3), sem trincas.',
    'Curingas: JK e qualquer 2 (o 2 do naipe na posição natural conta como natural); máx. 1 curinga por jogo.',
    'Canastra (jogo de 7+): limpa sem curinga vale 200, suja com curinga vale 100.',
    'Zerou a mão a 1ª vez: pega o morto da dupla. Bater (zerar de novo) só com canastra feita.',
    'Pontos da mão: canastras + cartas baixadas − cartas nas mãos (JK 20, Ás 15, K–8 e 2 = 10, 7–3 = 5). Sem mínimo para baixar; sem bônus de bater nem multa de morto.',
    'Monte acabando encerra a mão com contagem. Partida até 1500 pontos da dupla.',
    cfg.openDiscard
      ? 'Lixo aberto: você vê a carta do topo do lixo.'
      : 'Lixo fechado: você pega o lixo sem ver o conteúdo (só a contagem aparece).',
  ].join(' ');
}
function meldDeal(s) {
  const deck = shuffle([...deckWithJokers(4), ...deck52Only()]);
  // 2 baralhos de 52 + 4 coringas = 108 (deckWithJokers já traz 52+4).
  s.hands = [0, 1, 2, 3].map(() => deck.splice(0, 11));
  s.mortos = [deck.splice(0, 11), deck.splice(0, 11)];
  s.stock = deck;
  s.discard = [];
  s.melds = [[], []];
  s.mortoTaken = [false, false];
  s.revealedHands = null;
  s.turnsInHand = 0;
  s.phase = 'draw';
  s.turn = (s.dealer + 1) % 4;
  s.message = `Mão ${s.handNumber}: compre do monte${s.openDiscard ? ' ou pegue o lixo' : ' ou pegue o lixo fechado'} e baixe seus jogos.`;
}
function deck52Only() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS52) d.push({ r, s });
  return d;
}
const teamOf = (p) => p % 2;
function teamHasCanastra(s, team) {
  return s.melds[team].some((m) => m.cards.length >= 7);
}
// Erro se a ação deixaria a mão em tamanho proibido (bater sem canastra).
// Baixar/acrescentar não pode deixar 0 ou 1 carta nessa situação (senão o
// descarte obrigatório zeraria a mão sem canastra e travaria o turno).
function meldZeroError(s, p, resultSize, isDiscard) {
  const team = teamOf(p);
  if (resultSize >= (isDiscard ? 1 : 2)) return null;
  if (!s.mortoTaken[team]) return null; // zerar pega o morto
  if (teamHasCanastra(s, team)) return null; // zerar bate
  return isDiscard
    ? 'Não pode bater sem canastra! Sua dupla precisa de um jogo de 7+ cartas antes de zerar a mão.'
    : 'Sem canastra e com o morto já pego, guarde pelo menos 2 cartas na mão (bater exige canastra).';
}
function meldHandScore(s, team) {
  let total = 0;
  for (const m of s.melds[team]) {
    total += canastraBonus(m.cards, s.allowSets);
    total += m.cards.reduce((a, c) => a + cardPoints(c), 0);
  }
  for (const seat of [team, team + 2])
    total -= s.hands[seat].reduce((a, c) => a + cardPoints(c), 0);
  return total;
}
function meldEndHand(s, reason) {
  const handScores = [meldHandScore(s, 0), meldHandScore(s, 1)];
  s.score = [s.score[0] + handScores[0], s.score[1] + handScores[1]];
  s.lastHand = {
    scores: handScores, total: s.score.slice(), reason,
    canastras: [0, 1].map((t) => s.melds[t]
      .filter((m) => m.cards.length >= 7)
      .map((m) => canastraBonus(m.cards, s.allowSets))),
  };
  s.revealedHands = clone(s.hands);
  const best = Math.max(s.score[0], s.score[1]);
  if (best >= s.target && s.score[0] !== s.score[1]) {
    const team = s.score[0] > s.score[1] ? 0 : 1;
    s.winningSeats = team === 0 ? [0, 2] : [1, 3];
    s.phase = 'finished';
    finish(s, s.winningSeats[0],
      `🏆 ${reason} A dupla ${team === 0 ? '0+2' : '1+3'} fez ${s.score[team]} pontos e venceu a partida! (${s.score[0]} × ${s.score[1]})`);
    return;
  }
  s.phase = 'handEnd';
  s.dealer = (s.dealer + 1) % 4;
  s.turn = (s.active || []).findIndex((a) => a !== false);
  if (s.turn < 0) s.turn = s.dealer;
  s.message = `${reason} Mão: ${handScores[0]} × ${handScores[1]}. Placar: ${s.score[0]} × ${s.score[1]} (meta ${s.target}). Toque em "Próxima mão".`;
}
// Chamado quando a mão do jogador zerou (baixando/acrescentando/descartando).
// Devolve 'morto' (pegou o morto e segue) ou 'bater' (mão encerrada).
function meldHandEmptied(s, p) {
  const team = teamOf(p);
  if (!s.mortoTaken[team]) {
    s.mortoTaken[team] = true;
    s.hands[p].push(...s.mortos[team]);
    s.mortos[team] = [];
    return 'morto';
  }
  meldEndHand(s, '🃏 BATEU! Mão zerada com canastra.');
  return 'bater';
}
function makeMeldEngine(game) {
  const cfg = MELD_VARIANTS[game];
  const engine = {
    create(playerCount, options = {}) {
      const s = {
        ...base(), game, allowSets: cfg.allowSets, openDiscard: cfg.openDiscard,
        help: meldHelp(game), score: [0, 0], target: options.target || 1500,
        dealer: (options.dealer || 0) % 4, handNumber: 1,
        active: [true, true, true, true], lastHand: null, winningSeats: null,
      };
      meldDeal(s);
      return s;
    },
    legal(s, p) {
      if (s.finished) return [];
      if (s.phase === 'handEnd') return [{ action: 'nextHand' }];
      if (s.turn !== p) return [];
      if (s.phase === 'draw') {
        const moves = [{ action: 'drawStock' }];
        if (s.discard.length) moves.push({ action: 'drawDiscard' });
        return moves;
      }
      const moves = [];
      s.hands[p].forEach((card, index) => {
        if (!meldZeroError(s, p, s.hands[p].length - 1, true))
          moves.push({ action: 'discard', index, card });
      });
      if (s.hands[p].length >= 3) moves.push({ action: 'meld' }); // indexes escolhidos na tela
      const team = teamOf(p);
      s.melds[team].forEach((meld, meldIndex) => {
        s.hands[p].forEach((card, index) => {
          if (validateMeld([...meld.cards, card], s.allowSets) &&
              !meldZeroError(s, p, s.hands[p].length - 1, false))
            moves.push({ action: 'addToMeld', meldIndex, index, card });
        });
      });
      return moves;
    },
    apply(s, p, m) {
      if (s.finished) return 'A partida acabou.';
      if (!m || typeof m.action !== 'string') return 'Jogada inválida.';
      if (s.phase === 'handEnd') {
        if (m.action !== 'nextHand') return 'A mão acabou. Puxe a próxima mão.';
        s.handNumber += 1;
        meldDeal(s);
        return null;
      }
      if (s.turn !== p) return 'Não é a sua vez.';
      const team = teamOf(p);
      if (s.phase === 'draw') {
        if (m.action === 'drawStock') {
          if (!s.stock.length) {
            s.moveCount += 1;
            meldEndHand(s, 'O monte acabou.');
            return null;
          }
          s.hands[p].push(s.stock.pop());
          s.lastMove = { seat: p, action: 'drawStock' };
        } else if (m.action === 'drawDiscard') {
          if (!s.discard.length) return 'O lixo está vazio.';
          const count = s.discard.length;
          s.hands[p].push(...s.discard);
          s.discard = [];
          s.lastMove = { seat: p, action: 'drawDiscard', count };
        } else return 'Primeiro compre: monte ou lixo inteiro.';
        s.phase = 'play';
        s.moveCount += 1;
        s.message = 'Baixe jogos se quiser e descarte uma carta.';
        return null;
      }
      // phase 'play': meld / addToMeld / discard
      if (m.action === 'meld') {
        const indexes = Array.isArray(m.indexes) ? m.indexes.map(Number) : [];
        if (indexes.length < 3 || new Set(indexes).size !== indexes.length ||
            indexes.some((i) => !Number.isInteger(i) || !s.hands[p][i]))
          return 'Escolha pelo menos 3 cartas da sua mão para baixar.';
        const cards = indexes.map((i) => s.hands[p][i]);
        if (!validateMeld(cards, s.allowSets))
          return s.allowSets
            ? 'Jogo inválido: sequência do mesmo naipe ou trinca do mesmo valor (mín. 3, máx. 1 curinga).'
            : 'Jogo inválido no STBL: só sequência do mesmo naipe (mín. 3, máx. 1 curinga), sem trinca.';
        const err = meldZeroError(s, p, s.hands[p].length - indexes.length, false);
        if (err) return err;
        s.hands[p] = s.hands[p].filter((_, i) => !indexes.includes(i));
        s.melds[team].push({ cards });
        s.lastMove = { seat: p, action: 'meld', cards: clone(cards) };
        s.moveCount += 1;
        if (!s.hands[p].length) {
          if (meldHandEmptied(s, p) === 'morto')
            s.message = 'Zerou a mão e pegou o morto! Continue baixando e descarte uma carta.';
          return null;
        }
        s.message = cards.length >= 7 ? 'Canastra baixada! Continue ou descarte.' : 'Jogo baixado. Continue ou descarte.';
        return null;
      }
      if (m.action === 'addToMeld') {
        const meldIndex = Number(m.meldIndex), index = Number(m.index);
        const meld = s.melds[team][meldIndex];
        if (!meld) return 'Jogo da mesa inválido.';
        if (!Number.isInteger(index) || !s.hands[p][index]) return 'Carta inválida.';
        const card = s.hands[p][index];
        if (!validateMeld([...meld.cards, card], s.allowSets))
          return 'Essa carta não encaixa nesse jogo.';
        const err = meldZeroError(s, p, s.hands[p].length - 1, false);
        if (err) return err;
        s.hands[p].splice(index, 1);
        meld.cards.push(card);
        s.lastMove = { seat: p, action: 'addToMeld', meldIndex, card };
        s.moveCount += 1;
        if (!s.hands[p].length) {
          if (meldHandEmptied(s, p) === 'morto')
            s.message = 'Zerou a mão e pegou o morto! Continue baixando e descarte uma carta.';
          return null;
        }
        s.message = meld.cards.length === 7 ? 'Canastra feita! Continue ou descarte.' : 'Carta acrescentada. Continue ou descarte.';
        return null;
      }
      if (m.action === 'discard') {
        const index = Number(m.index);
        if (!Number.isInteger(index) || !s.hands[p][index]) return 'Carta inválida.';
        const err = meldZeroError(s, p, s.hands[p].length - 1, true);
        if (err) return err;
        const [card] = s.hands[p].splice(index, 1);
        s.discard.push(card);
        s.lastMove = { seat: p, action: 'discard', card };
        s.moveCount += 1;
        s.turnsInHand += 1;
        if (!s.hands[p].length) {
          if (meldHandEmptied(s, p) === 'morto') {
            s.phase = 'draw';
            s.turn = (p + 1) % 4;
            s.message = 'Zerou descartando e pegou o morto! A vez passou.';
          }
          return null;
        }
        if (s.turnsInHand >= 300) {
          meldEndHand(s, 'Limite de segurança da mão atingido.');
          return null;
        }
        s.phase = 'draw';
        s.turn = (p + 1) % 4;
        s.message = '';
        return null;
      }
      return 'Jogada inválida: baixe um jogo, acrescente uma carta ou descarte.';
    },
    view(s, p) {
      const v = clone(s);
      v.myHand = s.hands[p] || [];
      v.handCounts = s.hands.map((h) => h.length);
      v.stockCount = s.stock.length;
      v.discardCount = s.discard.length;
      v.discardTop = s.openDiscard && s.discard.length ? s.discard[s.discard.length - 1] : null;
      v.mortoCounts = s.mortos.map((m) => m.length);
      v.canastras = [0, 1].map((t) => s.melds[t]
        .filter((m) => m.cards.length >= 7)
        .map((m) => canastraBonus(m.cards, s.allowSets)));
      delete v.hands;
      delete v.stock;
      delete v.discard;
      delete v.mortos;
      if (!s.openDiscard && v.lastMove) delete v.lastMove.card; // lixo fechado
      if (s.phase !== 'handEnd' && !s.finished) delete v.revealedHands;
      return v;
    },
    bot(s, p) {
      if (s.finished) return null;
      if (s.phase === 'handEnd') return { action: 'nextHand' };
      if (s.turn !== p) return null;
      const team = teamOf(p);
      const hand = s.hands[p];
      if (s.phase === 'draw') {
        // Só olha o topo do lixo no lixo aberto; no fechado, só a contagem.
        const top = s.openDiscard && s.discard.length ? s.discard[s.discard.length - 1] : null;
        const topUseful = top && (isWild(top) ||
          s.melds[team].some((m) => validateMeld([...m.cards, top], s.allowSets)) ||
          hand.some((a, i) => hand.some((b, j) => j > i && validateMeld([a, b, top], s.allowSets))));
        if (!s.stock.length) {
          // Monte acabou: só pega o lixo se o topo encaixar de imediato;
          // senão compra do monte e encerra a mão com contagem (progresso).
          if (topUseful && s.discard.length <= 8) return { action: 'drawDiscard' };
          return { action: 'drawStock' };
        }
        if (topUseful && s.discard.length <= 14) return { action: 'drawDiscard' };
        if (!s.openDiscard && s.discard.length >= 6 && hand.length <= 8 && Math.random() < 0.4)
          return { action: 'drawDiscard' };
        return { action: 'drawStock' };
      }
      // Baixar: melhor trinca/sequência de 3 (prefere limpa e sem gastar curinga).
      let bestMeld = null;
      for (let a = 0; a < hand.length; a++)
        for (let b = a + 1; b < hand.length; b++)
          for (let c = b + 1; c < hand.length; c++) {
            const cards = [hand[a], hand[b], hand[c]];
            const v = validateMeld(cards, s.allowSets);
            if (!v) continue;
            if (meldZeroError(s, p, hand.length - 3, false)) continue;
            const score = cards.reduce((x, k) => x + cardPoints(k), 0) +
              (v.clean ? 6 : 0) - (v.wilds ? 9 : 0);
            if (!bestMeld || score > bestMeld.score) bestMeld = { indexes: [a, b, c], score };
          }
      if (bestMeld) return { action: 'meld', indexes: bestMeld.indexes };
      // Acrescentar a jogo baixado (prioriza fechar canastra; não suja jogo
      // limpo com curinga antes da hora, salvo mão muito cheia).
      let bestAdd = null;
      s.melds[team].forEach((meld, meldIndex) => {
        hand.forEach((card, index) => {
          const v = validateMeld([...meld.cards, card], s.allowSets);
          if (!v) return;
          if (meldZeroError(s, p, hand.length - 1, false)) return;
          const before = validateMeld(meld.cards, s.allowSets);
          if (isWild(card) && before && before.clean && meld.cards.length < 6 && hand.length <= 10) return;
          const score = (meld.cards.length === 6 ? 100 : 0) + cardPoints(card) - (isWild(card) ? 8 : 0);
          if (!bestAdd || score > bestAdd.score) bestAdd = { meldIndex, index, score };
        });
      });
      if (bestAdd) return { action: 'addToMeld', meldIndex: bestAdd.meldIndex, index: bestAdd.index };
      // Descartar a carta menos útil (guarda pares, vizinhas de sequência e curingas).
      let bestDiscard = null;
      hand.forEach((card, index) => {
        if (meldZeroError(s, p, hand.length - 1, true)) return;
        let use = isWild(card) ? 20 : 0;
        hand.forEach((o, j) => {
          if (j === index || isWild(o)) return;
          if (o.r === card.r) use += 3;
          if (o.s === card.s && Math.abs(rankNum(o.r) - rankNum(card.r)) <= 2) use += 2;
        });
        const score = use * 100 - cardPoints(card); // desempate: descarta a de mais pontos
        if (!bestDiscard || score < bestDiscard.score) bestDiscard = { index, score };
      });
      if (bestDiscard) return { action: 'discard', index: bestDiscard.index };
      return { action: 'discard', index: 0 }; // não deve acontecer (regras evitam travar)
    },
  };
  return engine;
}
const buracoAberto = makeMeldEngine('buracoAberto');
const buracoFechado = makeMeldEngine('buracoFechado');
const buracoSTBL = makeMeldEngine('buracoSTBL');
const canastra = makeMeldEngine('canastra');

// ------------------------------------------------------------------ CACHETA
const nextRank = (r) => RANKS52[(RANKS52.indexOf(r) + 1) % RANKS52.length];
const cachetaIsWild = (c, wildRank) => c.r === 'JK' || c.r === wildRank;
function cachetaMeld3(cards, wildRank) {
  if (!cards || cards.length !== 3) return false;
  for (let mask = 0; mask < 8; mask++) {
    const naturals = [], wilds = [];
    cards.forEach((c, i) => (mask & (1 << i) ? wilds : naturals).push(c));
    if (wilds.length > 1) continue;
    if (wilds.some((c) => !cachetaIsWild(c, wildRank))) continue;
    if (naturals.some((c) => c.r === 'JK')) continue;
    if (naturals.every((c) => c.r === naturals[0].r) &&
        new Set(naturals.map((c) => c.s)).size === naturals.length) return true; // trinca
    if (seqFits(naturals, 3)) return true; // sequência
  }
  return false;
}
function cachetaCanBeat(cards, wildRank) {
  if (!cards || cards.length !== 9) return false;
  const combos = [];
  for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) for (let c = b + 1; c < 9; c++) combos.push([a, b, c]);
  for (const first of combos) {
    if (!cachetaMeld3(first.map((i) => cards[i]), wildRank)) continue;
    const rest = cards.map((_, i) => i).filter((i) => !first.includes(i));
    for (const second of combos) {
      if (!second.every((i) => rest.includes(i))) continue;
      if (!cachetaMeld3(second.map((i) => cards[i]), wildRank)) continue;
      const third = rest.filter((i) => !second.includes(i));
      if (cachetaMeld3(third.map((i) => cards[i]), wildRank)) return true;
    }
  }
  return false;
}
function cachetaDeadwood(cards, wildRank) {
  return cards.reduce((sum, c, i) => {
    if (cachetaIsWild(c, wildRank)) return sum; // coringa nunca é peso morto
    const linked = cards.some((o, j) => j !== i && !cachetaIsWild(o, wildRank) && (o.r === c.r ||
      (o.s === c.s && Math.abs(rankNum(o.r) - rankNum(c.r)) <= 2)));
    const v = c.r === 'A' ? 1 : ['K', 'Q', 'J'].includes(c.r) ? 10 : Number(c.r);
    return sum + (linked ? 1 : v);
  }, 0);
}
// Heurística do bot: jogos de 3 já prontos valem muito; pares com potencial
// (mesmo valor, vizinhas do naipe ou com coringa) valem um pouco.
function cachetaHandScore(cards, wildRank) {
  const n = cards.length;
  const melds = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
    if (cachetaMeld3([cards[a], cards[b], cards[c]], wildRank)) melds.push([a, b, c]);
  let bestMelds = 0;
  (function search(i, used, count) {
    if (count > bestMelds) bestMelds = count;
    if (i >= melds.length) return;
    search(i + 1, used, count);
    if (melds[i].every((k) => !used[k])) {
      melds[i].forEach((k) => { used[k] = true; });
      search(i + 1, used, count + 1);
      melds[i].forEach((k) => { used[k] = false; });
    }
  })(0, {}, 0);
  let pairs = 0;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const x = cards[a], y = cards[b];
    if (cachetaIsWild(x, wildRank) || cachetaIsWild(y, wildRank)) pairs += 1;
    else if (x.r === y.r && x.s !== y.s) pairs += 2;
    else if (x.s === y.s && Math.abs(rankNum(x.r) - rankNum(y.r)) <= 2) pairs += 2;
  }
  return bestMelds * 100 + pairs * 3 - cachetaDeadwood(cards, wildRank);
}
const cacheta = {
  create(playerCount = 2, options = {}) {
    const n = Math.min(6, Math.max(2, playerCount || 2));
    const decks = n <= 4 ? 1 : 2; // 5–6 jogadores: 2 baralhos (ver cabeçalho)
    let deck = [];
    for (let i = 0; i < decks; i++) deck.push(...deckWithJokers(2));
    deck = shuffle(deck);
    const hands = Array.from({ length: n }, () => deck.splice(0, 9));
    let vira = deck.pop();
    if (vira.r === 'JK') { // vira coringa: troca por outra carta do monte
      const i = deck.findIndex((c) => c.r !== 'JK');
      [vira, deck[i]] = [deck[i], vira];
    }
    const wildRank = nextRank(vira.r);
    return {
      ...base(), game: 'cacheta', hands, stock: deck, discard: [], vira, wildRank,
      phase: 'draw', turn: options.dealer ? options.dealer % n : 0,
      active: Array(n).fill(true), winningSeats: null, discards: 0,
      help: `Cacheta: 2 a 6 jogadores, 9 cartas cada, baralho de 52 + 2 coringas${decks === 2 ? ' (com 5–6 jogadores, 2 baralhos)' : ''}. ` +
        `Vira ${vira.r}${vira.s}: os ${wildRank} são coringa (valor seguinte ao da vira), além dos JK. ` +
        'Na vez, compre do monte ou pegue o descarte e descarte 1. Bate quem descartar declarando e ficar com 3 jogos de 3 ' +
        '(trincas de naipes diferentes ou sequências do mesmo naipe, máx. 1 coringa por jogo). Mão única vale a partida.',
      message: `Vira: ${vira.r}${vira.s} — coringa é ${wildRank} (e JK). Compre e descarte; bata com 3 jogos declarando no descarte.`,
    };
  },
  legal(s, p) {
    if (s.finished || s.turn !== p) return [];
    if (s.phase === 'draw') {
      const moves = [{ action: 'drawStock' }];
      if (s.discard.length) moves.push({ action: 'drawDiscard' });
      return moves;
    }
    return s.hands[p].map((card, index) => ({
      action: 'discard', index, card,
      canBeat: cachetaCanBeat(s.hands[p].filter((_, i) => i !== index), s.wildRank),
    }));
  },
  apply(s, p, m) {
    if (s.finished) return 'A partida acabou.';
    if (!m || typeof m.action !== 'string') return 'Jogada inválida.';
    if (s.turn !== p) return 'Não é a sua vez.';
    if (s.phase === 'draw') {
      if (m.action === 'drawDiscard') {
        if (!s.discard.length) return 'Não há descarte para pegar.';
        s.hands[p].push(s.discard.pop());
        s.lastMove = { seat: p, action: 'drawDiscard' };
      } else if (m.action === 'drawStock') {
        if (!s.stock.length) {
          if (s.discard.length <= 1) return 'O monte acabou.';
          const top = s.discard.pop();
          s.stock = shuffle(s.discard);
          s.discard = [top];
        }
        s.hands[p].push(s.stock.pop());
        s.lastMove = { seat: p, action: 'drawStock' };
      } else return 'Primeiro compre uma carta (monte ou descarte).';
      s.phase = 'discard';
      s.moveCount += 1;
      s.message = 'Agora descarte uma carta (declare se for bater).';
      return null;
    }
    if (m.action !== 'discard') return 'Descarte uma carta para passar a vez.';
    const index = Number(m.index);
    if (!Number.isInteger(index) || !s.hands[p][index]) return 'Carta inválida.';
    const remaining = s.hands[p].filter((_, i) => i !== index);
    if (m.declare && !cachetaCanBeat(remaining, s.wildRank))
      return `Batida inválida: suas 9 cartas ainda não formam 3 jogos (trincas ou sequências; coringa é ${s.wildRank} e JK).`;
    const [card] = s.hands[p].splice(index, 1);
    s.discard.push(card);
    s.lastMove = { seat: p, action: 'discard', card };
    s.moveCount += 1;
    s.discards += 1;
    if (m.declare) {
      s.revealedHands = clone(s.hands);
      s.winningSeats = [p];
      finish(s, p, '🃏 BATEU! Três jogos fechados na cacheta.');
      return null;
    }
    if (s.discards >= 400) {
      s.revealedHands = clone(s.hands);
      finish(s, null, 'Limite de segurança atingido: empate na cacheta.');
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
    const moves = cacheta.legal(s, p);
    if (!moves.length) return null;
    if (s.phase === 'draw') {
      const top = s.discard[s.discard.length - 1];
      if (top) {
        if (cachetaIsWild(top, s.wildRank)) return { action: 'drawDiscard' };
        // Pega o descarte se ele melhorar a mão (após o melhor descarte).
        const withTop = [...s.hands[p], top];
        const bestWithTop = Math.max(...withTop.map((_, i) =>
          cachetaHandScore(withTop.filter((_, j) => j !== i), s.wildRank)));
        if (bestWithTop > cachetaHandScore(s.hands[p], s.wildRank) + 2)
          return { action: 'drawDiscard' };
      }
      return { action: 'drawStock' };
    }
    let best = null;
    for (const mv of moves) {
      if (mv.canBeat) return { action: 'discard', index: mv.index, declare: true };
      const rest = s.hands[p].filter((_, i) => i !== mv.index);
      const score = cachetaHandScore(rest, s.wildRank) -
        (cachetaIsWild(mv.card, s.wildRank) ? 50 : 0); // não joga coringa fora
      if (!best || score > best.score) best = { mv, score };
    }
    return { action: 'discard', index: best.mv.index };
  },
};

module.exports = {
  buracoAberto, buracoFechado, buracoSTBL, cacheta, canastra,
  _test: {
    validateMeld, cardPoints, canastraBonus, meldHandScore,
    cachetaMeld3, cachetaCanBeat, nextRank,
  },
};
