-- Resume table migrated from Supabase (uuid PK, data jsonb, subscribed bool,
-- subscribed_date timestamptz) to Cloudflare D1 (SQLite).
CREATE TABLE IF NOT EXISTS "Resume" (
  uuid TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  subscribed INTEGER NOT NULL DEFAULT 0,
  subscribed_date TEXT
);
