const path = require('path');
const http = require('http');
const express = require('express');
const QRCode = require('qrcode');
const { WebSocketServer } = require('ws');
const roomsApi = require('./rooms');
const store = require('./store');

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

function socketPath(url) {
  return String(url || '').split('?')[0];
}

server.on('upgrade', (req, socket, head) => {
  const pathname = socketPath(req.url);
  if (pathname !== '/ws' && pathname !== '/api/game') {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req);
  });
});

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (_req, res) => {
  res.json({ ok: true, ...roomsApi.stats(), voice: 'stun' });
});

async function hostRoom(req, res) {
  const name = roomsApi.cleanName(req.body && req.body.name);
  if (!name) return res.status(400).json({ ok: false, error: 'Enter your name.' });
  try {
    await withStore(() => {
      const room = roomsApi.createRoom({ hostName: name });
      const host = room.players[0];
      res.json({ ok: true, code: room.code, token: host.token, playerId: host.id, hostToken: room.hostToken });
    });
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ ok: false, error: 'Could not start a room.' });
  }
}

app.post('/api/host/room', hostRoom);
app.post('/api/game', (req, res) => {
  if (req.body && req.body.play) return playHttp(req, res);
  return hostRoom(req, res);
});

async function sendQr(req, res) {
  const text = String(req.query.text || '').slice(0, 200);
  if (!text) return res.status(400).send('Missing text');
  try {
    const svg = await QRCode.toString(text, { type: 'svg', margin: 1, width: 240 });
    res.type('image/svg+xml').send(svg);
  } catch {
    res.status(500).send('QR failed');
  }
}

app.get('/api/qr', sendQr);
app.get('/api/game', (req, res) => {
  if (req.query.text) return sendQr(req, res);
  if (req.query.clientId) return pollHttp(req, res);
  withStore(() => {
    res.json({ ok: true, ...roomsApi.stats(), voice: 'stun' });
  }).catch((error) => {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ ok: false });
  });
});

function page(_req, res) {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
}

app.get(['/', '/host', '/board'], page);
app.get('/watch/:code', page);
app.get('/:code', (req, res, next) => {
  if (!/^[A-Za-z]{5}$/.test(req.params.code)) return next();
  page(req, res);
});

function attach(ws) {
  ws.role = null;
  ws.roomCode = null;
  ws.playerId = null;
}

wss.on('connection', (ws) => {
  attach(ws);
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(String(raw)); } catch { return; }
    withStore(() => handle(ws, msg)).catch((error) => console.error(error));
  });
  ws.on('close', () => {
    withStore(() => leaveSocket(ws)).catch((error) => console.error(error));
  });
});

function leaveSocket(ws) {
  const room = roomsApi.getRoom(ws.roomCode);
  if (!room) return;
  if (ws.role === 'player' && ws.playerId) {
    const player = room.players.find((p) => p.id === ws.playerId);
    if (player && room.sockets.get(player.id) === ws) {
      player.connected = false;
      room.sockets.delete(player.id);
    }
  }
  room.tvSockets.delete(ws);
  room.watchers.delete(ws);
  roomsApi.touch(room);
  roomsApi.broadcast(room);
}

function fail(ws, code, message) {
  roomsApi.send(ws, { type: 'error', code, message });
}

function handle(ws, msg) {
  const type = msg && msg.type;
  if (type === 'host.create') {
    const room = roomsApi.createRoom({ fromTv: true });
    ws.role = 'tv';
    ws.roomCode = room.code;
    ws.hostToken = room.hostToken;
    room.tvSockets.add(ws);
    roomsApi.send(ws, { type: 'host.created', code: room.code, hostToken: room.hostToken });
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'host.resume') {
    const room = roomsApi.getRoom(msg.code);
    if (!room || room.hostToken !== msg.hostToken) return fail(ws, 'no_room', 'That TV room is gone.');
    ws.role = 'tv';
    ws.roomCode = room.code;
    ws.hostToken = room.hostToken;
    room.tvSockets.add(ws);
    roomsApi.send(ws, { type: 'host.resumed', code: room.code, hostToken: room.hostToken });
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'watch.join') {
    const room = roomsApi.getRoom(msg.code);
    if (!room) return fail(ws, 'no_room', 'No room with that code.');
    ws.role = 'watch';
    ws.roomCode = room.code;
    room.watchers.add(ws);
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'player.join') {
    const room = roomsApi.getRoom(msg.code);
    if (!room) return fail(ws, 'no_room', 'No room with that code.');
    const added = roomsApi.addPlayer(room, { name: msg.name, color: msg.color, isHost: msg.hostToken && msg.hostToken === room.hostToken });
    if (added.error) return fail(ws, 'bad_name', added.error);
    bindPlayer(ws, room, added.player);
    roomsApi.send(ws, { type: 'player.joined', code: room.code, token: added.player.token, playerId: added.player.id });
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'player.resume') {
    const room = roomsApi.getRoom(msg.code);
    if (!room) return fail(ws, 'no_room', 'That room has closed.');
    const player = roomsApi.findByToken(room, msg.token);
    if (!player) return fail(ws, 'bad_token', 'Join again with the room code.');
    const existing = room.sockets.get(player.id);
    if (existing && existing !== ws) existing.close(4000, 'replaced');
    bindPlayer(ws, room, player);
    roomsApi.send(ws, { type: 'player.resumed', code: room.code, token: player.token, playerId: player.id });
    roomsApi.broadcast(room);
    return;
  }

  const room = roomsApi.getRoom(ws.roomCode);
  if (!room) return fail(ws, 'no_room', 'Join a room first.');
  const player = ws.playerId ? room.players.find((p) => p.id === ws.playerId) : null;
  const isLeader = player && roomsApi.leader(room) && roomsApi.leader(room).id === player.id;
  const tvHost = ws.role === 'tv' && ws.hostToken && ws.hostToken === room.hostToken;
  const canManagePlayers = isLeader || tvHost;

  if (type === 'player.leave') {
    if (player) {
      player.connected = false;
      room.sockets.delete(player.id);
    }
    ws.roomCode = null;
    ws.playerId = null;
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'player.vote') {
    if (!player) return fail(ws, 'not_player', 'Join the room to vote.');
    const result = roomsApi.vote(room, player.id, msg.game || null);
    if (result.error) return fail(ws, 'vote', result.error);
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'game') {
    if (!player) return fail(ws, 'not_player', 'Join the room to play.');
    const result = roomsApi.gameAction(room, player.id, msg);
    if (result.error) return fail(ws, 'game', result.error);
    if (result.correct === false && result.guess) {
      roomsApi.send(ws, { type: 'guess.miss', text: result.guess });
    }
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'host.start') {
    if (!isLeader) return fail(ws, 'not_leader', 'Only the host can start a game.');
    const result = roomsApi.startGame(room, msg.game, msg.options);
    if (result.error) return fail(ws, 'start', result.error);
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'host.end') {
    if (!isLeader) return fail(ws, 'not_leader', 'Only the host can end the game.');
    roomsApi.endGame(room);
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'host.kick') {
    if (!canManagePlayers) return fail(ws, 'not_leader', 'Only the host can remove a player.');
    const result = roomsApi.kick(room, msg.playerId);
    if (result.error) return fail(ws, 'kick', result.error);
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'host.addBot') {
    if (!canManagePlayers) return fail(ws, 'not_leader', 'Only the host can add a bot.');
    const result = roomsApi.addBot(room);
    if (result.error) return fail(ws, 'bot', result.error);
    roomsApi.broadcast(room);
    return;
  }
  if (type === 'host.removeBot') {
    if (!canManagePlayers) return fail(ws, 'not_leader', 'Only the host can remove a bot.');
    const bot = [...room.players].reverse().find((p) => p.isBot);
    if (bot) room.players = room.players.filter((p) => p.id !== bot.id);
    roomsApi.broadcast(room);
    return;
  }
  if (type && type.startsWith('voice.')) {
    relayVoice(room, ws, msg);
  }
}

function bindPlayer(ws, room, player) {
  ws.role = 'player';
  ws.roomCode = room.code;
  ws.playerId = player.id;
  player.connected = true;
  room.sockets.set(player.id, ws);
  roomsApi.touch(room);
}

const httpClients = new Map();

function httpSocket(id) {
  const existing = httpClients.get(id);
  if (existing) {
    existing.lastSeen = Date.now();
    existing.readyState = 1;
    return existing;
  }
  const ws = {
    id,
    http: true,
    readyState: 1,
    role: null,
    roomCode: null,
    playerId: null,
    hostToken: null,
    out: [],
    lastSeen: Date.now(),
    send(data) {
      try { this.out.push(JSON.parse(String(data))); } catch {}
    },
    close() { this.readyState = 3; },
  };
  httpClients.set(id, ws);
  return ws;
}

function drain(ws) {
  const messages = ws.out.splice(0, ws.out.length);
  return messages;
}

function sweepHttp(now = Date.now()) {
  for (const ws of httpClients.values()) {
    if (now - ws.lastSeen < 90000) continue;
    leaveSocket(ws);
    httpClients.delete(ws.id);
  }
}

function withStore(fn) {
  return store.withStore(httpClients, httpSocket, fn);
}

async function playHttp(req, res) {
  const clientId = String(req.body.clientId || '').slice(0, 80);
  if (!clientId) return res.status(400).json({ ok: false, error: 'Missing client.' });
  try {
    await withStore(() => {
      roomsApi.tickRooms();
      sweepHttp();
      const ws = httpSocket(clientId);
      handle(ws, req.body.message || {});
      res.json({ ok: true, messages: drain(ws) });
    });
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ ok: false, error: 'The game server could not save this room.' });
  }
}

async function pollHttp(req, res) {
  const clientId = String(req.query.clientId || '').slice(0, 80);
  if (!clientId) return res.status(400).json({ ok: false, error: 'Missing client.' });
  try {
    await withStore(() => {
      roomsApi.tickRooms();
      sweepHttp();
      const ws = httpClients.get(clientId);
      if (!ws || !ws.roomCode) return res.json({ ok: true, messages: [] });
      ws.lastSeen = Date.now();
      const room = roomsApi.getRoom(ws.roomCode);
      if (!room) {
        ws.roomCode = null;
        return res.json({ ok: true, messages: [{ type: 'room.closed' }] });
      }
      if (ws.role === 'player' && ws.playerId) {
        const player = room.players.find((p) => p.id === ws.playerId);
        if (player) player.connected = true;
      }
      const messages = drain(ws);
      messages.push(roomsApi.stateFor(room, ws.playerId, ws.role === 'player' ? 'player' : ws.role === 'watch' ? 'watch' : 'tv'));
      res.json({ ok: true, messages });
    });
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ ok: false, error: 'The game server could not read this room.' });
  }
}

function relayVoice(room, ws, msg) {
  if (!ws.playerId) return;
  if (msg.type === 'voice.signal' && msg.to) {
    const target = room.sockets.get(msg.to);
    if (target) roomsApi.send(target, { ...msg, from: ws.playerId });
    return;
  }
  const payload = { ...msg, from: ws.playerId };
  for (const sock of room.sockets.values()) {
    if (sock !== ws) roomsApi.send(sock, payload);
  }
}

if (require.main === module) {
  setInterval(() => {
    withStore(() => {
      roomsApi.tickRooms();
      sweepHttp();
    }).catch((error) => console.error(error));
  }, 500);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Games w Friends listening on ${PORT}`);
  });
}

module.exports = server;
module.exports.app = app;
module.exports.server = server;
