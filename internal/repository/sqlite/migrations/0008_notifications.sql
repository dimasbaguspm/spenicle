CREATE TABLE push_subscriptions (
  id              INTEGER PRIMARY KEY,
  ref             TEXT NOT NULL UNIQUE,
  session_ref     TEXT NOT NULL REFERENCES sessions(ref),
  endpoint_hash   TEXT NOT NULL UNIQUE,
  secrets         TEXT NOT NULL,
  created_at      TEXT NOT NULL,
  last_success_at TEXT,
  revoked_at      TEXT
);

CREATE INDEX ix_push_subscriptions_session ON push_subscriptions (session_ref, id);
CREATE INDEX ix_push_subscriptions_live ON push_subscriptions (id) WHERE revoked_at IS NULL;

CREATE TABLE notification_preferences (
  id         INTEGER PRIMARY KEY,
  ref        TEXT NOT NULL UNIQUE,
  kind       TEXT NOT NULL UNIQUE,
  enabled    INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  updated_at TEXT NOT NULL
);

CREATE TABLE notification_outbox (
  id               INTEGER PRIMARY KEY,
  ref              TEXT NOT NULL UNIQUE,
  subscription_ref TEXT NOT NULL REFERENCES push_subscriptions(ref),
  kind             TEXT NOT NULL,
  dedupe_key       TEXT NOT NULL,
  payload          TEXT NOT NULL,
  status           TEXT NOT NULL CHECK (status IN ('queued','sending','sent','failed','expired')),
  attempts         INTEGER NOT NULL DEFAULT 0,
  available_at     TEXT NOT NULL,
  expires_at       TEXT NOT NULL,
  claimed_at       TEXT,
  last_error       TEXT,
  created_at       TEXT NOT NULL,
  finished_at      TEXT
);

CREATE UNIQUE INDEX ux_notification_outbox_dedupe
  ON notification_outbox (dedupe_key, subscription_ref);
CREATE INDEX ix_notification_outbox_due
  ON notification_outbox (status, available_at, id);
