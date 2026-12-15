-- free-form metadata for accounts, categories and payees: the web app keeps its appearance
-- block here and a future client may keep its own
ALTER TABLE accounts ADD COLUMN metadata TEXT NOT NULL DEFAULT '';
ALTER TABLE payees ADD COLUMN metadata TEXT NOT NULL DEFAULT '';
