# GridWatch GH — Backend API

**Community Power Outage Log & Backup Planner** · CS3139 Web Technologies · Question 1 (60 marks)
Node.js + Express + PostgreSQL REST API. Frontend repo: `gridwatch-frontend`.

## 1. Project Overview
GridWatch GH helps Ghanaian communities cope with "dumsor": residents log live power status (Power On / Outage / Low Voltage), neighbours confirm reports, everyone can read safety & energy-saving guides, and admins moderate content and see platform metrics.

Stack: Express, `pg` (parameterized SQL only), `bcryptjs` password hashing, JWT auth, role-based access control (`user` / `admin`), `helmet`, rate-limited auth routes, strict CORS allow-list.

```
src/
  server.js            app, CORS, /health
  config.js  db.js     env + SSL-ready pg Pool (pool errors handled)
  routes/index.js      all routes + RBAC wiring
  controllers/         auth, user, report, tip, admin
  middleware/          auth (JWT + requireRole), errors
  utils/               validation, http helpers
db/  schema.sql  seed.sql  reset.sql(destructive)
scripts/ run-sql.js  hash.js  smoke-test.js
```

## 2. Deployment Links
| Part | URL |
|---|---|
| Backend (Render) | `https://YOUR-SERVICE.onrender.com`  ← replace |
| Health check | `https://YOUR-SERVICE.onrender.com/health` |
| Frontend (GitHub Pages) | `https://YOUR-USERNAME.github.io/gridwatch-frontend/`  ← replace |
| Backend repo | `https://github.com/YOUR-USERNAME/gridwatch-backend` |
| Frontend repo | `https://github.com/YOUR-USERNAME/gridwatch-frontend` |

(Render free web services sleep after inactivity — the first request can take ~30 s.)

## 3. Login Details (demo / local testing only)
| Role | Email | Password |
|---|---|---|
| User | `testuser@example.com` | `password123` |
| Admin | `admin@gridwatch.gh` | `admin12345` |

Other seeded users (`kwame@`, `ama@`, `kofi@`, `efua@`, `yaw@example.com`) also use `password123`. **Change or delete these accounts before any real-world use.**

## 4. Feature Checklist (60 marks)
**1. Accounts & Location Profiles (15)**
- [x] Registration & login (bcrypt + JWT), demo accounts seeded
- [x] City / suburb / neighbourhood + preferred backup (Inverter, Solar, Generator, Power Bank, None)
- [x] Edit profile (name, city, neighbourhood, backup); email/role are not editable
- [x] View own submitted reports and bookmarked tips

**2. Outage & Power Status Feed (15)**
- [x] Post report: area, status, estimated duration, notes, timestamp
- [x] Search/filter by area (partial match), status, recency (1h / 6h / 24h / any)

**3. Community Advisories, Tips & Verification (15)**
- [x] Confirm/upvote reports — one per user per report (DB primary key), not your own, only last 48 h; 5 confirmations ⇒ shown as Verified
- [x] Tips (surge protection, load management, battery care, generator safety): search, category filter, bookmark
- [x] Area summary of the last 24 h on the main feed (`GET /api/reports/summary`)

**4. Admin Moderation & Insights (15)**
- [x] Admin-only (backend `requireRole('admin')` + frontend guard)
- [x] Verify / unverify and delete spam reports
- [x] Publish, edit, delete official advisories
- [x] Metrics: total reports, active outage areas, registered users (+ reports 24 h, advisories)

**Deployment:** [x] `/health`, `PORT` binding, SSL-ready DB, CORS, `schema.sql`/`seed.sql` for pgAdmin, `render.yaml`

## 5. API summary
| Method & path | Access |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | public / public / user |
| `GET/PUT /api/users/me`, `GET /api/users/me/reports`, `GET /api/users/me/bookmarks` | user |
| `GET /api/reports?area=&status=&recency=` | public (adds `upvoted_by_me` if logged in) |
| `GET /api/reports/summary?area=` | public |
| `POST /api/reports`, `POST/DELETE /api/reports/:id/upvote` | user |
| `GET /api/tips?q=&category=&bookmarked=` | public |
| `POST/DELETE /api/tips/:id/bookmark` | user |
| `POST /api/tips`, `PUT/DELETE /api/tips/:id` | **admin** |
| `GET /api/admin/metrics`, `GET /api/admin/reports`, `PATCH /api/admin/reports/:id/verify`, `DELETE /api/admin/reports/:id` | **admin** |

Status values: `Power On`, `Outage`, `Low Voltage / Fluctuating`. Tip categories: `Surge Protection`, `Load Management`, `Battery Care`, `Generator Safety`.
"Active outage area" = an area whose most recent report in the last 24 h is an Outage.

## 6. Installation
### 6.1 Create the PostgreSQL database on Render
1. Render dashboard → **New → PostgreSQL** → pick a name and the region nearest you → create.
2. On the database page copy:
   - **Internal Database URL** — for the backend web service on Render (same region, fast, private)
   - **External Database URL** — for pgAdmin and for running the API on your laptop

### 6.2 Connect pgAdmin and run the SQL
1. pgAdmin → right-click **Servers → Register → Server…**
2. *General*: any name. *Connection*: **Host** (e.g. `dpg-xxxx-a.oregon-postgres.render.com`), **Port** `5432`, **Maintenance database** = database name, **Username**, **Password** — all from the External URL.
3. *SSL* tab: **SSL mode = `require`** (external connections cross the public internet).
4. Open the database → **Tools → Query Tool** → open `db/schema.sql` → Execute (F5). Then `db/seed.sql` → Execute.
5. Verify: `SELECT COUNT(*) FROM users;` (8) and `SELECT COUNT(*) FROM tips;` (12).

Notes: both files are idempotent and non-destructive. `db/reset.sql` **drops everything** — never run it on a shared Render DB unless you intend to wipe it. Render may restrict external access by IP (Networking → inbound IP allow-list); if pgAdmin times out, add your current public IP or use the default allow-all. If a password is ever pasted into Git, chat or a screenshot, rotate it in the Render dashboard immediately.

### 6.3 Run the API locally (against Render's DB or a local Postgres)
```bash
git clone <backend-repo> && cd gridwatch-backend
npm install
cp .env.example .env        # .env is gitignored — never commit it
```
Edit `.env`: `DATABASE_URL` = the **External** URL (local) , `JWT_SECRET` = a long random string, `CORS_ORIGINS` includes your frontend origin.
```bash
npm run db:init   # optional, same as pgAdmin step
npm run db:seed
npm start         # http://localhost:3003  → check /health
npm run test:smoke   # 47 end-to-end API checks (API must be running)
```
SSL is automatic for any non-localhost host (`DB_SSL=true|false` overrides). ⚠ Running against the Render DB means local work changes the *shared hosted* data — don't run destructive scripts (`reset.sql`, `db:reset`) there; prefer a separate local Postgres for experiments.

### 6.4 Deploy the API to Render
1. **New → Web Service** → connect the backend GitHub repo. Runtime *Node*, build `npm install`, start `npm start`, health check path `/health` (or use `render.yaml`).
2. Environment variables:
   - `DATABASE_URL` = **Internal** Database URL
   - `JWT_SECRET` = long random string
   - `NODE_ENV` = `production`
   - `CORS_ORIGINS` = `https://YOUR-USERNAME.github.io` (origin only: no path, no trailing slash; comma-separate to add more)
3. Deploy, then open `/health` → `{"status":"ok","database":"up"}`. Render supplies `PORT` automatically.

### 6.5 Frontend (GitHub Pages)
See the frontend README: edit `API_BASE_URL` in `js/api.js`, enable Pages, then put the Pages origin in `CORS_ORIGINS` above.

## 7. Security & Hygiene
- Parameterized SQL everywhere; filters whitelisted; input validated server-side.
- bcrypt hashes; JWT in `Authorization: Bearer`; role is re-read from the DB on every request; `role` in a register body is ignored.
- Admin routes protected by `requireRole('admin')`; CORS allow-list; Helmet; auth rate-limit.
- `.env` is gitignored; only `.env.example` is committed. **Before submitting:** `git log -p | grep -i -E "postgres://|password|secret"` and `git status --ignored` to confirm no secrets were ever committed; if one was, rotate it (history rewrite alone is not enough).
- Used `bcryptjs` (pure JS, same hash format as `bcrypt`) to avoid native build issues on Render.

## 8. AI Accountability & Attribution Log
| AI tool | Task | What I verified / modified myself |
|---|---|---|
| Claude (Anthropic) | Scaffolded Express routes/controllers, schema & seed SQL, frontend JS modules, CSS additions, READMEs | _e.g. read every route; ran `schema.sql`/`seed.sql` in pgAdmin; ran smoke tests; changed ____ _ |
| _add others_ | _e.g. CSS layout ideas_ | _…_ |

**Personal reflection (complete in your own words, 2–3 sentences):**
> _Example prompt: a bug or design choice I resolved myself — e.g. why I decided "verified" means admin-verified OR 5 neighbour confirmations; or how I debugged a CORS error between GitHub Pages and Render (the origin had a trailing slash / included the repo path). What I tried, what fixed it, what I learned._

I am accountable for every line submitted.
