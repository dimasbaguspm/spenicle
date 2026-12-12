-- what a mail says about itself: a human recognises a mail by these, and one search reaches
-- them without opening a sealed envelope per row
ALTER TABLE mail_messages ADD COLUMN subject TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_messages ADD COLUMN from_address TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_messages ADD COLUMN from_name TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_messages ADD COLUMN snippet TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_messages ADD COLUMN body_text TEXT NOT NULL DEFAULT '';

-- set when the retention pass clears the body: the row and its evidence stay, the words go
ALTER TABLE mail_messages ADD COLUMN content_purged_at TEXT;

CREATE INDEX ix_mail_received ON mail_messages (received_at DESC);
CREATE INDEX ix_mail_from ON mail_messages (from_address);
