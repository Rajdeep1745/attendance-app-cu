ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

-- Academic combinations are maintained in the database, without a second
-- semester range or a bundled client catalogue overriding that configuration.
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_semester_check;
ALTER TABLE students ADD CONSTRAINT students_semester_check CHECK (semester > 0);
