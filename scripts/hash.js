// Usage: npm run hash -- mypassword   → prints a bcrypt hash for use in seed.sql
const bcrypt = require('bcryptjs');
const pw = process.argv[2];
if (!pw) { console.error('Usage: npm run hash -- <password>'); process.exit(1); }
console.log(bcrypt.hashSync(pw, 10));
