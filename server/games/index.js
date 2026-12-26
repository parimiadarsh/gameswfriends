const blackjack = require('./blackjack');
const chess = require('./chess');
const pictionary = require('./pictionary');
const guessword = require('./guessword');

const GAMES = { blackjack, chess, pictionary, guessword };

const CATALOG = [
  { id: 'blackjack', title: 'Blackjack', min: 1, max: 8, blurb: 'Beat the dealer. Play chips only.', players: '1–8' },
  { id: 'chess', title: 'Chess', min: 2, max: 2, blurb: 'Two players, everyone else watches.', players: '2' },
  { id: 'pictionary', title: 'Pictionary', min: 2, max: 12, blurb: 'One person draws. Everyone else guesses.', players: '2–12' },
  { id: 'guessword', title: 'Guess the Word', min: 2, max: 12, blurb: 'One clue giver. Play with a timer or without one.', players: '2–12' },
];

const LATER = [
  { title: 'Buzzer Trivia', blurb: 'Fast questions, 1 to 16 players.' },
  { title: 'Four in a Row', blurb: 'Two players, clear on a TV.' },
  { title: 'Crazy Eights', blurb: 'Private hands, public discard pile.' },
  { title: 'Quips', blurb: 'Write answers, then vote.' },
  { title: 'Team Words', blurb: 'Two teams, a private clue giver.' },
  { title: 'Spectrum', blurb: 'One clue, a hidden target.' },
  { title: 'Hidden Location', blurb: 'Most players know the place.' },
  { title: 'Who Is It', blurb: 'Two players, hidden faces.' },
  { title: 'Sea Battle', blurb: 'Private fleets, public hits.' },
  { title: 'Doodle Telephone', blurb: 'Draw and guess around the room.' },
  { title: 'Poker', blurb: 'Private cards, shared board. Chips only.' },
  { title: 'Would You Rather', blurb: 'A quick icebreaker between games.' },
];

module.exports = { GAMES, CATALOG, LATER };
