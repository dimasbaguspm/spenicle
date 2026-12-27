CREATE TABLE assistant_conversations (
  id         INTEGER PRIMARY KEY,
  ref        TEXT NOT NULL UNIQUE,
  title      TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE assistant_messages (
  id               INTEGER PRIMARY KEY,
  ref              TEXT NOT NULL UNIQUE,
  conversation_ref TEXT NOT NULL REFERENCES assistant_conversations(ref),
  role             TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content          TEXT NOT NULL,
  created_at       TEXT NOT NULL
);

CREATE INDEX ix_assistant_messages_conversation
  ON assistant_messages (conversation_ref, id);

CREATE TABLE assistant_proposals (
  id               INTEGER PRIMARY KEY,
  ref              TEXT NOT NULL UNIQUE,
  conversation_ref TEXT NOT NULL REFERENCES assistant_conversations(ref),
  kind             TEXT NOT NULL,
  payload          TEXT NOT NULL,
  status           TEXT NOT NULL CHECK (status IN ('pending','applied','rejected')),
  result_ref       TEXT,
  created_at       TEXT NOT NULL,
  decided_at       TEXT
);

CREATE INDEX ix_assistant_proposals_conversation
  ON assistant_proposals (conversation_ref, id);
