const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const { asyncHandler: h } = require('../utils/http');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const auth = require('../controllers/auth.controller');
const user = require('../controllers/user.controller');
const report = require('../controllers/report.controller');
const tip = require('../controllers/tip.controller');
const admin = require('../controllers/admin.controller');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: parseInt(process.env.AUTH_RATE_LIMIT, 10) || 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in a few minutes.' },
});

// ---- Auth ----
router.post('/auth/register', authLimiter, h(auth.register));
router.post('/auth/login', authLimiter, h(auth.login));
router.get('/auth/me', authenticate, h(auth.me));

// ---- Profile ----
router.get('/users/me', authenticate, h(user.getMe));
router.put('/users/me', authenticate, h(user.updateMe));
router.get('/users/me/reports', authenticate, h(user.myReports));
router.get('/users/me/bookmarks', authenticate, h(user.myBookmarks));

// ---- Reports / feed ----
router.get('/reports/summary', h(report.areaSummary));          // must be before /reports/:id
router.get('/reports', optionalAuth, h(report.list));
router.post('/reports', authenticate, h(report.create));
router.post('/reports/:id/upvote', authenticate, h(report.upvote));
router.delete('/reports/:id/upvote', authenticate, h(report.removeUpvote));

// ---- Tips / advisories ----
router.get('/tips', optionalAuth, h(tip.list));
router.post('/tips', authenticate, requireRole('admin'), h(tip.create));
router.put('/tips/:id', authenticate, requireRole('admin'), h(tip.update));
router.delete('/tips/:id', authenticate, requireRole('admin'), h(tip.remove));
router.post('/tips/:id/bookmark', authenticate, h(tip.bookmark));
router.delete('/tips/:id/bookmark', authenticate, h(tip.unbookmark));

// ---- Admin (RBAC: every route requires role = admin) ----
router.use('/admin', authenticate, requireRole('admin'));
router.get('/admin/metrics', h(admin.metrics));
router.get('/admin/reports', h(admin.listReports));
router.patch('/admin/reports/:id/verify', h(admin.verifyReport));
router.delete('/admin/reports/:id', h(admin.deleteReport));

module.exports = router;
