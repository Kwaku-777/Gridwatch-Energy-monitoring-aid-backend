-- =====================================================================
-- !!! DESTRUCTIVE !!!  Drops every GridWatch table and all its data.
-- Never run this against a shared/hosted Render database unless you
-- really mean to wipe it. After running, re-run schema.sql then seed.sql.
-- =====================================================================
DROP TABLE IF EXISTS tip_bookmarks  CASCADE;
DROP TABLE IF EXISTS tips           CASCADE;
DROP TABLE IF EXISTS report_upvotes CASCADE;
DROP TABLE IF EXISTS reports        CASCADE;
DROP TABLE IF EXISTS users          CASCADE;
