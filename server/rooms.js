const crypto = require('crypto');
const { GAMES, CATALOG, LATER } = require('./games');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const COLORS = ['#e85d4c', '#f0a202', '#2a9d8f', '#3d5a80', '#9b5de5', '#ef476f', '#118ab2', '#06d6a0'];
const ROOM_IDLE_MS = 5 * 60 * 1000;
const MAX_PLAYERS = 16;

const rooms = new Map();

function token() {
  return crypto.randomBytes(16).toString('hex');
}

function makeCode() {
  for (let n = 0; n < 40; n++) {
    let code = '';
    for (let i = 0; i < 5; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
  throw new Error('Could not make a room code.');
}

function cleanName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
}

function cleanColor(color) {
  return COLORS.includes(color) ? color : COLORS[Math.floor(Math.random() * COLORS.length)];
}

function createRoom({ hostName, fromTv } = {}) {
  const code = makeCode();
  const room = {
    code,
    hostToken: token(),
    createdAt: Date.now(),
    lastActive: Date.now(),
    fromTv: !!fromTv,
    players: [],
    sockets: new Map(),
    watchers: new Set(),
    tvSockets: new Set(),
    game: null,
    gameId: null,
    startedAt: 0,
    votes: {},
    closed: false,
  };
  rooms.set(code, room);
  if (hostName) {
    addPlayer(room, { name: hostName, color: COLORS[0], isHost: true });
  }
  return room;
}

function getRoom(code) {
  return rooms.get(String(code || '').toUpperCase()) || null;
}

function touch(room) {
  room.lastActive = Date.now();
}

function addPlayer(room, { name, color, isHost }) {
  if (room.players.length >= MAX_PLAYERS) return { error: 'This room is full.' };
  const clean = cleanName(name);
  if (!clean) return { error: 'Enter your name.' };
  const player = {
    id: 'p' + (room.players.length + 1) + '_' + crypto.randomBytes(3).toString('hex'),
    name: clean,
    color: cleanColor(color),
    token: token(),
    connected: true,
    isHost: !!isHost || !room.players.some((p) => p.isHost && !p.isBot),
    isBot: false,
  };
  if (player.isHost) {
    for (const other of room.players) other.isHost = false;
  }
  room.players.push(player);
  touch(room);
  return { player };
}

function addBot(room) {
  if (room.players.length >= MAX_PLAYERS) return { error: 'This room is full.' };
  const n = room.players.filter((p) => p.isBot).length + 1;
  const player = {
    id: 'bot_' + crypto.randomBytes(3).toString('hex'),
    name: 'Bot ' + n,
    color: COLORS[room.players.length % COLORS.length],
    token: token(),
    connected: true,
    isHost: false,
    isBot: true,
  };
  room.players.push(player);
  touch(room);
  return { player };
}

function findByToken(room, seatToken) {
  return room.players.find((p) => p.token === seatToken) || null;
}

function leader(room) {
  return room.players.find((p) => p.isHost && !p.isBot) || room.players.find((p) => !p.isBot) || null;
}

function seatedFor(room, gameId) {
  const meta = CATALOG.find((g) => g.id === gameId);
  const humans = room.players.filter((p) => p.connected || p.isBot);
  if (!meta) return humans;
  return humans.slice(0, meta.max);
}

function startGame(room, gameId, options) {
  const engine = GAMES[gameId];
  const meta = CATALOG.find((g) => g.id === gameId);
  if (!engine || !meta) return { error: 'Pick a game from the list.' };
  const seated = seatedFor(room, gameId);
  if (seated.length < meta.min) return { error: `${meta.title} needs at least ${meta.min} player${meta.min === 1 ? '' : 's'}.` };
  room.gameId = gameId;
  room.game = engine.start(seated, options || {});
  room.startedAt = Date.now();
  room.votes = {};
  touch(room);
  return { ok: true };
}

function endGame(room) {
  room.game = null;
  room.gameId = null;
  room.startedAt = 0;
  touch(room);
}

function publicPlayers(room) {
  return room.players.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    connected: p.connected,
    isHost: p.isHost,
    isBot: p.isBot,
  }));
}

function roomPublic(room) {
  return {
    code: room.code,
    players: publicPlayers(room),
    leaderId: leader(room) ? leader(room).id : null,
    game: room.gameId
      ? { id: room.gameId, title: (CATALOG.find((g) => g.id === room.gameId) || {}).title, startedAt: room.startedAt, finished: !!(room.game && room.game.finished) }
      : null,
    votes: room.votes,
    games: CATALOG,
    later: LATER,
  };
}

function stateFor(room, playerId, role) {
  const engine = room.gameId ? GAMES[room.gameId] : null;
  let view = null;
  if (engine && room.game) {
    view = role === 'player' && playerId ? engine.playerView(room.game, playerId) : engine.publicView(room.game);
  }
  const you = playerId ? room.players.find((p) => p.id === playerId) : null;
  return {
    type: 'state',
    role,
    room: roomPublic(room),
    you: you ? { id: you.id, name: you.name, color: you.color, isHost: you.isHost, isLeader: leader(room) && leader(room).id === you.id } : null,
    view,
    serverTime: Date.now(),
  };
}

function send(ws, payload) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(payload));
}

function broadcast(room) {
  for (const [playerId, ws] of room.sockets) send(ws, stateFor(room, playerId, 'player'));
  for (const ws of room.tvSockets) send(ws, stateFor(room, null, 'tv'));
  for (const ws of room.watchers) send(ws, stateFor(room, null, 'watch'));
}

function kick(room, playerId) {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { error: 'That player is gone.' };
  if (player.isHost) return { error: 'The host stays in the room.' };
  const ws = room.sockets.get(playerId);
  room.sockets.delete(playerId);
  room.players = room.players.filter((p) => p.id !== playerId);
  if (ws) {
    send(ws, { type: 'kicked' });
    ws.close(4001, 'removed');
  }
  if (room.game && room.game.order) {
    // keep the game going; missing players simply stop acting
  }
  touch(room);
  return { ok: true };
}

function vote(room, playerId, gameId) {
  if (room.gameId) return { error: 'Vote after this game ends.' };
  for (const list of Object.values(room.votes)) {
    const i = list.indexOf(playerId);
    if (i >= 0) list.splice(i, 1);
  }
  if (gameId) {
    if (!CATALOG.some((g) => g.id === gameId)) return { error: 'Unknown game.' };
    room.votes[gameId] = room.votes[gameId] || [];
    room.votes[gameId].push(playerId);
  }
  touch(room);
  return { ok: true };
}

function gameAction(room, playerId, action) {
  if (!room.game || !room.gameId) return { error: 'No game is running.' };
  const engine = GAMES[room.gameId];
  const result = engine.act(room.game, playerId, action || {});
  touch(room);
  return result;
}

function runBots(room) {
  if (!room.game || !room.gameId) return false;
  const engine = GAMES[room.gameId];
  if (!engine.botAct) return false;
  let acted = false;
  for (const player of room.players.filter((p) => p.isBot)) {
    const action = engine.botAct(room.game, player.id);
    if (action) {
      engine.act(room.game, player.id, action);
      acted = true;
    }
  }
  return acted;
}

function tickRooms(now = Date.now()) {
  for (const room of rooms.values()) {
    if (room.game && room.gameId) {
      const engine = GAMES[room.gameId];
      let changed = false;
      if (engine.tick && engine.tick(room.game, now)) changed = true;
      if (runBots(room)) changed = true;
      if (changed) broadcast(room);
    }
    const anyone = room.players.some((p) => p.connected && !p.isBot) || room.tvSockets.size || room.watchers.size;
    if (!anyone && now - room.lastActive > ROOM_IDLE_MS) {
      room.closed = true;
      for (const ws of room.sockets.values()) send(ws, { type: 'room.closed' });
      rooms.delete(room.code);
    }
  }
}

function stats() {
  let players = 0;
  let watchers = 0;
  for (const room of rooms.values()) {
    players += room.players.filter((p) => p.connected && !p.isBot).length;
    watchers += room.watchers.size + room.tvSockets.size;
  }
  return { rooms: rooms.size, players, watchers };
}

module.exports = {
  COLORS,
  rooms,
  createRoom,
  getRoom,
  addPlayer,
  addBot,
  findByToken,
  leader,
  startGame,
  endGame,
  stateFor,
  broadcast,
  send,
  kick,
  vote,
  gameAction,
  tickRooms,
  stats,
  cleanName,
  touch,
};
