const START = [
  'br', 'bn', 'bb', 'bq', 'bk', 'bb', 'bn', 'br',
  'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp',
  '', '', '', '', '', '', '', '',
  '', '', '', '', '', '', '', '',
  '', '', '', '', '', '', '', '',
  '', '', '', '', '', '', '', '',
  'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp',
  'wr', 'wn', 'wb', 'wq', 'wk', 'wb', 'wn', 'wr',
];

const KNIGHT = [[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]];
const KING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function colorOf(piece) {
  return piece ? piece[0] : '';
}
function typeOf(piece) {
  return piece ? piece[1] : '';
}
function onBoard(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}
function idx(r, c) {
  return r * 8 + c;
}
function rc(i) {
  return [Math.floor(i / 8), i % 8];
}
function algebraic(i) {
  const [r, c] = rc(i);
  return 'abcdefgh'[c] + (8 - r);
}
function parseSq(s) {
  if (!/^[a-h][1-8]$/.test(s || '')) return -1;
  return idx(8 - Number(s[1]), s.charCodeAt(0) - 97);
}

function clone(game) {
  return {
    ...game,
    board: game.board.slice(),
    castle: { ...game.castle },
  };
}

function findKing(board, color) {
  const target = color + 'k';
  return board.findIndex((p) => p === target);
}

function attacked(board, square, byColor) {
  const [r, c] = rc(square);
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (onBoard(pr, pc) && board[idx(pr, pc)] === byColor + 'p') return true;
  }
  for (const [dr, dc] of KNIGHT) {
    const nr = r + dr, nc = c + dc;
    if (onBoard(nr, nc) && board[idx(nr, nc)] === byColor + 'n') return true;
  }
  for (const [dr, dc] of KING) {
    const nr = r + dr, nc = c + dc;
    if (onBoard(nr, nc) && board[idx(nr, nc)] === byColor + 'k') return true;
  }
  const slide = (dirs, types) => {
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (onBoard(nr, nc)) {
        const p = board[idx(nr, nc)];
        if (p) {
          if (colorOf(p) === byColor && types.includes(typeOf(p))) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    return false;
  };
  return slide(BISHOP, ['b', 'q']) || slide(ROOK, ['r', 'q']);
}

function inCheck(board, color) {
  const king = findKing(board, color);
  if (king < 0) return true;
  return attacked(board, king, color === 'w' ? 'b' : 'w');
}

function pushMove(moves, from, to, extra = {}) {
  moves.push({ from, to, ...extra });
}

function genPseudo(game, color) {
  const moves = [];
  const board = game.board;
  const enemy = color === 'w' ? 'b' : 'w';
  for (let from = 0; from < 64; from++) {
    const piece = board[from];
    if (colorOf(piece) !== color) continue;
    const [r, c] = rc(from);
    const kind = typeOf(piece);
    if (kind === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const start = color === 'w' ? 6 : 1;
      const promo = color === 'w' ? 0 : 7;
      const one = idx(r + dir, c);
      if (onBoard(r + dir, c) && !board[one]) {
        if (r + dir === promo) {
          for (const p of ['q', 'r', 'b', 'n']) pushMove(moves, from, one, { promo: p });
        } else {
          pushMove(moves, from, one);
          const two = idx(r + dir * 2, c);
          if (r === start && !board[two]) pushMove(moves, from, two, { double: true });
        }
      }
      for (const dc of [-1, 1]) {
        const nr = r + dir, nc = c + dc;
        if (!onBoard(nr, nc)) continue;
        const to = idx(nr, nc);
        if (colorOf(board[to]) === enemy) {
          if (nr === promo) {
            for (const p of ['q', 'r', 'b', 'n']) pushMove(moves, from, to, { promo: p });
          } else pushMove(moves, from, to);
        } else if (game.ep === to) {
          pushMove(moves, from, to, { ep: true });
        }
      }
    } else if (kind === 'n' || kind === 'k') {
      const deltas = kind === 'n' ? KNIGHT : KING;
      for (const [dr, dc] of deltas) {
        const nr = r + dr, nc = c + dc;
        if (!onBoard(nr, nc)) continue;
        const to = idx(nr, nc);
        if (colorOf(board[to]) !== color) pushMove(moves, from, to);
      }
    } else {
      const dirs = kind === 'b' ? BISHOP : kind === 'r' ? ROOK : BISHOP.concat(ROOK);
      for (const [dr, dc] of dirs) {
        let nr = r + dr, nc = c + dc;
        while (onBoard(nr, nc)) {
          const to = idx(nr, nc);
          if (!board[to]) pushMove(moves, from, to);
          else {
            if (colorOf(board[to]) === enemy) pushMove(moves, from, to);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    }
  }
  if (color === 'w') {
    if (game.castle.wk && !board[61] && !board[62] && board[63] === 'wr' && !inCheck(board, 'w') && !attacked(board, 61, 'b') && !attacked(board, 62, 'b')) {
      pushMove(moves, 60, 62, { castle: 'k' });
    }
    if (game.castle.wq && !board[59] && !board[58] && !board[57] && board[56] === 'wr' && !inCheck(board, 'w') && !attacked(board, 59, 'b') && !attacked(board, 58, 'b')) {
      pushMove(moves, 60, 58, { castle: 'q' });
    }
  } else {
    if (game.castle.bk && !board[5] && !board[6] && board[7] === 'br' && !inCheck(board, 'b') && !attacked(board, 5, 'w') && !attacked(board, 6, 'w')) {
      pushMove(moves, 4, 6, { castle: 'k' });
    }
    if (game.castle.bq && !board[3] && !board[2] && !board[1] && board[0] === 'br' && !inCheck(board, 'b') && !attacked(board, 3, 'w') && !attacked(board, 2, 'w')) {
      pushMove(moves, 4, 2, { castle: 'q' });
    }
  }
  return moves;
}

function applyMove(game, move) {
  const next = clone(game);
  const piece = next.board[move.from];
  const color = colorOf(piece);
  next.board[move.from] = '';
  if (move.ep) {
    const cap = color === 'w' ? move.to + 8 : move.to - 8;
    next.board[cap] = '';
  }
  next.board[move.to] = move.promo ? color + move.promo : piece;
  if (move.castle === 'k') {
    if (color === 'w') { next.board[63] = ''; next.board[61] = 'wr'; }
    else { next.board[7] = ''; next.board[5] = 'br'; }
  }
  if (move.castle === 'q') {
    if (color === 'w') { next.board[56] = ''; next.board[59] = 'wr'; }
    else { next.board[0] = ''; next.board[3] = 'br'; }
  }
  if (piece === 'wk') { next.castle.wk = false; next.castle.wq = false; }
  if (piece === 'bk') { next.castle.bk = false; next.castle.bq = false; }
  if (move.from === 63 || move.to === 63) next.castle.wk = false;
  if (move.from === 56 || move.to === 56) next.castle.wq = false;
  if (move.from === 7 || move.to === 7) next.castle.bk = false;
  if (move.from === 0 || move.to === 0) next.castle.bq = false;
  next.ep = move.double ? (color === 'w' ? move.to + 8 : move.to - 8) : -1;
  next.turn = color === 'w' ? 'b' : 'w';
  next.last = { from: move.from, to: move.to };
  return next;
}

function legalMoves(game, color = game.turn) {
  return genPseudo(game, color).filter((move) => !inCheck(applyMove(game, move).board, color));
}

function status(game) {
  const moves = legalMoves(game, game.turn);
  const check = inCheck(game.board, game.turn);
  if (!moves.length && check) return { over: true, result: game.turn === 'w' ? 'black' : 'white', reason: 'checkmate', check };
  if (!moves.length) return { over: true, result: 'draw', reason: 'stalemate', check };
  return { over: false, result: null, reason: check ? 'check' : '', check };
}

function start(players) {
  const seated = players.filter((p) => !p.isBot || true).slice(0, 2);
  return {
    board: START.slice(),
    turn: 'w',
    castle: { wk: true, wq: true, bk: true, bq: true },
    ep: -1,
    last: null,
    whiteId: seated[0] ? seated[0].id : null,
    blackId: seated[1] ? seated[1].id : null,
    winnerId: null,
    reason: '',
    finished: false,
  };
}

function colorFor(game, playerId) {
  if (playerId === game.whiteId) return 'w';
  if (playerId === game.blackId) return 'b';
  return '';
}

function publicView(game) {
  const st = game.finished ? { over: true, result: game.reason === 'resign' ? (game.winnerId === game.whiteId ? 'white' : 'black') : status(game).result, reason: game.reason, check: false } : status(game);
  return {
    board: game.board,
    turn: game.turn,
    whiteId: game.whiteId,
    blackId: game.blackId,
    last: game.last,
    check: st.check,
    over: game.finished || st.over,
    result: game.finished ? (game.winnerId === game.whiteId ? 'white' : game.winnerId === game.blackId ? 'black' : 'draw') : st.result,
    reason: game.reason || st.reason,
    winnerId: game.winnerId,
  };
}

function playerView(game, playerId) {
  const view = publicView(game);
  const color = colorFor(game, playerId);
  view.youColor = color;
  view.yourTurn = !view.over && color && color === game.turn;
  view.legal = view.yourTurn ? legalMoves(game).map((m) => ({ from: algebraic(m.from), to: algebraic(m.to), promo: m.promo || '' })) : [];
  return view;
}

function act(game, playerId, action) {
  if (game.finished) return { error: 'This game is over.' };
  const color = colorFor(game, playerId);
  if (!color) return { error: 'Watch the board. Only the two seated players can move.' };
  if (action.action === 'resign') {
    game.finished = true;
    game.reason = 'resign';
    game.winnerId = color === 'w' ? game.blackId : game.whiteId;
    return { ok: true };
  }
  if (color !== game.turn) return { error: 'Wait for your turn.' };
  if (action.action !== 'move') return { error: 'Unknown chess action.' };
  const from = parseSq(action.from);
  const to = parseSq(action.to);
  const promo = action.promo || '';
  const move = legalMoves(game).find((m) => m.from === from && m.to === to && (!m.promo || m.promo === (promo || 'q')));
  if (!move) return { error: 'That move is not legal.' };
  const next = applyMove(game, move);
  Object.assign(game, next);
  const st = status(game);
  if (st.over) {
    game.finished = true;
    game.reason = st.reason;
    if (st.result === 'white') game.winnerId = game.whiteId;
    else if (st.result === 'black') game.winnerId = game.blackId;
  }
  return { ok: true };
}

function botAct(game, playerId) {
  if (game.finished || colorFor(game, playerId) !== game.turn) return null;
  const moves = legalMoves(game);
  if (!moves.length) return null;
  const captures = moves.filter((m) => game.board[m.to] || m.ep);
  const pool = captures.length ? captures : moves;
  const move = pool[Math.floor(Math.random() * pool.length)];
  return { action: 'move', from: algebraic(move.from), to: algebraic(move.to), promo: move.promo || 'q' };
}

module.exports = {
  id: 'chess',
  title: 'Chess',
  minPlayers: 2,
  maxPlayers: 2,
  start,
  publicView,
  playerView,
  act,
  botAct,
  legalMoves,
  status,
  algebraic,
  parseSq,
};
