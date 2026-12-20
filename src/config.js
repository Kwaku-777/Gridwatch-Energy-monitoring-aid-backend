require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';

const config = {
  isProd,
  port: parseInt(process.env.PORT, 10) || 3003,
  databaseUrl: process.env.DATABASE_URL,
  // 'true' | 'false' | undefined (auto: SSL on for any non-localhost database)
  dbSsl: process.env.DB_SSL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // Comma-separated list of allowed browser origins (no trailing slash, no path).
  corsOrigins: (process.env.CORS_ORIGINS ||
    'http://localhost:5500,http://127.0.0.1:5500,http://localhost:3000,http://localhost:8080,http://127.0.0.1:8080')
    .split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
  // A report is shown as "Verified" once this many different users confirm it.
  communityVerifyThreshold: parseInt(process.env.COMMUNITY_VERIFY_THRESHOLD, 10) || 5,
  // Only reports newer than this can be confirmed/upvoted.
  upvoteWindowHours: parseInt(process.env.UPVOTE_WINDOW_HOURS, 10) || 48,
};

if (!config.databaseUrl) {
  console.error('FATAL: DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}
if (!config.jwtSecret) {
  if (isProd) {
    console.error('FATAL: JWT_SECRET must be set in production.');
    process.exit(1);
  }
  config.jwtSecret = 'dev-only-insecure-secret-change-me';
  console.warn('WARNING: JWT_SECRET not set — using an insecure dev secret.');
}

module.exports = config;
