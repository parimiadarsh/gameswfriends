const test = require('node:test');
const assert = require('node:assert/strict');
const chess = require('../server/games/chess');
const blackjack = require('../server/games/blackjack');
const pictionary = require('../server/games/pictionary');
const guessword = require('../server/games/guessword');
const rooms = require('../server/rooms');
const { hintsFor, normalizeGuess } = require('../server/words');

test('chess starts with 20 legal white moves', () => {
  const game = chess.start([{ id: 'a' }, { id: 'b' }]);
  assert.equal(chess.legalMoves(game).length, 20);
});

test('chess rejects an illegal jump', () => {
  const game = chess.start([{ id: 'a' }, { id: 'b' }]);
  const result = chess.act(game, 'a', { action: 'move', from: 'e2', to: 'e5' });
  assert.equal(result.error, 'That move is not legal.');
});

test('chess accepts e2e4', () => {
  const game = chess.start([{ id: 'a' }, { id: 'b' }]);
  const result = chess.act(game, 'a', { action: 'move', from: 'e2', to: 'e4' });
  assert.equal(result.ok, true);
  assert.equal(game.turn, 'b');
});

test('blackjack deal gives two cards', () => {
  const game = blackjack.start([{ id: 'a' }]);
  assert.equal(game.seats[0].cards.length, 2);
  assert.equal(game.dealer.length, 2);
});

test('pictionary hides the word from guessers', () => {
  const game = pictionary.start([{ id: 'a' }, { id: 'b' }]);
  const drawer = pictionary.playerView(game, 'a');
  const guesser = pictionary.playerView(game, 'b');
  assert.ok(drawer.word);
  assert.equal(guesser.word, '');
  assert.equal(pictionary.publicView(game).lastWord, '');
});

test('guess the word hides the word on the TV view', () => {
  const game = guessword.start([{ id: 'a' }, { id: 'b' }]);
  assert.equal(guessword.publicView(game).lastWord, '');
  assert.ok(guessword.playerView(game, 'a').word);
  assert.equal(guessword.publicView(game).timed, true);
  assert.ok(game.endsAt > Date.now());
});

test('guess the word timestamps each guess', () => {
  const game = guessword.start([{ id: 'a' }, { id: 'b' }], { timed: false });
  guessword.act(game, 'a', { action: 'clue', text: 'green trees' });
  guessword.act(game, 'b', { action: 'guess', text: 'oak' });
  const view = guessword.publicView(game);
  assert.ok(view.clues[0].at > 0);
  assert.ok(view.guesses[0].at >= view.clues[0].at);
});

test('guess the word bot gives a real hint', () => {
  const game = guessword.start([{ id: 'bot' }, { id: 'b' }], { timed: false });
  const action = guessword.botAct(game, 'bot');
  assert.equal(action.action, 'clue');
  assert.notEqual(action.text, 'A short hint about the category');
  assert.ok(hintsFor(game.word, game.category).includes(action.text));
  assert.equal(normalizeGuess(action.text).includes(normalizeGuess(game.word)), false);
  const sent = guessword.act(game, 'bot', action);
  assert.equal(sent.ok, true);
  assert.equal(game.clues[0].text, action.text);
});

test('guess the word waits for every guess before the next hint', () => {
  const game = guessword.start([{ id: 'bot' }, { id: 'b' }, { id: 'c' }], { timed: false });
  const first = guessword.botAct(game, 'bot');
  guessword.act(game, 'bot', first);
  assert.equal(guessword.botAct(game, 'bot'), null);
  guessword.act(game, 'b', { action: 'guess', text: 'not it' });
  assert.equal(guessword.botAct(game, 'bot'), null);
  assert.deepEqual(guessword.publicView(game).waitingOn, ['c']);
  guessword.act(game, 'c', { action: 'guess', text: 'still no' });
  const next = guessword.botAct(game, 'bot');
  assert.equal(next.action, 'clue');
  assert.notEqual(next.text, first.text);
});

test('guess the word bot answers from the clue and scores a point', () => {
  const game = guessword.start([{ id: 'a' }, { id: 'bot' }], { timed: false });
  const clue = require('../server/words').hintsFor(game.word, game.category)[0];
  guessword.act(game, 'a', { action: 'clue', text: clue });
  game.clues[0].at = Date.now() - 2000;
  const guess = guessword.botAct(game, 'bot');
  assert.equal(guess.action, 'guess');
  assert.equal(guess.text, game.word);
  const result = guessword.act(game, 'bot', guess);
  assert.equal(result.correct, true);
  assert.equal(game.scores.bot, 2);
  assert.equal(game.scores.a, 1);
  const forest = guessword.start([{ id: 'a' }, { id: 'bot' }], { timed: false });
  forest.word = 'forest';
  forest.category = 'Nature';
  for (const text of ['many plants', 'wild green', 'animals home', 'woods']) {
    guessword.act(forest, 'a', { action: 'clue', text });
    forest.clues[forest.clues.length - 1].at = Date.now() - 2000;
    const guess = guessword.botAct(forest, 'bot');
    assert.notEqual(guess.text, 'beach');
    assert.equal(forest.guesses.some((g) => g.text === guess.text), false);
    guessword.act(forest, 'bot', guess);
    if (forest.solvedBy) break;
  }
  assert.equal(forest.solvedBy, 'bot');
  assert.equal(forest.guesses.at(-1).text, 'forest');
});

test('guess the word bot does not repeat the same wrong guess', () => {
  const game = guessword.start([{ id: 'a' }, { id: 'bot' }], { timed: false });
  game.word = 'forest';
  game.category = 'Nature';
  const guesses = [];
  for (let i = 0; i < 3; i++) {
    guessword.act(game, 'a', { action: 'clue', text: 'xyzzy plugh ' + i });
    game.clues[game.clues.length - 1].at = Date.now() - 2000;
    const guess = guessword.botAct(game, 'bot');
    assert.ok(guess && guess.text);
    guesses.push(guess.text);
    guessword.act(game, 'bot', guess);
    if (game.solvedBy) break;
  }
  assert.ok(guesses.length >= 1);
  assert.equal(new Set(guesses).size, guesses.length);
  assert.equal(guesses.every((text) => text === 'beach'), false);
});

test('guess the word finishes after the last round', () => {
  const game = guessword.start([{ id: 'a' }, { id: 'b' }], { timed: false });
  assert.equal(game.maxRounds, 3);
  game.round = 3;
  game.endsAt = Date.now() - 1;
  game.phase = 'reveal';
  assert.equal(guessword.tick(game, Date.now()), true);
  assert.equal(game.finished, true);
  assert.equal(guessword.publicView(game).finished, true);
});

test('guess the word can start without a timer', () => {
  const game = guessword.start([{ id: 'a' }, { id: 'b' }], { timed: false });
  assert.equal(game.timed, false);
  assert.equal(game.endsAt, 0);
  assert.equal(guessword.tick(game, Date.now() + 120000), false);
  assert.equal(game.phase, 'clue');
  const skip = guessword.act(game, 'a', { action: 'skip' });
  assert.equal(skip.ok, true);
  assert.equal(game.phase, 'reveal');
});

test('rooms make 5 letter codes without I or O', () => {
  const room = rooms.createRoom({ hostName: 'Ada' });
  assert.match(room.code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ]{5}$/);
  assert.equal(room.players[0].name, 'Ada');
});
