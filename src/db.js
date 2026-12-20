const { Pool } = require('pg');
const config = require('./config');

function wantsSsl(url, flag) {
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  try {
    const host = new URL(url).hostname;
    return !['localhost', '127.0.0.1', '::1'].includes(host);
  } catch {
    return true;
  }
}

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: wantsSsl(config.databaseUrl, config.dbSsl) ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => console.error('Unexpected PostgreSQL pool error:', err.message));

async function verifyConnection() {
  try {
    await pool.query('SELECT NOW()');
    console.log('Database connection successful.');
    return true;
  } catch (err) {
    console.error('Database connection failed:', err.message);
    return false;
  }
}

module.exports = { pool, query: (text, params) => pool.query(text, params), verifyConnection };
