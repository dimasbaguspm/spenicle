-- which watch brought a mail in, kept as a snapshot of the pattern: a watch edited or removed
-- later must not rewrite the history of what arrived
ALTER TABLE mail_messages ADD COLUMN watch_kind TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_messages ADD COLUMN watch_pattern TEXT NOT NULL DEFAULT '';

CREATE INDEX ix_mail_watch ON mail_messages (watch_pattern);
