-- where a payee is: written by the person standing in it, never inferred. Microdegrees as
-- integers, because the ledger keeps no floats and a pair compared once has to compare exactly.
ALTER TABLE payees ADD COLUMN lat_e6 INTEGER;
ALTER TABLE payees ADD COLUMN lng_e6 INTEGER;
