// Arena dos Jogos — paciências solo: Spider (2 naipes) e FreeCell.
// Motores validados no servidor, no mesmo padrão solo do Klondike
// (lib/cards-pool.js): estado JSON, turn sempre 0, ações
// {action:'move', from:{type,index,cardIndex}, to:{type,index}},
// {action:'undo'}, {action:'newGame'} e, no Spider, {action:'deal'}.
// Tudo gratuito, valendo pontos da Arena. Sem dinheiro, carteira ou apostas.
'use strict';

const clone = (o) => JSON.parse(JSON.stringify(o));
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const rankNum = (r) => RANKS.indexOf(r) + 1;
const isRed = (c) => c.s === '♥' || c.s === '♦';
const MAX_UNDO = 100;

function base(game, help, message) {
  return {
    game, turn: 0, finished: false, winner: null, draw: false, won: false,
    message, lastMove: null, moves: 0, startedAt: Date.now(), undoStack: [], help,
  };
}
function finishWin(s, message) {
  s.finished = true;
  s.won = true;
  s.draw = false;
  s.winner = 0;
  s.message = message;
}
// newGame preserva os campos da sessão/sala, igual ao Klondike.
function preserveSession(s, fresh) {
  const keep = {};
  for (const key of ['round', 'session', 'playerIds', 'lastResult'])
    if (key in s) keep[key] = s[key];
  Object.assign(s, fresh, keep);
  return null;
}
function pushUndo(s, snapshot) {
  s.undoStack.push(snapshot);
  if (s.undoStack.length > MAX_UNDO) s.undoStack.shift();
}
function applyUndo(s) {
  const prev = s.undoStack.pop();
  if (!prev) return 'Nada para desfazer.';
  Object.assign(s, prev);
  s.message = 'Jogada desfeita.';
  s.lastMove = { action: 'undo' };
  return null;
}
const validIndex = (value, length) => {
  const i = Number(value);
  return Number.isInteger(i) && i >= 0 && i < length ? i : null;
};

// ------------------------------------------------------------------ SPIDER
// 2 naipes (♠ e ♥): 104 cartas — 4 cópias de cada valor de espadas e de
// copas, como 2 baralhos usando só esses dois naipes. 10 colunas (4 com 6
// cartas e 6 com 5, só a última de cada coluna virada) e monte de 50 cartas
// (5 linhas de 10 para comprar).
// Empilhar: ordem decrescente com qualquer naipe. Mover junto: só sequência
// do MESMO naipe em ordem decrescente (carta sozinha sempre pode).
// Coluna vazia aceita qualquer carta ou sequência. Comprar linha só sem
// nenhuma coluna vazia. Sequência completa Rei→Ás do mesmo naipe sai da mesa
// automaticamente; 8 sequências = vitória. Carta exposta vira sozinha.
const SPIDER_HELP =
  'Spider de 2 naipes (♠ e ♥): 104 cartas, 4 cópias de cada valor de espadas e de copas ' +
  '(como 2 baralhos só com esses naipes). Empilhe em ordem decrescente com qualquer naipe, ' +
  'mas só mova junta uma sequência do mesmo naipe em ordem decrescente. Coluna vazia aceita ' +
  'qualquer carta ou sequência. Comprar uma linha do monte (10 cartas, uma por coluna) só é ' +
  'permitido sem nenhuma coluna vazia. Complete sequências do Rei ao Ás do mesmo naipe para ' +
  'retirá-las da mesa: 8 sequências vencem. Cartas expostas viram automaticamente.';

function spiderDeck() {
  const deck = [];
  for (let copy = 0; copy < 4; copy++)
    for (const s of ['♠', '♥']) for (const r of RANKS) deck.push({ r, s });
  return shuffle(deck);
}
function spiderDeal() {
  const deck = spiderDeck();
  const tableau = [];
  for (let col = 0; col < 10; col++) {
    const size = col < 4 ? 6 : 5;
    tableau.push(deck.splice(0, size).map((c, i) => ({ ...c, up: i === size - 1 })));
  }
  return {
    ...base('spider', SPIDER_HELP,
      'Monte 8 sequências do Rei ao Ás do mesmo naipe. Clique numa carta e depois no destino.'),
    tableau, stock: deck, completedSequences: [],
  };
}
function spiderSnapshot(s) {
  return clone({
    tableau: s.tableau, stock: s.stock, completedSequences: s.completedSequences,
    moves: s.moves, finished: s.finished, winner: s.winner, draw: s.draw, won: s.won,
    message: s.message, lastMove: s.lastMove,
  });
}
// Sequência que pode ser movida junta: virada, decrescente e do mesmo naipe.
function spiderMovableSequence(cards) {
  if (!cards.length || cards.some((c) => !c.up)) return false;
  for (let i = 1; i < cards.length; i++)
    if (cards[i].s !== cards[0].s || rankNum(cards[i - 1].r) !== rankNum(cards[i].r) + 1) return false;
  return true;
}
function spiderCompleteSequence(cards) {
  return cards.length === 13 && spiderMovableSequence(cards) && cards[0].r === 'K' && cards[12].r === 'A';
}
function spiderFlipExposed(pile) {
  if (pile.length && !pile[pile.length - 1].up) pile[pile.length - 1].up = true;
}
// Retira sequências Rei→Ás do topo da coluna (repete: pode haver outra
// embaixo). Devolve os naipes retirados.
function spiderCollect(s, colIndex) {
  const pile = s.tableau[colIndex];
  const collected = [];
  while (pile.length >= 13 && spiderCompleteSequence(pile.slice(-13))) {
    const suit = pile[pile.length - 1].s;
    pile.splice(pile.length - 13, 13);
    s.completedSequences.push(suit);
    collected.push(suit);
    spiderFlipExposed(pile);
  }
  return collected;
}
function spiderAfterPlay(s, collected) {
  if (s.completedSequences.length >= 8) {
    finishWin(s, `🏆 Você venceu o Spider em ${s.moves} movimentos!`);
  } else if (collected.length) {
    s.message = `Sequência de ${collected.join(' e ')} completa e retirada da mesa! ` +
      `${s.completedSequences.length}/8.`;
  } else {
    s.message = '';
  }
}
const spider = {
  create() { return spiderDeal(); },
  legal(s, p) {
    if (p !== 0) return [];
    if (s.finished) {
      const moves = [{ action: 'newGame' }];
      if (s.undoStack.length) moves.unshift({ action: 'undo' });
      return moves;
    }
    const moves = [{ action: 'move' }];
    if (s.stock.length) moves.push({ action: 'deal' });
    if (s.undoStack.length) moves.push({ action: 'undo' });
    moves.push({ action: 'newGame' });
    return moves;
  },
  apply(s, p, m) {
    if (p !== 0) return 'Spider é solo.';
    if (!m || typeof m !== 'object') return 'Jogada inválida.';
    if (m.action === 'newGame') return preserveSession(s, spiderDeal());
    if (m.action === 'undo') return applyUndo(s);
    if (s.finished) return 'Você já venceu! Jogue novamente para outra partida.';
    if (m.action === 'deal') {
      if (!s.stock.length) return 'O monte acabou.';
      if (s.stock.length < 10) return 'Monte incompleto para comprar uma linha.';
      if (s.tableau.some((pile) => !pile.length))
        return 'Preencha a coluna vazia antes de comprar uma linha do monte.';
      pushUndo(s, spiderSnapshot(s));
      const dealt = [];
      for (let col = 0; col < 10; col++) {
        const card = { ...s.stock.pop(), up: true };
        s.tableau[col].push(card);
        dealt.push({ r: card.r, s: card.s });
      }
      s.moves += 1;
      s.lastMove = { action: 'deal', cards: dealt };
      const collected = [];
      for (let col = 0; col < 10; col++) collected.push(...spiderCollect(s, col));
      spiderAfterPlay(s, collected);
      return null;
    }
    if (m.action !== 'move') return 'Jogada inválida.';
    const from = m.from || {};
    const to = m.to || {};
    if (from.type !== 'tableau' || to.type !== 'tableau') return 'No Spider, mova entre as colunas.';
    const fromIndex = validIndex(from.index, s.tableau.length);
    const toIndex = validIndex(to.index, s.tableau.length);
    if (fromIndex === null || toIndex === null) return 'Coluna inválida.';
    if (fromIndex === toIndex) return 'Destino é a mesma coluna.';
    const srcPile = s.tableau[fromIndex];
    const destPile = s.tableau[toIndex];
    if (!srcPile.length) return 'Coluna de origem vazia.';
    const cardIndex = from.cardIndex === undefined
      ? srcPile.length - 1
      : validIndex(from.cardIndex, srcPile.length);
    if (cardIndex === null) return 'Carta de origem inválida.';
    const cards = srcPile.slice(cardIndex);
    if (!cards[0].up) return 'Essa carta ainda está virada para baixo.';
    if (!spiderMovableSequence(cards))
      return 'Só sequência do mesmo naipe em ordem decrescente pode ser movida junta.';
    if (destPile.length) {
      const top = destPile[destPile.length - 1];
      if (!top.up || rankNum(top.r) !== rankNum(cards[0].r) + 1)
        return 'Empilhe em ordem decrescente (qualquer naipe): a carta precisa ser um valor abaixo da do destino.';
    }
    pushUndo(s, spiderSnapshot(s));
    srcPile.splice(cardIndex, cards.length);
    destPile.push(...cards);
    spiderFlipExposed(srcPile);
    s.moves += 1;
    s.lastMove = {
      action: 'move',
      from: { type: 'tableau', index: fromIndex, cardIndex },
      to: { type: 'tableau', index: toIndex },
      cards: cards.map((c) => ({ r: c.r, s: c.s })),
      count: cards.length,
    };
    const collected = [...spiderCollect(s, toIndex), ...spiderCollect(s, fromIndex)];
    if (collected.length) s.lastMove.completed = collected;
    spiderAfterPlay(s, collected);
    return null;
  },
  view(s) {
    const v = clone(s);
    v.stockCount = s.stock.length;
    v.dealsLeft = Math.floor(s.stock.length / 10);
    v.completedCount = s.completedSequences.length;
    v.undoCount = s.undoStack.length;
    v.canUndo = s.undoStack.length > 0;
    delete v.stock;
    delete v.undoStack;
    return v;
  },
  bot() { return null; },
};

// ------------------------------------------------------------------ FREECELL
// 1 baralho, 8 colunas (4 com 7 cartas e 4 com 6, todas viradas), 4 células
// livres e 4 fundações Ás→Rei por naipe (qualquer fundação vazia aceita
// qualquer Ás e depois segue aquele naipe, como no Klondike da Arena).
// Tableau: cores alternadas em ordem decrescente; coluna vazia aceita
// qualquer carta ou sequência. Mover pilha junta é limitado pelos espaços
// livres — regra clássica: no máximo (células livres + 1) × 2^(colunas
// vazias) cartas; se o destino for uma coluna vazia, ela não conta como
// espaço de apoio, então o expoente cai em 1. Sem subida automática para as
// fundações. A distribuição é embaralhada sempre com a mesma estrutura
// (4×7 + 4×6), mas SEM garantia de que toda partida tenha solução.
// Origens/destinos: {type:'tableau'|'freeCell'|'foundation', index, cardIndex}.
const FREECELL_HELP =
  'FreeCell: monte as 4 fundações do Ás ao Rei, cada uma de um naipe (qualquer fundação ' +
  'vazia aceita qualquer Ás e depois segue aquele naipe). Nas colunas, empilhe cores ' +
  'alternadas em ordem decrescente; coluna vazia aceita qualquer carta ou sequência. Cada ' +
  'célula livre guarda 1 carta. Mover uma pilha de uma vez é limitado pelos espaços livres: ' +
  'no máximo (células livres + 1) × 2^(colunas vazias) cartas; se o destino for uma coluna ' +
  'vazia, ela não conta como apoio e o expoente cai em 1. Sem subida automática para as ' +
  'fundações. A distribuição é embaralhada sempre com a mesma estrutura (4 colunas de 7 e 4 ' +
  'de 6, todas viradas), mas sem garantia de que toda partida tenha solução.';

function freecellDeck() {
  const deck = [];
  for (const s of SUITS) for (const r of RANKS) deck.push({ r, s });
  return shuffle(deck);
}
function freecellDeal() {
  const deck = freecellDeck();
  const tableau = [];
  for (let col = 0; col < 8; col++) {
    const size = col < 4 ? 7 : 6;
    tableau.push(deck.splice(0, size).map((c) => ({ ...c, up: true })));
  }
  return {
    ...base('freecell', FREECELL_HELP,
      'Monte as 4 fundações do Ás ao Rei. Clique numa carta e depois no destino.'),
    tableau, freeCells: [null, null, null, null], foundations: [[], [], [], []],
  };
}
function freecellSnapshot(s) {
  return clone({
    tableau: s.tableau, freeCells: s.freeCells, foundations: s.foundations,
    moves: s.moves, finished: s.finished, winner: s.winner, draw: s.draw, won: s.won,
    message: s.message, lastMove: s.lastMove,
  });
}
// Limite clássico de pilha: (células livres + 1) × 2^(colunas vazias).
// destIndex = índice da coluna de destino quando ela está vazia (ela não
// conta como espaço de apoio); null para destino ocupado/sem destino.
function freecellMaxMovable(s, destIndex = null) {
  const freeCells = s.freeCells.filter((c) => !c).length;
  let emptyColumns = s.tableau.filter((pile) => !pile.length).length;
  if (destIndex !== null && s.tableau[destIndex] && !s.tableau[destIndex].length)
    emptyColumns = Math.max(0, emptyColumns - 1);
  return (freeCells + 1) * 2 ** emptyColumns;
}
function freecellCanTableau(card, destPile) {
  if (!destPile.length) return true;
  const top = destPile[destPile.length - 1];
  return isRed(top) !== isRed(card) && rankNum(top.r) === rankNum(card.r) + 1;
}
function freecellCanFoundation(card, pile) {
  if (!pile.length) return card.r === 'A';
  const top = pile[pile.length - 1];
  return top.s === card.s && rankNum(card.r) === rankNum(top.r) + 1;
}
function freecellMovableSequence(cards) {
  if (!cards.length || cards.some((c) => !c.up)) return false;
  for (let i = 1; i < cards.length; i++)
    if (isRed(cards[i]) === isRed(cards[i - 1]) ||
        rankNum(cards[i - 1].r) !== rankNum(cards[i].r) + 1) return false;
  return true;
}
// Aceita 'freeCell' (padrão) e apelidos comuns vindos da interface.
const normalizeType = (t) => (t === 'freecell' || t === 'cell' || t === 'free' ? 'freeCell' : t);

const freecell = {
  create() { return freecellDeal(); },
  legal(s, p) {
    if (p !== 0) return [];
    if (s.finished) {
      const moves = [{ action: 'newGame' }];
      if (s.undoStack.length) moves.unshift({ action: 'undo' });
      return moves;
    }
    const moves = [{ action: 'move' }];
    if (s.undoStack.length) moves.push({ action: 'undo' });
    moves.push({ action: 'newGame' });
    return moves;
  },
  apply(s, p, m) {
    if (p !== 0) return 'FreeCell é solo.';
    if (!m || typeof m !== 'object') return 'Jogada inválida.';
    if (m.action === 'newGame') return preserveSession(s, freecellDeal());
    if (m.action === 'undo') return applyUndo(s);
    if (s.finished) return 'Você já venceu! Jogue novamente para outra partida.';
    if (m.action !== 'move') return 'Jogada inválida.';
    const from = m.from || {};
    const to = m.to || {};
    const fromType = normalizeType(from.type);
    const toType = normalizeType(to.type);
    const types = ['tableau', 'freeCell', 'foundation'];
    if (!types.includes(fromType) || !types.includes(toType)) return 'Origem ou destino inválido.';
    if (fromType === toType && fromType !== 'tableau')
      return fromType === 'freeCell'
        ? 'Mover de uma célula livre para outra não muda nada.'
        : 'Mover de uma fundação para outra não muda nada.';

    // Origem: resolve as cartas que seriam movidas (sem alterar o estado).
    let cards = null;
    let fromIndex = null;
    let cardIndex = null;
    if (fromType === 'tableau') {
      fromIndex = validIndex(from.index, s.tableau.length);
      if (fromIndex === null) return 'Coluna de origem inválida.';
      const pile = s.tableau[fromIndex];
      if (!pile.length) return 'Coluna de origem vazia.';
      cardIndex = from.cardIndex === undefined
        ? pile.length - 1
        : validIndex(from.cardIndex, pile.length);
      if (cardIndex === null) return 'Carta de origem inválida.';
      cards = pile.slice(cardIndex);
      if (!freecellMovableSequence(cards))
        return 'Só sequência de cores alternadas em ordem decrescente pode ser movida junta.';
    } else if (fromType === 'freeCell') {
      fromIndex = validIndex(from.index, s.freeCells.length);
      if (fromIndex === null) return 'Célula livre inválida.';
      if (!s.freeCells[fromIndex]) return 'Essa célula livre está vazia.';
      cards = [s.freeCells[fromIndex]];
    } else {
      fromIndex = validIndex(from.index, s.foundations.length);
      if (fromIndex === null) return 'Fundação de origem inválida.';
      const pile = s.foundations[fromIndex];
      if (!pile.length) return 'Essa fundação está vazia.';
      cards = [pile[pile.length - 1]];
    }

    // Destino: valida tudo antes de mexer no estado.
    let toIndex = null;
    if (toType === 'freeCell') {
      toIndex = validIndex(to.index, s.freeCells.length);
      if (toIndex === null) return 'Célula livre de destino inválida.';
      if (cards.length !== 1) return 'Cada célula livre guarda uma carta por vez.';
      if (s.freeCells[toIndex]) return 'Essa célula livre já está ocupada.';
    } else if (toType === 'foundation') {
      toIndex = validIndex(to.index, s.foundations.length);
      if (toIndex === null) return 'Fundação de destino inválida.';
      if (cards.length !== 1) return 'Para a fundação vai uma carta por vez.';
      if (!freecellCanFoundation(cards[0], s.foundations[toIndex]))
        return 'Fundação: mesmo naipe, do Ás ao Rei em ordem.';
    } else {
      toIndex = validIndex(to.index, s.tableau.length);
      if (toIndex === null) return 'Coluna de destino inválida.';
      if (fromType === 'tableau' && fromIndex === toIndex) return 'Destino é a mesma coluna.';
      const destPile = s.tableau[toIndex];
      const limit = freecellMaxMovable(s, destPile.length ? null : toIndex);
      if (cards.length > limit)
        return `Você só pode mover até ${limit} carta(s) de uma vez agora ` +
          '(células livres e colunas vazias limitam o tamanho da pilha).';
      if (!freecellCanTableau(cards[0], destPile))
        return 'Nas colunas: cores alternadas, ordem decrescente (coluna vazia aceita qualquer carta).';
    }

    pushUndo(s, freecellSnapshot(s));
    if (fromType === 'tableau') s.tableau[fromIndex].splice(cardIndex, cards.length);
    else if (fromType === 'freeCell') s.freeCells[fromIndex] = null;
    else s.foundations[fromIndex].pop();
    if (toType === 'tableau') s.tableau[toIndex].push(...cards);
    else if (toType === 'freeCell') s.freeCells[toIndex] = cards[0];
    else s.foundations[toIndex].push(cards[0]);
    s.moves += 1;
    s.lastMove = {
      action: 'move',
      from: { type: fromType, index: fromIndex, ...(cardIndex !== null ? { cardIndex } : {}) },
      to: { type: toType, index: toIndex },
      cards: cards.map((c) => ({ r: c.r, s: c.s })),
      count: cards.length,
    };
    const foundationCount = s.foundations.reduce((a, f) => a + f.length, 0);
    if (foundationCount === 52)
      finishWin(s, `🏆 Você venceu o FreeCell em ${s.moves} movimentos!`);
    else s.message = '';
    return null;
  },
  view(s) {
    const v = clone(s);
    v.foundationCount = s.foundations.reduce((a, f) => a + f.length, 0);
    v.emptyFreeCells = s.freeCells.filter((c) => !c).length;
    v.emptyColumns = s.tableau.filter((pile) => !pile.length).length;
    v.maxMovable = freecellMaxMovable(s);
    v.maxMovableToEmptyColumn = v.emptyColumns
      ? freecellMaxMovable(s, s.tableau.findIndex((pile) => !pile.length))
      : null;
    v.undoCount = s.undoStack.length;
    v.canUndo = s.undoStack.length > 0;
    delete v.undoStack;
    return v;
  },
  bot() { return null; },
};

module.exports = {
  spider, freecell,
  _test: {
    rankNum, isRed, spiderMovableSequence, spiderCompleteSequence,
    freecellMaxMovable, freecellCanTableau, freecellCanFoundation, freecellMovableSequence,
  },
};
