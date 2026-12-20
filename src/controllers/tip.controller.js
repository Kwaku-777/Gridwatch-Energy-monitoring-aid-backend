const db = require('../db');
const { HttpError } = require('../utils/http');
const { CATEGORIES, validateTip, parseId } = require('../utils/validate');

exports.list = async (req, res) => {
  const me = req.user ? req.user.id : 0;
  const params = [me];
  const where = [];

  const category = (req.query.category || 'all').trim();
  if (category !== 'all') {
    if (!CATEGORIES.includes(category)) throw new HttpError(400, 'Invalid category.');
    params.push(category); where.push(`t.category = $${params.length}`);
  }
  const q = (req.query.q || '').trim();
  if (q) {
    params.push(`%${q.slice(0, 100)}%`);
    where.push(`(t.title ILIKE $${params.length} OR t.content ILIKE $${params.length})`);
  }
  if (req.query.bookmarked === 'true' && req.user) {
    where.push('EXISTS (SELECT 1 FROM tip_bookmarks b2 WHERE b2.tip_id = t.id AND b2.user_id = $1)');
  }

  const { rows } = await db.query(
    `SELECT t.id, t.title, t.category, t.content, t.created_at, t.updated_at,
            EXISTS (SELECT 1 FROM tip_bookmarks b WHERE b.tip_id = t.id AND b.user_id = $1) AS bookmarked
     FROM tips t ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY t.category, t.title`,
    params
  );
  res.json({ count: rows.length, categories: CATEGORIES, tips: rows });
};

// ---- Admin only (enforced by requireRole('admin') in the router) ----
exports.create = async (req, res) => {
  const v = validateTip(req.body);
  const { rows } = await db.query(
    'INSERT INTO tips (title, category, content, author_id) VALUES ($1,$2,$3,$4) RETURNING *',
    [v.title, v.category, v.content, req.user.id]
  );
  res.status(201).json({ message: 'Advisory published.', tip: rows[0] });
};

exports.update = async (req, res) => {
  const id = parseId(req.params.id);
  const v = validateTip(req.body);
  const { rows } = await db.query(
    `UPDATE tips SET title=$1, category=$2, content=$3, updated_at=NOW() WHERE id=$4 RETURNING *`,
    [v.title, v.category, v.content, id]
  );
  if (!rows[0]) throw new HttpError(404, 'Advisory not found.');
  res.json({ message: 'Advisory updated.', tip: rows[0] });
};

exports.remove = async (req, res) => {
  const id = parseId(req.params.id);
  const { rowCount } = await db.query('DELETE FROM tips WHERE id = $1', [id]);
  if (!rowCount) throw new HttpError(404, 'Advisory not found.');
  res.json({ message: 'Advisory deleted.' });
};

// ---- Bookmarks (any logged-in user) ----
exports.bookmark = async (req, res) => {
  const id = parseId(req.params.id);
  const exists = await db.query('SELECT 1 FROM tips WHERE id = $1', [id]);
  if (!exists.rowCount) throw new HttpError(404, 'Tip not found.');
  await db.query('INSERT INTO tip_bookmarks (user_id, tip_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user.id, id]);
  res.status(201).json({ message: 'Bookmarked.', bookmarked: true });
};

exports.unbookmark = async (req, res) => {
  const id = parseId(req.params.id);
  await db.query('DELETE FROM tip_bookmarks WHERE user_id = $1 AND tip_id = $2', [req.user.id, id]);
  res.json({ message: 'Bookmark removed.', bookmarked: false });
};
