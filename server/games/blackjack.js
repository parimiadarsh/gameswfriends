const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function freshDeck() {
  const deck = [];
  for (const suit of SUITS) for (const rank of RANKS) deck.push({ rank, suit });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cardValue(card) {
  if (card.rank === 'A') return 11;
  if (['K', 'Q', 'J'].includes(card.rank)) return 10;
  return Number(card.rank);
}

function handTotal(cards) {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    total += cardValue(card);
    if (card.rank === 'A') aces += 1;
  }
  while (total > 21 && aces) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function isBlackjack(cards) {
  return cards.length === 2 && handTotal(cards) === 21;
}

function draw(game) {
  if (!game.deck.length) game.deck = freshDeck();
  return game.deck.pop();
}

function start(players) {
  const seats = players.slice(0, 8).map((p) => ({
    id: p.id,
    chips: 100,
    bet: 10,
    cards: [],
    done: false,
    result: '',
  }));
  const game = {
    deck: freshDeck(),
    dealer: [],
    seats,
    turnId: null,
    phase: 'play',
    finished: false,
    hideHole: true,
  };
  deal(game);
  return game;
}

function deal(game) {
  game.dealer = [];
  game.hideHole = true;
  game.phase = 'play';
  for (const seat of game.seats) {
    seat.cards = [];
    seat.done = false;
    seat.result = '';
    if (seat.chips <= 0) {
      seat.done = true;
      seat.result = 'broke';
      continue;
    }
    seat.bet = Math.min(10, seat.chips);
    seat.chips -= seat.bet;
  }
  for (let n = 0; n < 2; n++) {
    for (const seat of game.seats) if (seat.result !== 'broke') seat.cards.push(draw(game));
    game.dealer.push(draw(game));
  }
  for (const seat of game.seats) {
    if (isBlackjack(seat.cards)) {
      seat.done = true;
      seat.result = 'blackjack';
    }
  }
  advance(game);
}

function currentSeat(game) {
  return game.seats.find((s) => s.id === game.turnId) || null;
}

function advance(game) {
  const next = game.seats.find((s) => !s.done);
  if (next) {
    game.turnId = next.id;
    game.phase = 'play';
    return;
  }
  game.turnId = null;
  game.phase = 'dealer';
  game.hideHole = false;
  while (handTotal(game.dealer) < 17) game.dealer.push(draw(game));
  const dealerTotal = handTotal(game.dealer);
  const dealerBj = isBlackjack(game.dealer);
  for (const seat of game.seats) {
    if (seat.result === 'broke') continue;
    const total = handTotal(seat.cards);
    if (seat.result === 'blackjack') {
      if (dealerBj) {
        seat.chips += seat.bet;
        seat.result = 'push';
      } else {
        seat.chips += Math.floor(seat.bet * 2.5);
        seat.result = 'blackjack';
      }
      continue;
    }
    if (total > 21) {
      seat.result = 'bust';
      continue;
    }
    if (dealerBj) {
      seat.result = 'lose';
      continue;
    }
    if (dealerTotal > 21 || total > dealerTotal) {
      seat.chips += seat.bet * 2;
      seat.result = 'win';
    } else if (total === dealerTotal) {
      seat.chips += seat.bet;
      seat.result = 'push';
    } else seat.result = 'lose';
  }
  game.phase = 'done';
  game.finished = true;
}

function publicSeat(seat, reveal) {
  return {
    id: seat.id,
    chips: seat.chips,
    bet: seat.bet,
    cards: seat.cards,
    total: handTotal(seat.cards),
    done: seat.done,
    result: reveal || seat.done ? seat.result : '',
  };
}

function publicView(game) {
  const dealerCards = game.hideHole ? [game.dealer[0], { hidden: true }] : game.dealer;
  return {
    phase: game.phase,
    turnId: game.turnId,
    hideHole: game.hideHole,
    dealer: {
      cards: dealerCards,
      total: game.hideHole ? cardValue(game.dealer[0]) : handTotal(game.dealer),
    },
    seats: game.seats.map((s) => publicSeat(s, !game.hideHole)),
    finished: game.finished,
  };
}

function playerView(game, playerId) {
  const view = publicView(game);
  const seat = game.seats.find((s) => s.id === playerId);
  view.you = seat ? publicSeat(seat, true) : null;
  view.yourTurn = game.turnId === playerId && game.phase === 'play';
  view.canDouble = !!(seat && seat.cards.length === 2 && seat.chips >= seat.bet && view.yourTurn);
  return view;
}

function act(game, playerId, action) {
  if (game.phase === 'done' && action.action === 'again') {
    if (game.seats.every((s) => s.chips <= 0)) return { error: 'Everyone is out of chips.' };
    deal(game);
    game.finished = false;
    return { ok: true };
  }
  if (game.phase !== 'play') return { error: 'Wait for the next hand.' };
  if (game.turnId !== playerId) return { error: 'Wait for your turn.' };
  const seat = currentSeat(game);
  if (!seat) return { error: 'No seat to play.' };
  if (action.action === 'hit') {
    seat.cards.push(draw(game));
    const total = handTotal(seat.cards);
    if (total > 21) {
      seat.done = true;
      seat.result = 'bust';
      advance(game);
    } else if (total === 21) {
      seat.done = true;
      advance(game);
    }
    return { ok: true };
  }
  if (action.action === 'stand') {
    seat.done = true;
    advance(game);
    return { ok: true };
  }
  if (action.action === 'double') {
    if (seat.cards.length !== 2 || seat.chips < seat.bet) return { error: 'Double is only on the first two cards.' };
    seat.chips -= seat.bet;
    seat.bet *= 2;
    seat.cards.push(draw(game));
    seat.done = true;
    if (handTotal(seat.cards) > 21) seat.result = 'bust';
    advance(game);
    return { ok: true };
  }
  return { error: 'Unknown blackjack action.' };
}

function botAct(game, playerId) {
  if (game.turnId !== playerId) return null;
  const seat = game.seats.find((s) => s.id === playerId);
  if (!seat) return null;
  return handTotal(seat.cards) < 17 ? { action: 'hit' } : { action: 'stand' };
}

module.exports = {
  id: 'blackjack',
  title: 'Blackjack',
  minPlayers: 1,
  maxPlayers: 8,
  start,
  publicView,
  playerView,
  act,
  botAct,
  handTotal,
};
