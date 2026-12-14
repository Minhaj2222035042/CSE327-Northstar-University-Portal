# Phase 3 completion report

The web implementation uses the existing React and Express architecture and a single MariaDB database for all three actors. Verification used a separate MariaDB schema with fictional data. The live starter database was inspected with read-only queries and still needs its existing additive upgrades for full feature availability.

## Implementation

- **Student** gains server-enforced enrollment rules, a dated attendance history, completed credits, and the recorded invoice total. Grade Sheet uses the API's scoped semester GPA and CGPA. The catalog, registration, drop, timetable and payment ledger retain their production navigation.
- **Faculty** can select a previously recorded attendance session by date and edit its roster using the existing form. Roster access and draft and published grades remain scoped to assigned sections. Attendance updates and grade publication are transactional.
- **Admin** retains course, section, faculty assignment, enrollment, payment review and activity workflows. Registration on a Student's behalf passes the same schedule and prerequisite checks. Verification checks both the ledger's payment status and its separately managed invoice balance.
- **Database** changes are limited to applying the two existing migrations to the isolated fixture. The registration rules read existing section schedules, advisor rules, enrollment and published grades. No new DDL file is needed.
- **API** keeps the existing routes and adds grading points and academic summaries to the authenticated portal snapshot. Schedule conflicts and missing prerequisites return HTTP 409. The server uses request identity and role checks, parameterized SQL and the existing transaction around each registration batch.
- **Production data** is supplied through MariaDB. Grading and date utilities are imported independently of legacy demo records. The legacy prototype services remain exercised by their existing tests.

## Story point readiness

The planned total is **55 SP**. Phase 3 accounts for 31 SP, including 26 Must Have SP and 5 Could Have SP. Ready below refers to technical evidence in the isolated system. Formal team acceptance is pending for every item and no partial points were assigned.

| Item | Priority and planned SP | Intake and implementation | Acceptance evidence | Readiness and remaining issues |
| --- | --- | --- | --- | --- |
| PB15 | Phase 1 prototype, 3 | Existing real Grade Sheet gained scoped API GPA, CGPA and completed credits. | Weighted GPA and F/credit behavior tested in unit tests. Real publication appears in Chromium. | Technically ready. Team acceptance pending. |
| PB03 | Must, 8 | Kept opaque sessions, scrypt, and role gates. | Correct and incorrect credentials, browser refresh, logout, expiry, unauthorized requests and ownership covered. | Technically ready for local use. Production throttling and HTTPS deployment verification remain. |
| PB04 | Must, 5 | Kept live catalog, filter, prerequisites, schedules, faculty and capacity. | API, React, and Chromium confirm offerings, search and changing seats. | Technically ready. Live prerequisite display uses configured records from the official setup. |
| PB05 | Must, 8 | Completed prerequisite and timetable validation inside enrollment transactions. | MySQL rejection of drafts and F, acceptance of a passing grade, same-term clashes, adjacent slots, independent terms, batch rollback, last-seat competition, drop and re-registration. | Technically ready with configured rules and documented schedule formats. Live upgrade approval and curriculum review pending. No credit ceiling is specified. |
| PB07 | Must, 8 | Kept assigned rosters, drafts, validation and final publication. Shared GPA uses the current grading scale. | The browser exercises draft privacy and publication. SQL assertions and scope checks cover persistence and ownership. | Technically ready. Published records remain locked under the existing policy. |
| PB08 | Must, 8 | Kept Admin course, directory, section, schedule, capacity, payment and activity operations. | Real MariaDB and Chromium cover assignment, changes, authorization, payment transitions and audit identity. | Technically ready. Invoice reconciliation is separate from payment verification. |
| PB14 | Must, 5 | Added dated marks to Student attendance alongside counters and percentages. | Browser and SQL verify the dated record and percentage after editing. | Technically ready. Existing policy counts Present in the percentage and displays Late separately. |
| PB16 | Must, 5 | Added recorded-session selection to the existing editor. | Browser selects existing marks and saves changes. SQL verifies uniqueness and audit evidence tracks the editor, time and previous/new contents. | Technically ready for authorized sections under the existing publication lock. |
| PB06 | Could, 5 | Kept the weekly timetable and added the total of recorded invoices. | Browser verifies schedule changes after registration and drop, and Invoice totals and payment review. | Technically ready with existing invoices. Live upgrade and a confirmed policy are needed before introducing rate-based charging or automated reconciliation. |

## Changed files for this implementation

- Backend application files are `backend/academicSummary.js`, `backend/enrollmentRules.js`, `backend/portalData.js` and `backend/portalRoutes.js`.
- Frontend application files are `frontend/src/App.jsx`, `frontend/src/pages/FacultyAcademic.jsx`, `StudentAttendance.jsx`, `StudentGradeSheet.jsx`, `SharedBilling.jsx`, and `frontend/src/services/academicPolicy.js`, `faculty.js`, `portalSelectors.js`. Page names without a directory are in `frontend/src/pages` and service names without a directory are in `frontend/src/services`.
- Tests are `backend/checkIntegration.js`, `backend/tests/helpers/enrollmentIntegration.js`, `backend/tests/unit/academicSummary.test.js`, `backend/tests/unit/enrollmentRules.test.js`, `frontend/tests/components/grades.test.jsx` and `frontend/tests/e2e/portal.spec.js`.
- Documentation includes `README.md`, the root API and database navigation links, and the seven files in `docs`. Earlier QA infrastructure and its file inventory remain in the [prior report](../TEST_REPORT.md).

See the [project audit](PROJECT_AUDIT.md), [execution results](TEST_REPORT.md), [API contract](API_DOCUMENTATION.md), [database setup and backup commands](DATABASE_SETUP.md), [local demo login](../DEMO_LOGIN.md), and [Phase 4 readiness](PHASE_4_READINESS.md).
