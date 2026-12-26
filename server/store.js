const { withTransaction } = require('./db');
const roomsApi = require('./rooms');

const LOCK = 7272742;
let chain = Promise.resolve();

function asObject(value) {
  if (!value) return null;
  if (typeof value === 'string') return JSON.parse(value);
  return value;
}

function packRoom(room) {
  return {
    code: room.code,
    hostToken: room.hostToken,
    createdAt: room.createdAt,
    lastActive: room.lastActive,
    fromTv: !!room.fromTv,
    players: room.players,
    game: room.game,
    gameId: room.gameId,
    startedAt: room.startedAt,
    votes: room.votes || {},
    closed: !!room.closed,
  };
}

function applyRoom(room, data) {
  room.hostToken = data.hostToken;
  room.createdAt = data.createdAt;
  room.lastActive = data.lastActive;
  room.fromTv = !!data.fromTv;
  room.players = Array.isArray(data.players) ? data.players : [];
  room.game = data.game || null;
  room.gameId = data.gameId || null;
  room.startedAt = data.startedAt || 0;
  room.votes = data.votes || {};
  room.closed = !!data.closed;
  return room;
}

function blankRoom(data) {
  return applyRoom({
    code: data.code,
    sockets: new Map(),
    watchers: new Set(),
    tvSockets: new Set(),
  }, data);
}

async function load(query, httpClients, makeClient) {
  const roomRows = await query('select code, data from rooms');
  const seen = new Set();
  for (const row of roomRows) {
    const data = asObject(row.data);
    if (!data || !data.code) continue;
    seen.add(data.code);
    const existing = roomsApi.rooms.get(data.code);
    if (existing) applyRoom(existing, data);
    else roomsApi.rooms.set(data.code, blankRoom(data));
  }
  for (const code of [...roomsApi.rooms.keys()]) {
    if (!seen.has(code)) roomsApi.rooms.delete(code);
  }

  const clientRows = await query('select id, data from http_clients');
  const clientIds = new Set();
  for (const row of clientRows) {
    const data = asObject(row.data);
    if (!data || !data.id) continue;
    clientIds.add(data.id);
    const ws = httpClients.get(data.id) || makeClient(data.id);
    ws.role = data.role || null;
    ws.roomCode = data.roomCode || null;
    ws.playerId = data.playerId || null;
    ws.hostToken = data.hostToken || null;
    ws.lastSeen = data.lastSeen || Date.now();
    ws.readyState = 1;
  }
  for (const id of [...httpClients.keys()]) {
    if (!clientIds.has(id)) httpClients.delete(id);
  }
  rebindHttp(httpClients);
}

function rebindHttp(httpClients) {
  for (const room of roomsApi.rooms.values()) {
    for (const ws of [...room.tvSockets]) if (ws.http) room.tvSockets.delete(ws);
    for (const ws of [...room.watchers]) if (ws.http) room.watchers.delete(ws);
    for (const [id, ws] of [...room.sockets]) if (ws.http) room.sockets.delete(id);
  }
  for (const ws of httpClients.values()) {
    const room = ws.roomCode ? roomsApi.rooms.get(ws.roomCode) : null;
    if (!room) continue;
    if (ws.role === 'player' && ws.playerId) room.sockets.set(ws.playerId, ws);
    if (ws.role === 'tv') room.tvSockets.add(ws);
    if (ws.role === 'watch') room.watchers.add(ws);
  }
}

async function save(query, httpClients) {
  const codes = [];
  for (const room of roomsApi.rooms.values()) {
    codes.push(room.code);
    await query(
      `insert into rooms (code, data, updated_at) values ($1, $2::jsonb, now())
       on conflict (code) do update set data = excluded.data, updated_at = now()`,
      [room.code, JSON.stringify(packRoom(room))],
    );
  }
  if (codes.length) await query('delete from rooms where not (code = any($1::text[]))', [codes]);
  else await query('delete from rooms');

  const ids = [];
  for (const ws of httpClients.values()) {
    ids.push(ws.id);
    await query(
      `insert into http_clients (id, data, updated_at) values ($1, $2::jsonb, now())
       on conflict (id) do update set data = excluded.data, updated_at = now()`,
      [ws.id, JSON.stringify({
        id: ws.id,
        role: ws.role,
        roomCode: ws.roomCode,
        playerId: ws.playerId,
        hostToken: ws.hostToken || null,
        lastSeen: ws.lastSeen,
      })],
    );
  }
  if (ids.length) await query('delete from http_clients where not (id = any($1::text[]))', [ids]);
  else await query('delete from http_clients');
}

function withStore(httpClients, makeClient, fn) {
  const run = chain.then(() => withTransaction(async (query) => {
    await query('select pg_advisory_xact_lock($1)', [LOCK]);
    await load(query, httpClients, makeClient);
    const result = await fn();
    await save(query, httpClients);
    return result;
  }));
  chain = run.catch(() => {});
  return run;
}

module.exports = { withStore };
