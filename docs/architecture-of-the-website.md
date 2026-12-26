# Architecture of the website

**Version 1.** This is the architecture of the website [partyroom.tv](https://www.partyroom.tv) as observed from public pages, headers, client source, and read-only APIs. Server source is not published.

Version 2 of this project (`gameswfriends`) keeps the room and play model below, and leaves out ads, checkout, and purchase locks. See [version-2.md](version-2.md).

## What the product is

Party Room is a phone-and-TV party game shelf run as DBA Party Room (`support@partyroom.tv`). The pitch is that the TV is the table and every phone is a seat.

- The host pays once. At review time the launch price was USD $49, with a $196 list price.
- Guests play free with no account.
- Marketing lists 29 games. The live clients register 30 renderers, including Chess.
- Games are original versions of familiar titles. Terms say they are not licensed by the original publishers.
- Product copy says 1–16 players. Bots fill empty seats in most games.
- An optional TV or laptop board lives at `/board` or `/watch/CODE`.
- Remote play uses built-in mic chat.
- [partyroom.social](https://partyroom.social/) is a separate product with different codes, games, and join flow.

## How a night of play works

1. **Buy.** `/buy` is a sales page aimed at phone ads. Checkout is Whop, embedded on the page.
2. **Host login.** `/host` emails a 6-digit code. The session is an httpOnly cookie. The host starts or resumes one live room.
3. **TV path.** Opening `/board` creates a room and shows a code and QR. Games stay locked until the buyer joins as host.
4. **Guests.** Anyone opens the site, types the 5-letter code (no I or O), a name, and a color. Share links look like `/ABCDE`.
5. **Play.** The leader picks a game. Each phone gets only that player's view. The TV and `/watch/CODE` get the public table.
6. **After.** Guests can vote for the next game. Rooms close a few minutes after everyone leaves.

## Technical architecture

**Hosting.** Apex `partyroom.tv` redirects to `www`. Cloudflare sits in front of a Railway origin.

**Front ends.** Vanilla JS. Phone shell `/bundle/phone.js`, TV shell `/bundle/tv.js`. Each game has a phone renderer, a TV renderer, and shared helpers.

**Realtime.** One JSON WebSocket per screen: `wss://www.partyroom.tv/ws`. Auto-reconnect and a server clock offset keep countdowns aligned.

Representative messages:

- Phone: `player.join`, `player.resume`, `game` actions, `player.vote`
- TV: `host.create`, `host.resume`, `host.start`, `host.end`, `host.addBot`
- Watch: `watch.join`
- Server pushes: `state` (`room` public + `view` private), `games`, `player.joined`

The server is authoritative. Clients render `view` and send actions.

**Voice.** WebRTC peer-to-peer. The server keeps the mic roster and relays offers and ICE. Audio is not recorded. Health reported `voice: "stun"`.

**Accounts and money.**

- Guests: name, color, and a seat token in browser storage
- Hosts: email OTP, purchase checked against Whop
- Ads: Meta pixel on sales, join, and host pages; Clarity and Vidalytics on `/buy`

**Security visible from outside.** Tight CSP, HSTS, microphone allowed for self only. Game pages do not load ad pixels.

## What this record can and cannot see

**Seen:** product flow, payments, auth, room lifecycle, client protocol, hosting, privacy claims.

**Not seen:** server game rules, database, Whop webhooks, email provider, TURN details beyond `stun`.
