-- Cloudflare D1 schema for Fishing Master (Cloud Save + Red Boss Leaderboard)
-- Run locally:  wrangler d1 execute fishing-master-db --local --file=schema.sql
-- Run remotely: wrangler d1 execute fishing-master-db --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS cloud_saves (
  user_key     TEXT PRIMARY KEY,          -- "<iss>::<sub>" from verified platform JWT
  username     TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url   TEXT NOT NULL DEFAULT '',
  save_json    TEXT NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS boss_records (
  user_key     TEXT NOT NULL,
  boss_id      TEXT NOT NULL,
  max_weight   REAL NOT NULL,
  catches      INTEGER NOT NULL DEFAULT 1,
  username     TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url   TEXT NOT NULL DEFAULT '',
  updated_at   INTEGER NOT NULL,
  PRIMARY KEY (user_key, boss_id)
);

CREATE INDEX IF NOT EXISTS idx_boss_records_by_boss
  ON boss_records (boss_id, max_weight DESC, updated_at ASC);

CREATE INDEX IF NOT EXISTS idx_boss_records_overall
  ON boss_records (max_weight DESC, updated_at ASC);
