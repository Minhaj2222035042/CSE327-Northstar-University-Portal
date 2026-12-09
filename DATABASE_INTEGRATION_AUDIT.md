# Northstar database integration audit

Audited the `database-integration` branch against MariaDB 10.4.32 on XAMPP. The application uses localhost ports 5173, 4000 and 3306. Live reads showed the original academic and payment tables and the initial authentication tables. The live database lacks the optional tables and columns listed under [schema and migration order](DATABASE_SCHEMA.md). All migration and write checks use separate `northstar_test_*` databases.

## Feature checklist

| Actor | Feature | Original integration | Phase 2 result |
| --- | --- | --- | --- |
| All | Login, role checks, dashboard, refresh, logout, account switching | Express verified salted scrypt hashes and restored database sessions. A compatible starter-schema dashboard and error recovery had already been implemented. | Kept the existing flows. Account deactivation now expires active sessions and login serializes against account status changes. |
| Student | Dashboard | Profile name and ID, enrolled courses, credits and term came from MySQL. | Shows department, enrolled schedules, attendance rate, published grade count, verified payments, and open invoice balance where invoices exist. |
| Student / Faculty | Profile | Role-scoped profile reads. | Users can update only their own email and phone. Admin maintains other profile fields. Missing or foreign profile access is rejected. |
| Student | Catalog | Titles, codes, credits and prerequisite data. No section details in the catalog cards. | Shows the offered sections, schedules, rooms, faculty, capacity and available seats. Existing code and title search also matches faculty names. |
| Student / Admin | Registration and drop | Transactional add and soft drop, duplicate and capacity checks. Drop requires the first upgrade. | Registration also honors course-wide availability after Phase 2. Eligible existing enrollments remain visible for drop, including a section that was archived. Admin sees dropped rows. |
| Student | Advisor | Database catalog, published grades and optional prerequisite rules, with local what-if selections. | Recommendations re-evaluate when the database snapshot changes. The published grade scale and existing what-if feature are retained. |
| Student | Schedule | Enrolled sections and a five-day timetable, with schedule text and rooms. | Adds faculty names and includes weekend or unparsed schedule entries. CSV export includes faculty and protects formula-like values. |
| Student | Attendance | Own session marks and Present / total percentage. Late is displayed separately. | Explicit empty state for unrecorded attendance. Faculty updates still appear in the role-scoped snapshot. |
| Student | Grades | Published grades only and credit-weighted GPA/CGPA on the existing letter scale. | Preserved. Absent credit values or no academic record display the existing unavailable GPA state. |
| Student | Billing | Payment history and optional invoice reads. Student could not submit a payment. | Adds reference-only submissions with Pending status, duplicate reference prevention, review details, and the sum of Pending invoices as the open balance. |
| Faculty | Dashboard, rosters and assigned schedule | Database sections, schedule text, room, roster and attendance counts. | Shows the Faculty department and designation. Existing schedule and roster views refresh after relevant edits. |
| Faculty | Attendance management | Assigned-section enforcement, transactional saves and unique date and mark keys. | Preserved, including Present, Late and Absent and edit auditing. |
| Faculty | Draft and published grades | Letter validation, assigned-section enforcement and atomic publication. A partial draft save cleared omitted entries. | Draft saves modify submitted entries only. Publication still requires the complete roster and locks subsequent changes. |
| Faculty | Pay history | Role-scoped salary and honorarium reads. | Preserved, including the ability to see changes made by an Admin. |
| Admin | Dashboard and activity history | Active and unassigned section counts, payment metrics and audit history. | Adds Student, Faculty, course, section and active enrollment totals. Audit entries include account, profile, course, enrollment and payment events. |
| Admin | Student and Faculty directory | Profile add/edit and assignment. An add using an existing ID silently became an update. | Explicit create/edit semantics, searchable directory and sign-in account activation/deactivation. Profile creation and account provisioning remain separate. |
| Admin | Courses and sections | Course credits, section schedule/room/term, assignment and section archive. | Adds course availability without discarding existing schedules or enrollments. |
| Admin | Enrollments | Active enrollment list and permitted registration/drop actions. | Searchable active/dropped list with dates and preserved enrollment IDs. Earlier actions remain in the audit log. |
| Admin | Student payments | Verify or reject Pending rows and record reviewer details. | Review newly submitted Student references in the same queue. Student status and review details update from MySQL. |
| Admin | Faculty payments | Create Pending salary or honorarium and mark Paid. | Serializes duplicate checks, allows one new salary per faculty-month, detects equivalent honoraria and rejects repeated paid references for the same faculty member. |

## Storage, sync and supported policy

- The active React pages use the API-backed `PortalContext`. The active localStorage key records explicit sign-out only. Legacy demo fixture, migration and browser-store modules remain in the tree for existing tests and any historical browser data. Phase 2 neither imports nor deletes that browser data.
- The portal keeps its existing role-scoped snapshot endpoint. It refreshes on sign-in, page navigation, successful writes, window focus, and a five-second interval while visible. There are no parallel endpoint copies or WebSocket dependencies.
- The schema stores schedule descriptions as text. The project defines neither structured meeting times for overlap enforcement nor registration credit limits or deadlines. Course advising uses existing prerequisite rows for recommendations. The portal does not impose new registration policy.
- The existing grading rules describe a letter scale, not numeric marks or conversion thresholds. Billing has no invoice-to-payment allocation or official receipt specification. Verified references do not automatically mark an invoice paid. No payment gateway is involved.
- The application authorizes by the account from the session, uses parameterized queries, limits attendance and grade writes to assigned sections or Admin, and restricts financial approval and audit reads by role. See [API documentation](API_DOCUMENTATION.md) for request layouts.

## Deployment

The dashboards, profile edits, Student payment submission, and existing Admin workflows work with the current live schema. Course drops, section terms, advisor rules and invoices need `northstar_upgrade.sql`. Course-wide availability and the payment lookup indexes need `northstar_phase2_upgrade.sql` afterward. See [database setup](DATABASE_SETUP.md) and [test results](TEST_REPORT.md).
