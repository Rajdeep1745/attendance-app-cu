-- Session revocation counters are no longer part of authentication.
-- Account passwords and attendance data are not changed.
ALTER TABLE users DROP COLUMN IF EXISTS token_version;
