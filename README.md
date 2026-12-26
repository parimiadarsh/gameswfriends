# Games w Friends

Host a room, share a 5-letter code, and play together on phones. An optional TV page shows the shared table.

This is Version 2: the party-room play model, with no ads and no payments. Version 1, the architecture of partyroom.tv, is in [docs/architecture-of-the-website.md](docs/architecture-of-the-website.md).

## Play

```bash
npm install
npm start
```

Open [http://localhost:3000/host](http://localhost:3000/host) to start a room. Friends join at `/` with the code. Open `/board` on a TV or laptop for the table.

## Games now

- Blackjack
- Chess
- Pictionary
- Guess the Word, with a timer or without one. This game is at a decent stage, at least for single player with a bot.

## Later

Buzzer Trivia, Four in a Row, Crazy Eights, Quips, team word grids, spectrum clues, hidden location, Who Is It, Sea Battle, Doodle Telephone, Poker, Would You Rather.

## Test

```bash
npm test
```
