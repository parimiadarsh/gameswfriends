# Version 2: party rooms without ads or payments

This version keeps the Version 1 play model and drops commerce.

## Kept

- Browser play. Phone join screen, optional TV board, watch links.
- 5-letter room codes, share links (`/CODE`), QR join, reconnect with a seat token.
- Server-authoritative rooms over one JSON WebSocket. Each phone gets a private `view`; the TV and watchers get the public table.
- Leader controls: pick a game, start, end, kick, add bots where the game allows it.
- Guests vote for the next game; the leader has the final say.
- Optional WebRTC mic chat. The server relays signaling only.
- Rooms close a few minutes after everyone leaves.

## Removed

- Sales pages, checkout, gift offers, packs, upgrades, and price tests.
- Ad pixels, sales video, and purchase attribution.
- Purchase lock. A TV room is playable as soon as it exists.
- Host email OTP tied to a paid receipt. The host enters a name, starts a room, and shares the code.

## First games

- Blackjack
- Chess
- Pictionary
- Guess the Word, with a timer or without one

## Later games

Buzzer Trivia, Four in a Row, Crazy Eights, Quips, team word grids, spectrum clues, hidden location, Who Is It, Sea Battle, Doodle Telephone, Poker, Would You Rather.
