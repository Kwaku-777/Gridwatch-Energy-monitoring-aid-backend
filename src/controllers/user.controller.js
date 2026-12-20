const db = require('../db');
const { validateProfile } = require('../utils/validate');

const PUBLIC_USER = 'id, name, email, role, city, neighborhood, backup_setup, created_at';

exports.getMe = async (req, res) => {
  const { rows } = await db.query(`SELECT ${PUBLIC_USER} FROM users WHERE id = $1`, [req.user.id]);
  res.json({ user: rows[0] });
};

// Email, role and password are deliberately NOT editable here.
exports.updateMe = async (req, res) => {
  const v = validateProfile(req.body);
  const { rows } = await db.query(
    `UPDATE users SET name=$1, city=$2, neighborhood=$3, backup_setup=$4
     WHERE id=$5 RETURNING ${PUBLIC_USER}`,
    [v.name, v.city, v.neighborhood, v.backup_setup, req.user.id]
  );
  res.json({ message: 'Profile updated.', user: rows[0] });
};

exports.myReports = async (req, res) => {
  const { rows } = await db.query(
    `SELECT r.id, r.area, r.status, r.estimated_duration, r.notes, r.reported_at, r.verified,
            (SELECT COUNT(*) FROM report_upvotes ru WHERE ru.report_id = r.id)::int AS upvote_count
     FROM reports r WHERE r.user_id = $1 ORDER BY r.reported_at DESC`,
    [req.user.id]
  );
  res.json({ count: rows.length, reports: rows });
};

exports.myBookmarks = async (req, res) => {
  const { rows } = await db.query(
    `SELECT t.id, t.title, t.category, t.content, b.created_at AS bookmarked_at
     FROM tip_bookmarks b JOIN tips t ON t.id = b.tip_id
     WHERE b.user_id = $1 ORDER BY b.created_at DESC`,
    [req.user.id]
  );
  res.json({ count: rows.length, tips: rows });
};
