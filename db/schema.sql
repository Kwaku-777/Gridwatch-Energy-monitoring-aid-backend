-- =====================================================================
-- GridWatch GH — PostgreSQL schema
-- Safe to run repeatedly (CREATE ... IF NOT EXISTS). NON-destructive.
-- Run in pgAdmin: Tools > Query Tool > open this file > Execute (F5)
-- or from CLI:   npm run db:init
-- =====================================================================

CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(100)  NOT NULL,
  email          VARCHAR(255)  NOT NULL,
  password_hash  TEXT          NOT NULL,
  role           VARCHAR(10)   NOT NULL DEFAULT 'user'
                 CHECK (role IN ('user', 'admin')),
  city           VARCHAR(80)   NOT NULL DEFAULT '',
  neighborhood   VARCHAR(80)   NOT NULL DEFAULT '',
  backup_setup   VARCHAR(20)   NOT NULL DEFAULT 'None'
                 CHECK (backup_setup IN ('Inverter','Solar','Generator','Power Bank','None')),
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
-- Emails are unique regardless of letter case
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uidx ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS reports (
  id                 SERIAL PRIMARY KEY,
  user_id            INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  area               VARCHAR(80)  NOT NULL,
  status             VARCHAR(30)  NOT NULL
                     CHECK (status IN ('Power On','Outage','Low Voltage / Fluctuating')),
  estimated_duration VARCHAR(100) NOT NULL DEFAULT '',
  notes              TEXT         NOT NULL DEFAULT '',
  reported_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),   -- the "Timestamp" the user supplies
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  verified           BOOLEAN      NOT NULL DEFAULT FALSE,   -- set by an admin
  verified_by        INTEGER      REFERENCES users(id) ON DELETE SET NULL,
  verified_at        TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS reports_area_idx        ON reports (LOWER(area));
CREATE INDEX IF NOT EXISTS reports_reported_at_idx ON reports (reported_at DESC);
CREATE INDEX IF NOT EXISTS reports_status_idx      ON reports (status);

-- One upvote ("Confirm Report") per user per report — enforced by the primary key
CREATE TABLE IF NOT EXISTS report_upvotes (
  report_id  INTEGER     NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  user_id    INTEGER     NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (report_id, user_id)
);

CREATE TABLE IF NOT EXISTS tips (
  id         SERIAL PRIMARY KEY,
  title      VARCHAR(150) NOT NULL,
  category   VARCHAR(30)  NOT NULL
             CHECK (category IN ('Surge Protection','Load Management','Battery Care','Generator Safety')),
  content    TEXT         NOT NULL,
  author_id  INTEGER      REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS tips_category_idx ON tips (category);

CREATE TABLE IF NOT EXISTS tip_bookmarks (
  user_id    INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tip_id     INTEGER     NOT NULL REFERENCES tips(id)  ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, tip_id)
);
