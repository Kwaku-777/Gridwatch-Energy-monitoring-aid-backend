const db = require('../db');
const config = require('../config');
const { HttpError } = require('../utils/http');
const { parseId } = require('../utils/validate');

/**
 * "Active outage area" = an area whose MOST RECENT report in the last 24 hours is an Outage.
 * (So an "Outage" report followed by a "Power On" report in the same area no longer counts.)
 */
exports.metrics = async (_req, res) => {
  const [totals, active] = await Promise.all([
    db.query(`SELECT
        (SELECT COUNT(*) FROM reports)::int                                              AS total_reports,
        (SELECT COUNT(*) FROM users)::int                                                AS total_users,
        (SELECT COUNT(*) FROM tips)::int                                                 AS total_tips,
        (SELECT COUNT(*) FROM reports WHERE reported_at >= NOW() - INTERVAL '24 hours')::int AS reports_24h,
        (SELECT COUNT(*) FROM reports WHERE verified)::int                               AS verified_reports`),
    db.query(`SELECT COUNT(*)::int AS n FROM (
                SELECT DISTINCT ON (LOWER(area)) area, status
                FROM reports WHERE reported_at >= NOW() - INTERVAL '24 hours'
                ORDER BY LOWER(area), reported_at DESC
              ) latest WHERE status = 'Outage'`),
  ]);
  res.json({ ...totals.rows[0], active_outage_areas: active.rows[0].n });
};

exports.listReports = async (req, res) => {
  const params = [];
  let where = '';
  const q = (req.query.q || '').trim();
  if (q) {
    params.push(`%${q.slice(0, 80)}%`);
    where = `WHERE r.area ILIKE $1 OR r.notes ILIKE $1 OR u.name ILIKE $1`;
  }
  const { rows } = await db.query(
    `SELECT r.id, r.area, r.status, r.estimated_duration, r.notes, r.reported_at, r.verified,
            u.name AS reported_by,
            (SELECT COUNT(*) FROM report_upvotes ru WHERE ru.report_id = r.id)::int AS upvote_count
     FROM reports r JOIN users u ON u.id = r.user_id
     ${where} ORDER BY r.reported_at DESC LIMIT 200`,
    params
  );
  res.json({ count: rows.length, community_threshold: config.communityVerifyThreshold, reports: rows });
};

/** Body: { verified: true|false } — defaults to true. */
exports.verifyReport = async (req, res) => {
  const id = parseId(req.params.id);
  const verified = req.body && req.body.verified === false ? false : true;
  const { rows } = await db.query(
    `UPDATE reports SET verified = $1,
        verified_by = CASE WHEN $1 THEN $2::int ELSE NULL END,
        verified_at = CASE WHEN $1 THEN NOW() ELSE NULL END
     WHERE id = $3 RETURNING id, verified`,
    [verified, req.user.id, id]
  );
  if (!rows[0]) throw new HttpError(404, 'Report not found.');
  res.json({ message: verified ? 'Report verified.' : 'Verification removed.', report: rows[0] });
};

exports.deleteReport = async (req, res) => {
  const id = parseId(req.params.id);
  const { rowCount } = await db.query('DELETE FROM reports WHERE id = $1', [id]);
  if (!rowCount) throw new HttpError(404, 'Report not found.');
  res.json({ message: 'Report removed.' });
};
