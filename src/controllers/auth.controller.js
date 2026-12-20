const bcrypt = require('bcryptjs');
const db = require('../db');
const { signToken } = require('../middleware/auth');
const { HttpError } = require('../utils/http');
const { validateRegister } = require('../utils/validate');

const PUBLIC_USER = 'id, name, email, role, city, neighborhood, backup_setup, created_at';

exports.register = async (req, res) => {
  const v = validateRegister(req.body);
  const hash = await bcrypt.hash(v.password, 10);
  // role is NEVER taken from the request body: self-registered accounts are always 'user'.
  try {
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password_hash, role, city, neighborhood, backup_setup)
       VALUES ($1,$2,$3,'user',$4,$5,$6) RETURNING ${PUBLIC_USER}`,
      [v.name, v.email, hash, v.city, v.neighborhood, v.backup_setup]
    );
    res.status(201).json({ message: 'Account created.', token: signToken(rows[0]), user: rows[0] });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'An account with that email already exists.');
    throw err;
  }
};

exports.login = async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!email || !password) throw new HttpError(400, 'Email and password are required.');

  const { rows } = await db.query(`SELECT ${PUBLIC_USER}, password_hash FROM users WHERE LOWER(email) = $1`, [email]);
  const row = rows[0];
  const ok = row && (await bcrypt.compare(password, row.password_hash));
  if (!ok) throw new HttpError(401, 'Incorrect email or password.');

  delete row.password_hash;
  res.json({ message: 'Logged in.', token: signToken(row), user: row });
};

exports.me = async (req, res) => {
  const { rows } = await db.query(`SELECT ${PUBLIC_USER} FROM users WHERE id = $1`, [req.user.id]);
  res.json({ user: rows[0] });
};
