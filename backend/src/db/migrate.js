'use strict';
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('./pool');

async function runMigration() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const migration = fs.readFileSync(schemaPath, 'utf8');
  const client = await pool.connect();
  try {
    console.log('[migrate] running schema.sql migration...');
    await client.query(migration);
    console.log('[migrate] done');
  } catch (err) {
    console.error('[migrate] failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();
