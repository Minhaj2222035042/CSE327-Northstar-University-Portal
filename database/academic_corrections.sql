-- Select the Northstar database in phpMyAdmin before importing.
-- MariaDB (XAMPP). Existing grades and attendance are unchanged.
ALTER TABLE draft_grades
  ADD COLUMN IF NOT EXISTS assessment JSON NULL,
  ADD COLUMN IF NOT EXISTS submitted_at DATETIME NULL;
ALTER TABLE published_grades
  ADD COLUMN IF NOT EXISTS reopen_reason VARCHAR(500) NULL,
  ADD COLUMN IF NOT EXISTS reopened_by VARCHAR(20) NULL;
