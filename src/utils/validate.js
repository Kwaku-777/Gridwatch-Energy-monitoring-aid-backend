const { HttpError } = require('./http');

const STATUSES = ['Power On', 'Outage', 'Low Voltage / Fluctuating'];
const BACKUPS = ['Inverter', 'Solar', 'Generator', 'Power Bank', 'None'];
const CATEGORIES = ['Surge Protection', 'Load Management', 'Battery Care', 'Generator Safety'];
const RECENCY_HOURS = { '1h': 1, '6h': 6, '24h': 24 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const str = (v) => (typeof v === 'string' ? v.trim() : '');

/** Throws a 400 with a per-field error map if any rule fails. */
function fail(errors) {
  if (Object.keys(errors).length) {
    throw new HttpError(400, Object.values(errors)[0], errors);
  }
}

function validateRegister(body = {}) {
  const e = {};
  const v = {
    name: str(body.name),
    email: str(body.email).toLowerCase(),
    password: typeof body.password === 'string' ? body.password : '',
    city: str(body.city),
    neighborhood: str(body.neighborhood),
    backup_setup: str(body.backup_setup),
  };
  if (v.name.length < 2 || v.name.length > 100) e.name = 'Name must be 2-100 characters.';
  if (!EMAIL_RE.test(v.email) || v.email.length > 255) e.email = 'Enter a valid email address.';
  if (v.password.length < 6 || v.password.length > 100) e.password = 'Password must be 6-100 characters.';
  if (!v.city || v.city.length > 80) e.city = 'City is required (max 80 characters).';
  if (!v.neighborhood || v.neighborhood.length > 80) e.neighborhood = 'Neighborhood is required (max 80 characters).';
  if (!BACKUPS.includes(v.backup_setup)) e.backup_setup = 'Choose a valid backup setup.';
  fail(e);
  return v;
}

function validateProfile(body = {}) {
  const e = {};
  const v = {
    name: str(body.name),
    city: str(body.city),
    neighborhood: str(body.neighborhood),
    backup_setup: str(body.backup_setup),
  };
  if (v.name.length < 2 || v.name.length > 100) e.name = 'Name must be 2-100 characters.';
  if (!v.city || v.city.length > 80) e.city = 'City is required (max 80 characters).';
  if (!v.neighborhood || v.neighborhood.length > 80) e.neighborhood = 'Neighborhood is required (max 80 characters).';
  if (!BACKUPS.includes(v.backup_setup)) e.backup_setup = 'Choose a valid backup setup.';
  fail(e);
  return v;
}

function validateReport(body = {}) {
  const e = {};
  const v = {
    area: str(body.area),
    status: str(body.status),
    estimated_duration: str(body.estimated_duration),
    notes: str(body.notes),
    reported_at: null,
  };
  if (v.area.length < 2 || v.area.length > 80) e.area = 'Area must be 2-80 characters.';
  if (!STATUSES.includes(v.status)) e.status = 'Status must be Power On, Outage or Low Voltage / Fluctuating.';
  if (v.estimated_duration.length > 100) e.estimated_duration = 'Estimated duration is too long (max 100).';
  if (v.notes.length > 1000) e.notes = 'Notes are too long (max 1000 characters).';
  const ts = new Date(body.timestamp || Date.now());
  if (Number.isNaN(ts.getTime())) e.timestamp = 'Invalid timestamp.';
  else if (ts.getTime() > Date.now() + 5 * 60 * 1000) e.timestamp = 'Timestamp cannot be in the future.';
  else if (ts.getTime() < Date.now() - 30 * 24 * 3600 * 1000) e.timestamp = 'Timestamp is too old (max 30 days).';
  else v.reported_at = ts.toISOString();
  fail(e);
  return v;
}

function validateTip(body = {}) {
  const e = {};
  const v = { title: str(body.title), category: str(body.category), content: str(body.content) };
  if (v.title.length < 3 || v.title.length > 150) e.title = 'Title must be 3-150 characters.';
  if (!CATEGORIES.includes(v.category)) e.category = 'Choose a valid category.';
  if (v.content.length < 10 || v.content.length > 5000) e.content = 'Details must be 10-5000 characters.';
  fail(e);
  return v;
}

function parseId(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'Invalid id.');
  return n;
}

module.exports = {
  STATUSES, BACKUPS, CATEGORIES, RECENCY_HOURS,
  validateRegister, validateProfile, validateReport, validateTip, parseId,
};
