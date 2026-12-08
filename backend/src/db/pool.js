'use strict';
const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL || '';
const isLocalDb = !connectionString || /localhost|127\.0\.0\.1/.test(connectionString);
const useSsl = process.env.DB_SSL === 'true' || (!isLocalDb && process.env.DB_SSL !== 'false');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

pool.on('error', (err) => {
  console.error('[db] unexpected pool error:', err.message);
});

async function testConnection() {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
    console.log('[db] PostgreSQL connected successfully');
  } finally {
    client.release();
  }
}

module.exports = { pool, testConnection };
