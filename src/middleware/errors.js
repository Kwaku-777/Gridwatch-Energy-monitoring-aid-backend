const config = require('../config');

const notFound = (req, res) => res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
  if (err.message && err.message.startsWith('CORS')) return res.status(403).json({ error: err.message });
  if (err.status) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err.code === '23505') return res.status(409).json({ error: 'That record already exists.' });
  console.error(err);
  res.status(500).json({ error: config.isProd ? 'Internal server error.' : err.message });
}

module.exports = { notFound, errorHandler };
