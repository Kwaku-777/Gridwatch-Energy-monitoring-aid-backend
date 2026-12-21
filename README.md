# GridWatch GH: Backend

## Project Overview
GridWatch GH is a  platform for logging power outages/dumsor in Ghana. This repository is the backend: a Node.js + Express REST API backed by PostgreSQL. It registers and authenticates users, stores outage reports, counts neighbour confirmations, stores bookmarked safety tips, and restricts moderation actions to admins. The website that uses this API is in the frontend repository.

## Live Links & Repositories
- **API (it's on render):** https://gridwatch-energy-monitoring-aid.onrender.com
- **Health check:** https://gridwatch-energy-monitoring-aid.onrender.com/health
- **Backend code:** https://github.com/Kwaku-777/Gridwatch-Energy-monitoring-aid-
- **Frontend site:** https://kwaku-777.github.io/Gridwatch-Energy-monitoring-aid-frontend/
- **Frontend code:** https://github.com/Kwaku-777/Gridwatch-Energy-monitoring-aid-frontend
- **Database(render):** https://dashboard.render.com/web/srv-dcjr3sks728c739b4fd0 (gridwatch_db_5eh7)

## Test Login
| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@gmail.com` | `admin12345` |
| Regular user | `labrat@gmail.com` | `password123` |

The admin placeholder is the only way I've made for a user to gain admin privilege  

## Technologies Used 
- **Runtime / framework:** Node.js, Express 5
- **Database:** PostgreSQL (`pg` connection pool, SSL enabled for remote hosts)
- **Authentication:** JSON Web Tokens (`jsonwebtoken`), passwords hashed with `bcryptjs`
- **Security middleware:** `helmet`, `cors` (origin allow-list), `express-rate-limit`

## Feature Checklist
- ✅ Registration and login
- ✅ Set city/neighborhood, backup setup and edit profile
- ✅ Post power status reports (area, status, estimated duration, notes, timestamp)
- ✅ Search and filter reports by area, status and recency(in hrs)
- ✅ Confirm/upvote reports (one per user, not your own, and only for reports under 48hrs)
- ✅ Reports show as verified when an admin verifies them or 5 users confirm them
- ✅ Tips with category filter, searching ability and bookmarks
- ✅ Area summary of the last 24 hours of reports
- ✅ Admin only actions being protected by a role check on the server
- ✅ Admin can verify, unverify and delete reports
- ✅ Admin can publish, edit and delete advisories
- ✅ Admin metrics are present(total reports, active outage areas, registered users, reports in 24hrs, advisories)

## How Outages Work
- **Active outage areas:** Areas whose latest report in the last 24 hours is an Outage. Several reports from one area count as one area, and an area that later reports that the power returned is no longer considered.

## Security
- The `role` field in a registration request is ignored, so nobody can register as an admin.
- All SQL uses parameterized queries to prevent SQL injection, and all input is validated.

## Installation Instructions
1. **Clone the repository**
   ```
   git clone https://github.com/Kwaku-777/Gridwatch-Energy-monitoring-aid-.git
   cd Gridwatch-Energy-monitoring-aid-
   npm install
   ```
2. **Create your own PostgreSQL database and connect to it in pgAdmin.**
3. **Creating the tables:** in pgAdmin's Query Tool, run `db/schema.sql`. Optionally run `db/seed.sql` for demo users, reports and tips (the demo admin is `admin@gridwatch.gh` / `admin12345`).(Mine was by hand, the schema and seed are the failsafe)
4. **Set up your settings:** copy `.env.example` to `.env` and fill in:
   ```
   DATABASE_URL=postgresql://gridwatch_db_5eh7_user:CDILlQcxK4URpT25SNdTGlpwKF1IupHw@dpg-dcjg5u61egvs73bhcv90-a.ohio-postgres.render.com:5432/gridwatch_db_5eh7?sslmode=require
     JWT_SECRET=veryexhaustedrightnow
      CORS_ORIGINS=http://localhost:5500,http://127.0.0.1:5500
      PORT=3003  
   ```
   For a Render database use its **External** URL when running on your own computer.
5. **Start the server:**
   ```
   npm start
   ```
6. **Check it:** open http://localhost:3003/health. `"database":"up"` should be there.

## AI Accountability & Attribution Log
| AI tool | What it helped with | What I checked or changed |
| :--- | :--- | :--- |
| Claude  | Drafted the Express API structure: routes, controllers, JWT authentication, role check, input validation and parameterized SQL | Ran the API locally and on Render, tested login, registration and admin only abilities, and read through the code to check consistency |
| Claude  | Drafted the skeleton for the PostgreSQL schema and demo data | Built the tables in pgAdmin, fixed the column and table name mismatches, and confirmed new records |
| Claude  | Helped with deployment: Render settings, `DATABASE_URL`, CORS |Set up the Git and Github, connected the Render service to the database using the External URL, confirmed `/health` reports `"database":"up"`, and set `CORS_ORIGINS` for the GitHub Pages site |

**Personal Reflection:** For me the choice I hade a problem with was with the database creation, specifically with the connection to the backend. The hardest part was matching my manually created PostgreSQL tables to the names that was in the code earlier, which ended causing quite a number of errors.I managed to fix it by deleting all the tables and started again after writing the correct thing on a piece of paper. 
