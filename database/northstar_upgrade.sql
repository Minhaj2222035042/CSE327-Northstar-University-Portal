-- Northstar additive upgrade for the MariaDB/XAMPP starter schema.
-- Select the target database when invoking the SQL client.
CREATE TABLE IF NOT EXISTS portal_users (
  user_id VARCHAR(20) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('Student','Faculty','Admin') NOT NULL,
  password_salt CHAR(32) NOT NULL,
  password_hash CHAR(128) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS portal_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id VARCHAR(20) NOT NULL,
  expires_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES portal_users(user_id) ON DELETE CASCADE,
  INDEX (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE activity_history
  ADD COLUMN IF NOT EXISTS actor_id VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS target_type VARCHAR(80) NULL,
  ADD COLUMN IF NOT EXISTS target_id VARCHAR(100) NULL;

ALTER TABLE enrollments
  ADD COLUMN IF NOT EXISTS dropped_at DATETIME NULL,
  ADD INDEX IF NOT EXISTS northstar_active_section (section_id, dropped_at);

ALTER TABLE sections ADD COLUMN IF NOT EXISTS semester VARCHAR(40) NULL;

CREATE TABLE IF NOT EXISTS student_invoices (
  invoice_id VARCHAR(40) NOT NULL PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  invoice_description VARCHAR(180) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  invoice_status ENUM('Pending', 'Paid') NOT NULL DEFAULT 'Pending',
  FOREIGN KEY (student_id) REFERENCES students(student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS advisor_rules (
  course_code VARCHAR(20) NOT NULL,
  prerequisite_code VARCHAR(20) NOT NULL,
  reason VARCHAR(250) NOT NULL,
  PRIMARY KEY (course_code, prerequisite_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO advisor_rules (course_code, prerequisite_code, reason)
VALUES
  ('CSE225', 'CSE115', 'Builds foundational algorithm and data structure skills.'),
  ('CSE273', 'CSE173', 'Develops knowledge of automata and formal languages.'),
  ('CSE327', 'CSE225', 'Introduces software development processes and teamwork.'),
  ('CSE331', 'CSE225', 'Builds understanding of computer hardware and architecture.')
ON DUPLICATE KEY UPDATE course_code = advisor_rules.course_code;
