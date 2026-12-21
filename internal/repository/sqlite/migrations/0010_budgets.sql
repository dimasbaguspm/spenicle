-- budgets: one monthly limit per expense category, versioned by starts_on
CREATE TABLE budgets (
  id           INTEGER PRIMARY KEY,
  ref          TEXT NOT NULL UNIQUE,
  account_ref  TEXT NOT NULL REFERENCES accounts(ref),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency     TEXT NOT NULL,
  starts_on    TEXT NOT NULL,
  archived_at  TEXT,
  created_at   TEXT NOT NULL
);

CREATE UNIQUE INDEX ux_budgets_live ON budgets (account_ref)
  WHERE archived_at IS NULL;
CREATE INDEX ix_budgets_account ON budgets (account_ref, starts_on, id);
