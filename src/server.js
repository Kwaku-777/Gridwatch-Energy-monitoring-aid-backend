const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const db = require('./db');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errors');

const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy

app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // No Origin header = curl / server-to-server / same-origin: allow.
      if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`CORS: origin ${origin} is not allowed`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '50kb' }));

app.get('/', (_req, res) => res.json({ name: 'GridWatch GH API', status: 'ok', docs: '/health' }));
app.get('/health', async (_req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'up', time: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'down' });
  }
});
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  db.verifyConnection();
  app.listen(config.port, () => console.log(`GridWatch GH API listening on port ${config.port}`));
}

module.exports = app;
