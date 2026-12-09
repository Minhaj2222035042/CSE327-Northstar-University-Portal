-- Apply northstar_upgrade.sql first. Existing course rows start available.
-- Course-wide availability controls new enrollment without changing section or academic history.
ALTER TABLE courses ADD COLUMN IF NOT EXISTS is_active TINYINT(1) NOT NULL DEFAULT 1;

-- Accelerate reference checks without imposing a new constraint on historical payments.
ALTER TABLE student_payments ADD INDEX IF NOT EXISTS northstar_student_payment_reference (transaction_reference);

-- Support duplicate salary/honorarium checks for each faculty member and month.
ALTER TABLE faculty_payments ADD INDEX IF NOT EXISTS northstar_faculty_payment_period (faculty_id, payment_month, payment_type);
