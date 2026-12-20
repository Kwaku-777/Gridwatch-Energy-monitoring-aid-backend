const db = require('../db');
const config = require('../config');
const { HttpError } = require('../utils/http');
const { STATUSES, RECENCY_HOURS, validateReport, parseId } = require('../utils/validate');

/** Common SELECT: report + reporter + upvote count + whether `me` already confirmed it. */
const reportSelect = (meParam) => `
  SELECT r.id, r.user_id, r.area, r.status, r.estimated_duration, r.notes,
         r.reported_at, r.verified, u.name AS reported_by,
         (SELECT COUNT(*) FROM report_upvotes ru WHERE ru.report_id = r.id)::int AS upvote_count,
         EXISTS (SELECT 1 FROM report_upvotes ru WHERE ru.report_id = r.id AND ru.user_id = ${meParam}) AS upvoted_by_me
  FROM reports r JOIN users u ON u.id = r.user_id`;

const shape = (row, me) => ({
  ...row,
  // "Verified" = an admin verified it OR enough neighbours confirmed it
  admin_verified: row.verified,
  verified: row.verified || row.upvote_count >= config.communityVerifyThreshold,
  is_mine: !!me && row.user_id === me.id,
});

exports.list = async (req, res) => {
  const me = req.user;
  const params = [me ? me.id : 0];
  const where = [];

  const area = (req.query.area || '').trim();
  if (area) { params.push(`%${area.slice(0, 80)}%`); where.push(`r.area ILIKE $${params.length}`); }

  const status = (req.query.status || 'all').trim();
  if (status !== 'all') {
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Invalid status filter.');
    params.push(status); where.push(`r.status = $${params.length}`);
  }

  const recency = (req.query.recency || 'all').trim();
  if (recency !== 'all') {
    if (!RECENCY_HOURS[recency]) throw new HttpError(400, 'Invalid recency filter (use 1h, 6h, 24h or all).');
    params.push(RECENCY_HOURS[recency]);
    where.push(`r.reported_at >= NOW() - ($${params.length} * INTERVAL '1 hour')`);
  }

  const sql = `${reportSelect('$1')} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY r.reported_at DESC LIMIT 100`;
  const { rows } = await db.query(sql, params);
  res.json({ count: rows.length, reports: rows.map((r) => shape(r, me)) });
};

exports.create = async (req, res) => {
  const v = validateReport(req.body);
  const { rows } = await db.query(
    `INSERT INTO reports (user_id, area, status, estimated_duration, notes, reported_at)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [req.user.id, v.area, v.status, v.estimated_duration, v.notes, v.reported_at]
  );
  const created = await db.query(`${reportSelect('$1')} WHERE r.id = $2`, [req.user.id, rows[0].id]);
  res.status(201).json({ message: 'Report published.', report: shape(created.rows[0], req.user) });
};

async function upvoteCount(reportId) {
  const { rows } = await db.query('SELECT COUNT(*)::int AS n FROM report_upvotes WHERE report_id = $1', [reportId]);
  return rows[0].n;
}

/** Confirm / upvote a report. One per user per report (DB primary key). */
exports.upvote = async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await db.query('SELECT id, user_id, reported_at FROM reports WHERE id = $1', [id]);
  const report = rows[0];
  if (!report) throw new HttpError(404, 'Report not found.');
  if (report.user_id === req.user.id) throw new HttpError(403, "You can't confirm your own report.");
  const ageHours = (Date.now() - new Date(report.reported_at).getTime()) / 3600000;
  if (ageHours > config.upvoteWindowHours) {
    throw new HttpError(400, `Only reports from the last ${config.upvoteWindowHours} hours can be confirmed.`);
  }
  const ins = await db.query(
    'INSERT INTO report_upvotes (report_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
    [id, req.user.id]
  );
  if (ins.rowCount === 0) throw new HttpError(409, 'You already confirmed this report.');
  res.status(201).json({ message: 'Thanks for confirming!', upvote_count: await upvoteCount(id), upvoted_by_me: true });
};

exports.removeUpvote = async (req, res) => {
  const id = parseId(req.params.id);
  await db.query('DELETE FROM report_upvotes WHERE report_id = $1 AND user_id = $2', [id, req.user.id]);
  res.json({ message: 'Confirmation removed.', upvote_count: await upvoteCount(id), upvoted_by_me: false });
};

/** Summary of the last 24h of reports for one area (powers "Your Area Summary"). */
exports.areaSummary = async (req, res) => {
  const area = (req.query.area || '').trim();
  if (!area) throw new HttpError(400, 'Query parameter "area" is required.');

  const { rows } = await db.query(
    `SELECT r.id, r.status, r.reported_at,
            (SELECT COUNT(*) FROM report_upvotes ru WHERE ru.report_id = r.id)::int AS upvotes
     FROM reports r
     WHERE LOWER(r.area) = LOWER($1) AND r.reported_at >= NOW() - INTERVAL '24 hours'
     ORDER BY r.reported_at DESC`,
    [area]
  );

  const counts = { 'Power On': 0, 'Outage': 0, 'Low Voltage / Fluctuating': 0 };
  rows.forEach((r) => { counts[r.status] += 1; });
  const latest = rows[0] || null;
  res.json({
    area,
    total_reports_24h: rows.length,
    counts,
    total_confirmations: rows.reduce((s, r) => s + r.upvotes, 0),
    latest_status: latest ? latest.status : null,
    last_updated: latest ? latest.reported_at : null,
  });
};
