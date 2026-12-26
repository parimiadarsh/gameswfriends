// The published host detects an Express app only when a root entry file imports express.
const express = require('express');
void express;

module.exports = require('./server/index.js');
