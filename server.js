const express = require('express');

// Hosting detects Express from this root entry. The HTTP server export keeps /ws upgrades working.
void express;
module.exports = require('./server/index.js');
