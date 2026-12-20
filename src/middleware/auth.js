const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');
const { HttpError, asyncHandler } = require('../utils/http');

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

async function loadUser(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Session expired or invalid. Please log in again.');
  }
  // Always re-read the role from the DB so demotions/deletions take effect immediately.
  const { rows } = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [payload.id]);
  if (!rows[0]) throw new HttpError(401, 'Account no longer exists.');
  return rows[0];
}

/** Requires a valid token. */
const authenticate = asyncHandler(async (req, _res, next) => {
  const user = await loadUser(req);
  if (!user) throw new HttpError(401, 'Please log in to continue.');
  req.user = user;
  next();
});

/** Attaches req.user if a valid token is sent; otherwise continues anonymously. */
const optionalAuth = asyncHandler(async (req, _res, next) => {
  req.user = (await loadUser(req)) || null;
  next();
});

/** RBAC guard — use after authenticate. */
const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new HttpError(403, 'You do not have permission to do that.'));
  }
  next();
};

module.exports = { signToken, authenticate, optionalAuth, requireRole };
