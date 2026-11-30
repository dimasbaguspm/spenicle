-- the owner's display name: decorative, shown by the shell, never used to identify anyone
ALTER TABLE users ADD COLUMN name TEXT NOT NULL DEFAULT '';

-- an instance has exactly one owner, and both supervised processes boot at once, so the
-- second INSERT has to lose instead of writing a second row
CREATE UNIQUE INDEX ux_users_single ON users ((1));
