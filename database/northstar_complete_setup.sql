-- Northstar University Portal: COMPLETE XAMPP / MariaDB setup
-- Combines the starter schema, the project's additive upgrade, and demo portal accounts.
-- Target database: northstar_portal_db
--
-- SAFETY:
-- 1. Back up northstar_portal_db before importing into an existing installation.
-- 2. This script uses CREATE IF NOT EXISTS / INSERT IGNORE / additive ALTERs.
-- 3. It does not DROP tables or delete existing rows.
-- 4. Intended for the Northstar starter schema and XAMPP MariaDB.
--
-- Import this one file from phpMyAdmin. It creates/selects northstar_portal_db.

-- Northstar University Portal - XAMPP / MariaDB starter database
-- SAFE VERSION: creates a separate database named northstar_portal_db.
-- It does NOT drop or overwrite the existing northstar_university database.
-- Demo records below are fictional.

CREATE DATABASE IF NOT EXISTS northstar_portal_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE northstar_portal_db;

CREATE TABLE IF NOT EXISTS students (
  student_id VARCHAR(20) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) UNIQUE,
  phone VARCHAR(30),
  department VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS faculty (
  faculty_id VARCHAR(20) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) UNIQUE,
  phone VARCHAR(30),
  department VARCHAR(100),
  designation VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS courses (
  course_code VARCHAR(20) PRIMARY KEY,
  course_title VARCHAR(180) NOT NULL,
  credits DECIMAL(3,1),
  CHECK (credits IS NULL OR credits > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sections (
  section_id VARCHAR(40) PRIMARY KEY,
  course_code VARCHAR(20) NOT NULL,
  section_number VARCHAR(10) NOT NULL,
  faculty_id VARCHAR(20) NULL,
  capacity INT NOT NULL DEFAULT 30,
  schedule_text VARCHAR(150),
  room VARCHAR(50),
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_course_section (course_code, section_number),
  CONSTRAINT fk_sections_course FOREIGN KEY (course_code)
    REFERENCES courses(course_code) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_sections_faculty FOREIGN KEY (faculty_id)
    REFERENCES faculty(faculty_id) ON UPDATE CASCADE ON DELETE SET NULL,
  CHECK (capacity > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS enrollments (
  enrollment_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  section_id VARCHAR(40) NOT NULL,
  enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_student_section (student_id, section_id),
  CONSTRAINT fk_enrollment_student FOREIGN KEY (student_id)
    REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_enrollment_section FOREIGN KEY (section_id)
    REFERENCES sections(section_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS attendance_sessions (
  attendance_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  section_id VARCHAR(40) NOT NULL,
  session_date DATE NOT NULL,
  UNIQUE KEY uq_section_date (section_id, session_date),
  CONSTRAINT fk_attendance_section FOREIGN KEY (section_id)
    REFERENCES sections(section_id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS attendance_marks (
  mark_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attendance_id BIGINT UNSIGNED NOT NULL,
  student_id VARCHAR(20) NOT NULL,
  attendance_status ENUM('Present','Late','Absent') NOT NULL,
  UNIQUE KEY uq_session_student (attendance_id, student_id),
  CONSTRAINT fk_mark_session FOREIGN KEY (attendance_id)
    REFERENCES attendance_sessions(attendance_id) ON DELETE CASCADE,
  CONSTRAINT fk_mark_student FOREIGN KEY (student_id)
    REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS draft_grades (
  draft_grade_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  section_id VARCHAR(40) NOT NULL,
  student_id VARCHAR(20) NOT NULL,
  grade ENUM('A','A-','B+','B','B-','C+','C','C-','D+','D','F') NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_draft_section_student (section_id, student_id),
  CONSTRAINT fk_draft_section FOREIGN KEY (section_id)
    REFERENCES sections(section_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_draft_student FOREIGN KEY (student_id)
    REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS published_grades (
  published_grade_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  section_id VARCHAR(40) NOT NULL,
  student_id VARCHAR(20) NOT NULL,
  grade ENUM('A','A-','B+','B','B-','C+','C','C-','D+','D','F') NOT NULL,
  semester VARCHAR(40) DEFAULT 'Fall 2026',
  published_at DATETIME NOT NULL,
  UNIQUE KEY uq_published_section_student (section_id, student_id),
  CONSTRAINT fk_published_section FOREIGN KEY (section_id)
    REFERENCES sections(section_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_published_student FOREIGN KEY (student_id)
    REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_payments (
  payment_id VARCHAR(40) PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_date DATE NOT NULL,
  transaction_reference VARCHAR(100),
  payment_status ENUM('Pending','Verified','Rejected') NOT NULL DEFAULT 'Pending',
  review_note TEXT,
  reviewed_by VARCHAR(120),
  reviewed_at DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_student_payment_student FOREIGN KEY (student_id)
    REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CHECK (amount >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS faculty_payments (
  faculty_payment_id VARCHAR(40) PRIMARY KEY,
  faculty_id VARCHAR(20) NOT NULL,
  payment_month CHAR(7) NOT NULL,
  payment_type ENUM('Salary','Honorarium') NOT NULL,
  basic_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  allowance DECIMAL(12,2) NOT NULL DEFAULT 0,
  deduction DECIMAL(12,2) NOT NULL DEFAULT 0,
  payment_date DATE NULL,
  payment_method VARCHAR(60),
  transaction_reference VARCHAR(100),
  payment_status ENUM('Pending','Paid') NOT NULL DEFAULT 'Pending',
  CONSTRAINT fk_faculty_payment_faculty FOREIGN KEY (faculty_id)
    REFERENCES faculty(faculty_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CHECK (basic_amount >= 0 AND allowance >= 0 AND deduction >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS activity_history (
  activity_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  source ENUM('Admin','Faculty','Student','System') NOT NULL,
  actor_name VARCHAR(120),
  section_id VARCHAR(40) NULL,
  activity_type VARCHAR(150) NOT NULL,
  change_details JSON NULL,
  activity_timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_activity_section FOREIGN KEY (section_id)
    REFERENCES sections(section_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- Fictional demo data. INSERT IGNORE avoids duplicate-key errors on reruns.
INSERT IGNORE INTO students (student_id, full_name) VALUES
('2026001','Demo Student'),
('2026002','Student Two'),
('2026003','Student Three'),
('2026004','Student Four');

INSERT IGNORE INTO faculty (faculty_id, full_name) VALUES
('F001','Demo Faculty'),
('F002','Demo Faculty Two'),
('F003','Demo Faculty Three');

INSERT IGNORE INTO courses (course_code, course_title, credits) VALUES
('CSE327','Software Engineering',3),
('CSE331','Computer Organization and Architecture',3);

INSERT IGNORE INTO sections
(section_id, course_code, section_number, faculty_id, capacity, schedule_text, room, is_active)
VALUES
('CSE327-1','CSE327','1','F001',30,'Sun / Tue 10:00-11:30','NAC 401',1),
('CSE331-2','CSE331','2','F001',30,'Mon / Wed 13:00-14:30','SAC 302',1);

INSERT IGNORE INTO enrollments (student_id, section_id) VALUES
('2026001','CSE327-1'),
('2026002','CSE327-1'),
('2026003','CSE327-1'),
('2026004','CSE327-1'),
('2026001','CSE331-2'),
('2026002','CSE331-2'),
('2026003','CSE331-2');

INSERT IGNORE INTO student_payments
(payment_id, student_id, amount, payment_date, transaction_reference, payment_status)
VALUES
('PAY-101','2026001',20000.00,'2026-11-25','DEMO-TXN-101','Pending'),
('PAY-102','2026002',15000.00,'2026-11-24','DEMO-TXN-102','Pending'),
('PAY-103','2026003',25000.00,'2026-11-23','DEMO-TXN-103','Verified');

INSERT IGNORE INTO faculty_payments
(faculty_payment_id, faculty_id, payment_month, payment_type,
 basic_amount, allowance, deduction, payment_date, payment_method,
 transaction_reference, payment_status)
VALUES
('SAL-202611','F001','2026-11','Salary',60000,10000,2500,NULL,'Bank transfer',NULL,'Pending'),
('HON-202610','F001','2026-10','Honorarium',8000,0,0,'2026-11-05','Bank transfer','DEMO-HON-1001','Paid'),
('SAL-202610','F001','2026-10','Salary',60000,10000,2500,'2026-10-29','Bank transfer','DEMO-SAL-1001','Paid');

CREATE OR REPLACE VIEW v_section_enrollment AS
SELECT
  s.section_id, c.course_code, c.course_title, s.section_number,
  s.capacity, COUNT(e.enrollment_id) AS enrolled_count,
  GREATEST(s.capacity - COUNT(e.enrollment_id), 0) AS available_seats,
  f.full_name AS faculty_name, s.schedule_text, s.room, s.is_active
FROM sections s
JOIN courses c ON c.course_code = s.course_code
LEFT JOIN faculty f ON f.faculty_id = s.faculty_id
LEFT JOIN enrollments e ON e.section_id = s.section_id
GROUP BY s.section_id, c.course_code, c.course_title, s.section_number,
         s.capacity, f.full_name, s.schedule_text, s.room, s.is_active;

-- Verify sample rows and section capacity.
SELECT 'students' AS table_name, COUNT(*) AS row_count FROM students
UNION ALL SELECT 'faculty', COUNT(*) FROM faculty
UNION ALL SELECT 'courses', COUNT(*) FROM courses
UNION ALL SELECT 'sections', COUNT(*) FROM sections
UNION ALL SELECT 'enrollments', COUNT(*) FROM enrollments;

SELECT * FROM v_section_enrollment;

-- ---------------------------------------------------------------------------
-- ADDITIVE UPGRADE: authentication, active enrollment, invoices and advising
-- This is the fuller migration bundled with the supplied project ZIP.
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- DEMO PORTAL LOGIN ACCOUNTS
-- Existing user IDs are not overwritten.
-- ---------------------------------------------------------------------------

START TRANSACTION;
INSERT INTO portal_users (user_id,full_name,role,password_salt,password_hash) VALUES ('2026001','Demo Student','Student','f9377cd18533c57b3a7c73b5bfadacea','54c39cb6de276fd7f255fb40eabf39380b71ba5e5443358b30ba3235accac74ad275168908ae0d4c5bb371273eb092b03b80658a0feeb530f03e2c678f019983') ON DUPLICATE KEY UPDATE user_id=portal_users.user_id;
INSERT INTO portal_users (user_id,full_name,role,password_salt,password_hash) VALUES ('F001','Demo Faculty','Faculty','ee730a39c9e0a0363f00b9f302eeb84f','4d0735dba94ddb0e44ba4311777b4c0fc3b8958207838cbf79905f7ac6f79ffd2b049d26ddb1355de71cb2e84b3003ca284cf7eaa2142dce328ded5b001485db') ON DUPLICATE KEY UPDATE user_id=portal_users.user_id;
INSERT INTO portal_users (user_id,full_name,role,password_salt,password_hash) VALUES ('A001','Demo Admin','Admin','fef0720d2d3f325a0a8e8b9c6b9c4db1','4bc08339aed0d99f9431570f47c41cfb7cd013e6a1711f40375499ce0b06f028906e81c2e6fda3f46f5d748d08befdb32041578661b5c7a6cea7d1c1e28b80da') ON DUPLICATE KEY UPDATE user_id=portal_users.user_id;
COMMIT;
SELECT user_id, full_name, role, is_active FROM portal_users;

-- ---------------------------------------------------------------------------
-- Refresh section availability so dropped enrollments no longer consume seats.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW v_section_enrollment AS
SELECT
  s.section_id,
  c.course_code,
  c.course_title,
  s.section_number,
  s.capacity,
  COUNT(e.enrollment_id) AS enrolled_count,
  GREATEST(s.capacity - COUNT(e.enrollment_id), 0) AS available_seats,
  f.full_name AS faculty_name,
  s.schedule_text,
  s.room,
  s.is_active
FROM sections s
JOIN courses c ON c.course_code = s.course_code
LEFT JOIN faculty f ON f.faculty_id = s.faculty_id
LEFT JOIN enrollments e
  ON e.section_id = s.section_id
 AND e.dropped_at IS NULL
GROUP BY
  s.section_id,
  c.course_code,
  c.course_title,
  s.section_number,
  s.capacity,
  f.full_name,
  s.schedule_text,
  s.room,
  s.is_active;

-- Final verification
SELECT 'students' AS table_name, COUNT(*) AS row_count FROM students
UNION ALL SELECT 'faculty', COUNT(*) FROM faculty
UNION ALL SELECT 'courses', COUNT(*) FROM courses
UNION ALL SELECT 'sections', COUNT(*) FROM sections
UNION ALL SELECT 'enrollments', COUNT(*) FROM enrollments
UNION ALL SELECT 'portal_users', COUNT(*) FROM portal_users
UNION ALL SELECT 'student_invoices', COUNT(*) FROM student_invoices
UNION ALL SELECT 'advisor_rules', COUNT(*) FROM advisor_rules;

SELECT user_id, full_name, role, is_active FROM portal_users;
SELECT * FROM v_section_enrollment;
