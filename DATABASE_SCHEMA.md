# Northstar database schema

Verified against `northstar_portal_db` on XAMPP MariaDB 10.4.32. Dates, financial inputs and the letter scale use the existing schema and project rules.

| Table | Identity and relationships | Important storage and constraints |
| --- | --- | --- |
| `students` | `student_id VARCHAR(20)` primary key | Name, email and phone, department, creation time. Email is unique within Students. |
| `faculty` | `faculty_id VARCHAR(20)` primary key | Name, email and phone, department, designation, creation time. Email is unique within Faculty. |
| `courses` | `course_code VARCHAR(20)` primary key | Title and nullable `DECIMAL(3,1)` credits. Phase 2 adds `is_active` with default 1. |
| `sections` | `section_id VARCHAR(40)` primary key. Course and nullable Faculty foreign keys. | Unique course code and section number. Capacity, schedule text, room and active flag. The first upgrade adds a nullable term. |
| `enrollments` | Auto-increment bigint primary key. Student and Section foreign keys. | Unique Student and Section pair. First enrollment timestamp, plus indexed nullable `dropped_at` after the first upgrade. Re-registration reuses the original row. Activity history records the transitions. |
| `attendance_sessions` | Auto-increment bigint primary key and Section foreign key. | Unique Section and session date. |
| `attendance_marks` | Auto-increment bigint primary key. Session and Student foreign keys. | Unique session and Student pair. Present, Late or Absent. |
| `draft_grades` | Auto-increment bigint primary key. Section and Student foreign keys. | Unique Section and Student pair, nullable letter grade and update time. |
| `published_grades` | Auto-increment bigint primary key. Section and Student foreign keys. | Unique Section and Student pair, non-null letter grade, term and publication time. |
| `student_payments` | `payment_id VARCHAR(40)` primary key and Student foreign key. | `DECIMAL(12,2)` amount, date, reference, Pending/Verified/Rejected, review metadata. New submissions derive their existing PK from a case-normalized reference to reject simultaneous duplicates while preserving legacy IDs. Phase 2 adds a non-unique reference lookup index. |
| `faculty_payments` | `faculty_payment_id VARCHAR(40)` primary key and Faculty foreign key. | Month, Salary/Honorarium, amounts, date, method, reference, Pending/Paid. Phase 2 adds a non-unique Faculty/month/type index. Faculty row locking serializes duplicate checks. |
| `activity_history` | Auto-increment bigint primary key and nullable Section foreign key. | Actor role/name/ID, activity type, target, timestamp and change details. No credentials or session tokens. |
| `portal_users` | `user_id VARCHAR(20)` primary key. Role and matching ID link to the appropriate directory at the application layer. | Student/Faculty/Admin role, active flag, salt and scrypt hash. Admin has no academic profile FK. Academic and auth ID columns have different collations in this live installation, so roles and profile IDs are resolved explicitly. |
| `portal_sessions` | SHA-256 token hash as primary key and a foreign key to the account. | Indexed account and expiration columns. Auth checks expiry and active account. Deactivation expires existing sessions. |
| `student_invoices` | First upgrade creates the invoice ID primary key and Student foreign key. | Description, decimal amount and Pending/Paid. Invoice status is independent of payment verification. |
| `advisor_rules` | First upgrade creates a compound course and prerequisite primary key. | Explanation and prerequisite code. Prerequisite codes can exist independently of current course offerings. |
| `v_section_enrollment` | Existing view over sections, courses, faculty and enrollments. | The API recomputes active counts for soft drops and filters unavailable courses when the corresponding schema features are present. The starter view definition stays unchanged. |

## Migration order

1. Keep the installed Northstar starter schema.
2. Import `database/northstar_upgrade.sql` to add profile-adjacent portal tables, audit fields, enrollment drop metadata, section terms, invoice storage, and advisor rules.
3. Import `database/northstar_phase2_upgrade.sql` to add course availability and non-unique payment lookup indexes.
4. Run optional fictional seeds only on an intentionally selected development database.

Both upgrades are repeatable on the tested MariaDB version. Phase 2 adds one column and two indexes. Existing rows, keys and relationships are preserved. [PowerShell setup and import commands](DATABASE_SETUP.md)
