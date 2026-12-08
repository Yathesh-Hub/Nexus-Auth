'use strict';
require('dotenv').config();
const app = require('./app');
const { testConnection } = require('./db/pool');

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await testConnection();
    app.listen(PORT, () => {
      console.log(`[server] running on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
    });
  } catch (err) {
    console.error('[server] startup failed:', err.message);
    process.exit(1);
  }
}

start();
