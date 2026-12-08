import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.mkdirSync(path.dirname(path.resolve(config.dbPath)), { recursive: true });

export const db = new DatabaseSync(config.dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    username     TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT,
    color        TEXT NOT NULL,
    pin_hash     TEXT,
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS activities (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date        TEXT NOT NULL,             -- YYYY-MM-DD (local)
    start_time  TEXT,                      -- HH:mm (local)
    type        TEXT NOT NULL,             -- run | trail | hike | walk | strength | swim | ride | other
    title       TEXT,
    distance_km REAL NOT NULL DEFAULT 0,
    elevation_m REAL NOT NULL DEFAULT 0,
    duration_s  INTEGER NOT NULL DEFAULT 0, -- total / elapsed time
    moving_s    INTEGER,                    -- moving time if known
    avg_hr      INTEGER,
    notes       TEXT,
    source      TEXT NOT NULL DEFAULT 'manual',
    ext_key     TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, ext_key)
  );
  CREATE INDEX IF NOT EXISTS idx_act_date ON activities(date);
  CREATE INDEX IF NOT EXISTS idx_act_user ON activities(user_id, date);

  CREATE TABLE IF NOT EXISTS kudos (
    activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (activity_id, user_id)
  );
`);

export function tx(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
