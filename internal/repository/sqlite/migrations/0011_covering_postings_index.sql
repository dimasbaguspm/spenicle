-- covering postings index: balances and running reads stay in the index
DROP INDEX ix_postings_account_ref;
CREATE INDEX ix_postings_account_ref ON postings (account_ref, entry_ref, base_amount_minor);
