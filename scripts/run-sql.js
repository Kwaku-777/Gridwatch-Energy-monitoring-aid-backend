// Usage: node scripts/run-sql.js db/schema.sql [db/seed.sql ...]
// Runs .sql files against DATABASE_URL (same SSL logic as the app).
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');

(async () => {
  const files = process.argv.slice(2);
  if (!files.length) { console.error('Usage: node scripts/run-sql.js <file.sql> [...]'); process.exit(1); }
  try {
    for (const f of files) {
      const sql = fs.readFileSync(path.resolve(f), 'utf8');
      console.log(`Running ${f} ...`);
      await pool.query(sql);
    }
    console.log('Done.');
  } catch (err) {
    console.error('SQL failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
