const { GUESS_WORD, pick, hintsFor, keysFor, normalizeGuess } = require('../words');

const ROUND_MS = 60000;

function start(players, options = {}) {
  const order = players.map((p) => p.id);
  const pickWord = pick(GUESS_WORD);
  const timed = options.timed !== false;
  const game = {
    order,
    giverIndex: 0,
    word: pickWord.word,
    category: pickWord.category,
    used: [pickWord.word],
    clues: [],
    guesses: [],
    guessedThisHint: [],
    solvedBy: null,
    scores: Object.fromEntries(order.map((id) => [id, 0])),
    timed,
    endsAt: timed ? Date.now() + ROUND_MS : 0,
    phase: 'clue',
    round: 1,
    maxRounds: Math.max(order.length, 3),
    finished: false,
    lastWord: '',
  };
  return game;
}

function giverId(game) {
  return game.order[game.giverIndex] || null;
}

function guesserIds(game) {
  return game.order.filter((id) => id !== giverId(game));
}

function waitingOn(game) {
  if (game.phase !== 'clue' || !game.clues.length || game.solvedBy) return [];
  const guessed = new Set(game.guessedThisHint || []);
  return guesserIds(game).filter((id) => !guessed.has(id));
}

function everyoneGuessed(game) {
  return waitingOn(game).length === 0;
}

function publicView(game) {
  return {
    phase: game.phase,
    giverId: giverId(game),
    category: game.category,
    clues: game.clues,
    guesses: game.guesses.map((g) => ({ id: g.id, text: g.text, correct: g.correct, at: g.at || 0 })),
    waitingOn: waitingOn(game),
    scores: game.scores,
    timed: game.timed !== false,
    endsAt: game.endsAt,
    round: game.round,
    maxRounds: game.maxRounds,
    solvedBy: game.solvedBy,
    lastWord: game.phase === 'reveal' || game.finished ? game.lastWord || game.word : '',
    finished: game.finished,
  };
}

function playerView(game, playerId) {
  const view = publicView(game);
  const giving = playerId === giverId(game) && game.phase === 'clue';
  view.giving = giving;
  view.word = giving ? game.word : '';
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
  game.giverIndex = (game.giverIndex + 1) % game.order.length;
  let pickWord = pick(GUESS_WORD);
  let guard = 0;
  while (game.used.includes(pickWord.word) && guard < 20) {
    pickWord = pick(GUESS_WORD);
    guard += 1;
  }
  game.word = pickWord.word;
  game.category = pickWord.category;
  game.used.push(pickWord.word);
  game.clues = [];
  game.guesses = [];
  game.guessedThisHint = [];
  game.solvedBy = null;
  game.phase = 'clue';
  game.endsAt = game.timed !== false ? Date.now() + ROUND_MS : 0;
}

function reveal(game) {
  game.phase = 'reveal';
  game.lastWord = game.word;
  game.endsAt = Date.now() + 4000;
}

function act(game, playerId, action) {
  if (game.finished) return { error: 'This game is over.' };
  if (action.action === 'clue') {
    if (playerId !== giverId(game) || game.phase !== 'clue') return { error: 'Only the clue giver can send a clue.' };
    const text = String(action.text || '').trim().slice(0, 80);
    if (!text) return { error: 'Write a short clue.' };
    if (normalizeGuess(text).includes(normalizeGuess(game.word))) return { error: 'The clue cannot contain the word.' };
    if (game.clues.length && !everyoneGuessed(game)) return { error: 'Wait until everyone has guessed.' };
    game.clues.push({ text, at: Date.now() });
    game.guessedThisHint = [];
    if (game.clues.length > 12) game.clues.shift();
    return { ok: true };
  }
  if (action.action === 'guess') {
    if (game.phase !== 'clue') return { error: 'Wait for the next word.' };
    if (playerId === giverId(game)) return { error: 'The clue giver does not guess.' };
    if (game.solvedBy) return { error: 'This word is already solved.' };
    const text = String(action.text || '').trim().slice(0, 40);
    const guess = normalizeGuess(text);
    if (!guess) return { error: 'Type a guess.' };
    const correct = guess === normalizeGuess(game.word);
    game.guesses.push({ id: playerId, text, correct, at: Date.now() });
    if (game.guesses.length > 30) game.guesses.shift();
    if (!game.guessedThisHint) game.guessedThisHint = [];
    if (!game.guessedThisHint.includes(playerId)) game.guessedThisHint.push(playerId);
    if (correct) {
      game.solvedBy = playerId;
      game.scores[playerId] = (game.scores[playerId] || 0) + 2;
      const giver = giverId(game);
      game.scores[giver] = (game.scores[giver] || 0) + 1;
      reveal(game);
    }
    return { ok: true, correct };
  }
  if (action.action === 'skip') {
    if (game.timed !== false) return { error: 'Skip is only for games without a timer.' };
    if (playerId !== giverId(game) || game.phase !== 'clue') return { error: 'Only the clue giver can skip this word.' };
    reveal(game);
    return { ok: true };
  }
  return { error: 'Unknown Guess the Word action.' };
}

function tick(game, now = Date.now()) {
  if (game.finished) return false;
  if (game.timed !== false && game.phase === 'clue' && game.endsAt && now >= game.endsAt) {
    reveal(game);
    return true;
  }
  if (game.phase === 'reveal' && now >= game.endsAt) {
    nextRound(game);
    return true;
  }
  return false;
}

const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'many', 'some', 'your', 'you', 'are', 'has', 'have', 'into', 'when', 'they', 'them', 'its', 'not', 'but', 'can', 'all', 'any']);

function clueTokens(game) {
  return [...new Set(game.clues.flatMap((c) => normalizeGuess(c.text).split(' ')).filter((token) => token.length > 2 && !STOP.has(token)))];
}

function related(a, b) {
  return a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));
}

function answerFromClues(game) {
  const tokens = clueTokens(game);
  const guessed = new Set(game.guesses.map((g) => normalizeGuess(g.text)));
  const ranked = GUESS_WORD.map((item) => {
    const keys = keysFor(item.word, item.category);
    let score = 0;
    for (const token of tokens) {
      if (keys.some((key) => related(token, key))) score += 1;
    }
    return { word: item.word, category: item.category, score };
  }).filter((item) => !guessed.has(normalizeGuess(item.word)));
  ranked.sort((a, b) => b.score - a.score);
  if (ranked.length && ranked[0].score > 0) {
    const top = ranked.filter((item) => item.score === ranked[0].score);
    return top[Math.floor(Math.random() * top.length)].word;
  }
  const sameCategory = ranked.filter((item) => item.category === game.category);
  const pool = sameCategory.length ? sameCategory : ranked;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)].word : 'no idea';
}

function botAct(game, playerId) {
  if (game.phase !== 'clue') return null;
  if (playerId === giverId(game)) {
    if (game.clues.length && !everyoneGuessed(game)) return null;
    const hints = hintsFor(game.word, game.category).filter((text) => {
      const clue = normalizeGuess(text);
      return clue && !clue.includes(normalizeGuess(game.word));
    });
    const used = new Set(game.clues.map((c) => c.text));
    const next = hints.find((text) => !used.has(text));
    if (!next) return null;
    return { action: 'clue', text: next };
  }
  if (game.solvedBy || !game.clues.length) return null;
  if ((game.guessedThisHint || []).includes(playerId)) return null;
  const lastAt = game.clues[game.clues.length - 1].at;
  if (Date.now() - lastAt < 1200) return null;
  return { action: 'guess', text: answerFromClues(game) };
}

module.exports = {
  id: 'guessword',
  title: 'Guess the Word',
  minPlayers: 2,
  maxPlayers: 12,
  start,
  publicView,
  playerView,
  act,
  tick,
  botAct,
};
