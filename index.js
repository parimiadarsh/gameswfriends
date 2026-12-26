const express = require('express');
const game = require('./server/index.js');

const app = game.app;
const server = game.server || game;

// The host runs this entry when it imports Express and the server listens or is exported.
if (!app || typeof server.listen !== 'function') {
  throw new Error('Games w Friends server failed to load.');
}
void express;

const PORT = Number(process.env.PORT) || 3000;
if (!server.listening) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Games w Friends listening on ${PORT}`);
  });
}

module.exports = server;
