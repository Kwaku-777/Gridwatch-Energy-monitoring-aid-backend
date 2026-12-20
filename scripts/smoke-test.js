// End-to-end API smoke test. Start the API first, then:
//   BASE=http://localhost:3003 npm run test:smoke
// Uses the seeded demo accounts, creates a throw-away user, and leaves one extra "smokeNNN@example.com" user behind (delete it in pgAdmin if you like).
const BASE = process.env.BASE || 'http://localhost:3003';
let pass = 0, failN = 0;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { /* empty */ }
  return { status: res.status, data };
}
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { failN++; console.log(`  FAIL ${name} ${extra}`); }
}

(async () => {
  console.log('Health & auth');
  let r = await call('GET', '/health');
  check('GET /health = 200 & db up', r.status === 200 && r.data.database === 'up');

  const email = `smoke${Date.now()}@example.com`;
  r = await call('POST', '/api/auth/register', { body: { name: 'Smoke Tester', email, password: 'secret12', city: 'Accra', neighborhood: 'Madina', backup_setup: 'Solar', role: 'admin' } });
  check('register = 201', r.status === 201, JSON.stringify(r.data));
  check('register ignores role:"admin" (privilege escalation blocked)', r.data.user && r.data.user.role === 'user');
  const userToken = r.data.token;
  r = await call('POST', '/api/auth/register', { body: { name: 'Dup', email, password: 'secret12', city: 'A', neighborhood: 'B', backup_setup: 'None' } });
  check('duplicate email = 409', r.status === 409);
  r = await call('POST', '/api/auth/register', { body: { name: 'X', email: 'bad', password: '1', city: '', neighborhood: '', backup_setup: 'Nuclear' } });
  check('invalid register = 400', r.status === 400);
  r = await call('POST', '/api/auth/login', { body: { email, password: 'wrong' } });
  check('wrong password = 401', r.status === 401);
  r = await call('POST', '/api/auth/login', { body: { email: 'testuser@example.com', password: 'password123' } });
  check('demo user login', r.status === 200 && r.data.user.role === 'user');
  const demoToken = r.data.token;
  r = await call('POST', '/api/auth/login', { body: { email: 'admin@gridwatch.gh', password: 'admin12345' } });
  check('admin login', r.status === 200 && r.data.user.role === 'admin');
  const adminToken = r.data.token;
  r = await call('GET', '/api/auth/me');
  check('/auth/me without token = 401', r.status === 401);

  console.log('Profile');
  r = await call('PUT', '/api/users/me', { token: userToken, body: { name: 'Smoke Renamed', city: 'Kumasi', neighborhood: 'Adum', backup_setup: 'Generator', role: 'admin', email: 'hack@x.com' } });
  check('edit profile', r.status === 200 && r.data.user.city === 'Kumasi' && r.data.user.role === 'user' && r.data.user.email === email);
  r = await call('PUT', '/api/users/me', { token: userToken, body: { name: 'Smoke Renamed', city: 'Accra', neighborhood: 'Madina', backup_setup: 'Solar' } });

  console.log('Feed, filters');
  r = await call('GET', '/api/reports');
  check('list reports (public)', r.status === 200 && r.data.count >= 8);
  const all = r.data.count;
  r = await call('GET', '/api/reports?status=Outage');
  check('filter by status', r.data.reports.length > 0 && r.data.reports.every((x) => x.status === 'Outage'));
  r = await call('GET', '/api/reports?area=legon');
  check('filter by area (partial, case-insens.)', r.data.reports.length > 0 && r.data.reports.every((x) => /legon/i.test(x.area)));
  r = await call('GET', '/api/reports?recency=1h');
  check('filter by recency 1h', r.data.count < all && r.data.reports.every((x) => Date.now() - new Date(x.reported_at) <= 3600e3 + 5000));
  r = await call('GET', '/api/reports?status=Bogus');
  check('bad status filter = 400', r.status === 400);
  r = await call('GET', "/api/reports?area=%27%3B%20DROP%20TABLE%20users%3B--");
  check('SQL-injection string handled safely', r.status === 200 && r.data.count === 0);

  console.log('Posting & upvoting');
  r = await call('POST', '/api/reports', { body: { area: 'Madina', status: 'Outage' } });
  check('post report without login = 401', r.status === 401);
  r = await call('POST', '/api/reports', { token: userToken, body: { area: 'Madina', status: 'Nonsense' } });
  check('invalid status = 400', r.status === 400);
  r = await call('POST', '/api/reports', { token: userToken, body: { area: 'Madina', status: 'Outage', estimated_duration: '2 hours', notes: 'smoke test report', timestamp: new Date(Date.now() - 60000).toISOString() } });
  check('create report = 201', r.status === 201, JSON.stringify(r.data));
  const rid = r.data.report && r.data.report.id;
  r = await call('POST', `/api/reports/${rid}/upvote`, { token: userToken });
  check("can't confirm own report = 403", r.status === 403);
  r = await call('POST', `/api/reports/${rid}/upvote`, { token: demoToken });
  check('upvote = 201, count 1', r.status === 201 && r.data.upvote_count === 1);
  r = await call('POST', `/api/reports/${rid}/upvote`, { token: demoToken });
  check('duplicate upvote = 409', r.status === 409);
  r = await call('GET', '/api/reports?area=Madina', { token: demoToken });
  check('upvoted_by_me flag', r.data.reports.find((x) => x.id === rid).upvoted_by_me === true);
  r = await call('DELETE', `/api/reports/${rid}/upvote`, { token: demoToken });
  check('remove upvote', r.status === 200 && r.data.upvote_count === 0);
  r = await call('GET', '/api/reports/summary?area=East%20Legon');
  check('area summary', r.status === 200 && r.data.total_reports_24h >= 2 && r.data.counts.Outage >= 2);

  console.log('Tips & bookmarks');
  r = await call('GET', '/api/tips');
  check('list tips', r.status === 200 && r.data.count >= 12);
  r = await call('GET', '/api/tips?category=Battery%20Care');
  check('filter tips by category', r.data.tips.length >= 3 && r.data.tips.every((t) => t.category === 'Battery Care'));
  r = await call('GET', '/api/tips?q=inverter');
  check('search tips', r.data.tips.length >= 1);
  const tipId = r.data.tips[0].id;
  r = await call('POST', `/api/tips/${tipId}/bookmark`, { token: userToken });
  check('bookmark tip', r.status === 201);
  r = await call('GET', '/api/users/me/bookmarks', { token: userToken });
  check('bookmarks list on profile', r.data.count === 1);
  r = await call('DELETE', `/api/tips/${tipId}/bookmark`, { token: userToken });
  check('remove bookmark', r.status === 200);
  r = await call('GET', '/api/users/me/reports', { token: userToken });
  check('my reports', r.data.count === 1);

  console.log('RBAC');
  r = await call('GET', '/api/admin/metrics', { token: userToken });
  check('user → admin metrics = 403', r.status === 403);
  r = await call('GET', '/api/admin/metrics');
  check('anon → admin metrics = 401', r.status === 401);
  r = await call('POST', '/api/tips', { token: userToken, body: { title: 'x', category: 'Battery Care', content: 'y'.repeat(20) } });
  check('user → publish tip = 403', r.status === 403);
  r = await call('DELETE', `/api/admin/reports/${rid}`, { token: userToken });
  check('user → delete report = 403', r.status === 403);
  r = await call('PATCH', `/api/admin/reports/${rid}/verify`, { token: userToken });
  check('user → verify report = 403', r.status === 403);

  console.log('Admin');
  r = await call('GET', '/api/admin/metrics', { token: adminToken });
  check('metrics (reports, active areas, users)', r.status === 200 && r.data.total_reports >= 9 && r.data.total_users >= 9 && r.data.active_outage_areas >= 1, JSON.stringify(r.data));
  const before = r.data;
  r = await call('GET', '/api/admin/reports', { token: adminToken });
  check('admin lists all reports', r.status === 200 && r.data.count >= 9);
  r = await call('PATCH', `/api/admin/reports/${rid}/verify`, { token: adminToken, body: {} });
  check('admin verifies report', r.status === 200 && r.data.report.verified === true);
  r = await call('GET', '/api/reports?area=Madina');
  check('verified shows in feed', r.data.reports.find((x) => x.id === rid).verified === true);
  r = await call('POST', '/api/tips', { token: adminToken, body: { title: 'Smoke Advisory', category: 'Generator Safety', content: 'Keep generators outdoors, always.' } });
  check('admin publishes advisory', r.status === 201);
  const newTip = r.data.tip.id;
  r = await call('PUT', `/api/tips/${newTip}`, { token: adminToken, body: { title: 'Smoke Advisory (edited)', category: 'Battery Care', content: 'Edited content for the advisory.' } });
  check('admin edits advisory', r.status === 200 && r.data.tip.title.includes('edited') && r.data.tip.category === 'Battery Care');
  r = await call('DELETE', `/api/tips/${newTip}`, { token: adminToken });
  check('admin deletes advisory', r.status === 200);
  r = await call('DELETE', `/api/admin/reports/${rid}`, { token: adminToken });
  check('admin deletes report', r.status === 200);
  r = await call('GET', '/api/admin/metrics', { token: adminToken });
  check('metrics updated after delete', r.data.total_reports === before.total_reports - 1);
  r = await call('DELETE', `/api/admin/reports/${rid}`, { token: adminToken });
  check('delete missing report = 404', r.status === 404);

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
