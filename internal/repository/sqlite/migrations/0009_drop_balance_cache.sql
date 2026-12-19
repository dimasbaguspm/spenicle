-- balances and running balances are derived from postings on read, not cached on write
DROP TABLE entry_balances;
ALTER TABLE accounts DROP COLUMN balance_through_on;
ALTER TABLE accounts DROP COLUMN balance_dirty;
ALTER TABLE accounts DROP COLUMN balance_minor;
