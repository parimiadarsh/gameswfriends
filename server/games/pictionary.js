const { PICTIONARY, pick, normalizeGuess } = require('../words');

const ROUND_MS = 60000;

function start(players) {
  const order = players.map((p) => p.id);
  const game = {
    order,
    drawerIndex: 0,
    word: pick(PICTIONARY),
    used: [],
    strokes: [],
    guessed: [],
    scores: Object.fromEntries(order.map((id) => [id, 0])),
    endsAt: Date.now() + ROUND_MS,
    phase: 'draw',
    round: 1,
    maxRounds: Math.max(order.length, 3),
    finished: false,
    lastWord: '',
  };
  game.used.push(game.word);
  return game;
}

function drawerId(game) {
  return game.order[game.drawerIndex] || null;
}

function publicView(game) {
  return {
    phase: game.phase,
    drawerId: drawerId(game),
    strokes: game.strokes,
    guessed: game.guessed,
    scores: game.scores,
    endsAt: game.endsAt,
    round: game.round,
    maxRounds: game.maxRounds,
    lastWord: game.phase === 'reveal' || game.finished ? game.lastWord || game.word : '',
    finished: game.finished,
  };
}

function playerView(game, playerId) {
  const view = publicView(game);
  const drawing = playerId === drawerId(game) && game.phase === 'draw';
  view.drawing = drawing;
  view.word = drawing ? game.word : '';
  view.alreadyGuessed = game.guessed.includes(playerId);
  return view;
}

function nextRound(game) {
  game.lastWord = game.word;
  if (game.round >= game.maxRounds) {
    game.phase = 'reveal';
    game.finished = true;
    game.endsAt = 0;
    return;
  }
  game.round += 1;
  game.drawerIndex = (game.drawerIndex + 1) % game.order.length;
  let word = pick(PICTIONARY);
  let guard = 0;
  while (game.used.includes(word) && guard < 20) {
    word = pick(PICTIONARY);
    guard += 1;
  }
  game.word = word;
  game.used.push(word);
  game.strokes = [];
  game.guessed = [];
  game.phase = 'draw';
  game.endsAt = Date.now() + ROUND_MS;
}

function reveal(game) {
  game.phase = 'reveal';
  game.lastWord = game.word;
  game.endsAt = Date.now() + 4000;
}

function act(game, playerId, action) {
  if (game.finished) return { error: 'This game is over.' };
  if (action.action === 'stroke') {
    if (playerId !== drawerId(game) || game.phase !== 'draw') return { error: 'Only the drawer can draw.' };
    const points = Array.isArray(action.points) ? action.points.slice(0, 80) : [];
    const clean = points
      .map((p) => [Number(p[0]), Number(p[1])])
      .filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))
      .map((p) => [Math.max(0, Math.min(1, p[0])), Math.max(0, Math.min(1, p[1]))]);
    if (clean.length) {
      game.strokes.push({
        color: String(action.color || '#1b1b1b').slice(0, 16),
        size: Math.max(2, Math.min(18, Number(action.size) || 4)),
        points: clean,
      });
      if (game.strokes.length > 400) game.strokes.shift();
    }
    return { ok: true, quiet: true };
  }
  if (action.action === 'clear') {
    if (playerId !== drawerId(game) || game.phase !== 'draw') return { error: 'Only the drawer can clear.' };
    game.strokes = [];
    return { ok: true };
  }
  if (action.action === 'guess') {
    if (game.phase !== 'draw') return { error: 'Wait for the next drawing.' };
    if (playerId === drawerId(game)) return { error: 'The drawer does not guess.' };
    if (game.guessed.includes(playerId)) return { error: 'You already got it.' };
    const guess = normalizeGuess(action.text);
    if (!guess) return { error: 'Type a guess.' };
    if (guess === normalizeGuess(game.word)) {
      game.guessed.push(playerId);
      game.scores[playerId] = (game.scores[playerId] || 0) + 2;
      const drawer = drawerId(game);
      game.scores[drawer] = (game.scores[drawer] || 0) + 1;
      const guessers = game.order.filter((id) => id !== drawer);
      if (guessers.every((id) => game.guessed.includes(id))) reveal(game);
      return { ok: true, correct: true };
    }
    return { ok: true, correct: false, guess };
  }
  return { error: 'Unknown Pictionary action.' };
}

function tick(game, now = Date.now()) {
  if (game.finished) return false;
  if (game.phase === 'draw' && now >= game.endsAt) {
    reveal(game);
    return true;
  }
  if (game.phase === 'reveal' && now >= game.endsAt) {
    nextRound(game);
    return true;
  }
  return false;
}

function botAct(game, playerId) {
  if (game.phase !== 'draw' || playerId === drawerId(game) || game.guessed.includes(playerId)) return null;
  if (Math.random() < 0.08) return { action: 'guess', text: game.word };
  return null;
}

module.exports = {
  id: 'pictionary',
  title: 'Pictionary',
  minPlayers: 2,
  maxPlayers: 12,
  start,
  publicView,
  playerView,
  act,
  tick,
  botAct,
};
