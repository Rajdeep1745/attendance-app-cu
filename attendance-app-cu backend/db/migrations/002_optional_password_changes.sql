-- Retain the historical column for compatibility; it no longer controls access.
-- Previously issued account passwords remain unchanged.
UPDATE users SET must_change_password = FALSE WHERE must_change_password = TRUE;
