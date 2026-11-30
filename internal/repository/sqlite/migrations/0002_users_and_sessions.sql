CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  ref TEXT NOT NULL UNIQUE,
  password_hash       TEXT NOT NULL,
  password_changed_at TEXT NOT NULL,
  created_at          TEXT NOT NULL
);

CREATE TABLE sessions (
  id INTEGER PRIMARY KEY,
  ref TEXT NOT NULL UNIQUE,
  user_ref        TEXT NOT NULL REFERENCES users(ref),
  credential_hash TEXT NOT NULL UNIQUE,
  user_agent      TEXT,
  ip              TEXT,
  created_at      TEXT NOT NULL,
  last_used_at    TEXT,
  expires_at      TEXT NOT NULL,
  revoked_at      TEXT
);

CREATE INDEX ix_sessions_user ON sessions (user_ref, id);
