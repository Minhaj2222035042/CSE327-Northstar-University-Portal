# Northstar integration test report

Verified locally in Windows PowerShell with Node.js 26.15.0, npm 11.21.3 and XAMPP MariaDB 10.4.32.

## Phase 2 verification

| Check | Result |
| --- | --- |
| Live read-only audit | Verified all three existing password hashes and role-scoped dashboard queries. Observed 4 students, 3 faculty, 2 courses, 2 sections and 7 enrollments. |
| `node backend/checkIntegration.js --legacy` | Passed all three actor logins and dashboard reads, empty records, missing profile, registration, duplicate registration, drop guard, attendance, partial draft editing, publication and Admin section creation. |
| `node backend/checkIntegration.js` | Passed both migrations twice, data preservation, seeds twice, role and record isolation, contact edits, account status changes, course availability, one-seat registration contention, drop history, attendance and grades, Student submission and review, payroll duplicate protection, audit and restart persistence. |
| Production build in headless Edge | Passed all actor logins, refresh and logout, Student contact editing, Student/Faculty/Admin enrollment views, Student payment submission, Admin verification, Student billing refresh, and the course drop disappearing from the schedule. |
| MySQL unavailable | An isolated backend on an unused MySQL port returned HTTP 503, `ECONNREFUSED` and a diagnostic reference. |
| Frontend | All 36 tests passed. Lint and production build passed. |

The live database was accessed read-only. Schema imports and seeds ran on disposable databases only. Current live account states and academic and financial records were preserved.

### Phase 2 file inventory

- Existing backend files changed: `backend/authRoutes.js`, `backend/checkIntegration.js`, `backend/portalData.js`, `backend/portalRoutes.js`, `backend/portalSchema.js`, `backend/seedDemo.js`.
- Existing frontend files changed: `frontend/src/App.jsx`, `frontend/src/pages/AdminPortal.jsx`, `AdminRecords.jsx`, `ClassSchedule.jsx`, `CourseAdvisor.jsx`, `CourseCatalog.jsx`, `FacultyOverview.jsx`, `PortalProfile.jsx`, `SharedBilling.jsx`, `SharedRegistration.jsx`, `StudentAttendance.jsx`, `StudentDashboard.jsx`. Page paths are relative to `frontend/src/pages/`.
- Existing documentation changed: `README.md`, `DATABASE_SETUP.md`, `DEMO_LOGIN.md`, `TEST_REPORT.md`.
- New files: `DATABASE_INTEGRATION_AUDIT.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `database/northstar_phase2_upgrade.sql`.

## Dashboard and sign-out recovery

Login succeeded before the dashboard error. The frontend then called `GET /api/portal`, and Express returned HTTP 500 from its generic error handler. A read-only run of the failing queries against `northstar_portal_db` reproduced:

| Actor | First failing SQL | MariaDB error |
| --- | --- | --- |
| Student and Admin | `SELECT course_code AS code, prerequisite_code AS prerequisite, reason FROM advisor_rules ORDER BY prerequisite_code` | `ER_NO_SUCH_TABLE` (SQLSTATE `42S02`) |
| Faculty | The student roster query joined `enrollments` and filtered on `e.dropped_at IS NULL` | `ER_BAD_FIELD_ERROR` (SQLSTATE `42S22`) |

The live schema also lacked `sections.semester` and the optional `student_invoices` table. The loader now queries capability metadata before issuing SQL. On the starter schema it reads real course, enrollment, grade, attendance and payment rows. Course drops and named section terms still need the additive upgrade. The dashboard loading screen now offers Retry, Back to Login and Logout. Back to Login clears the local session state. Logout also attempts server revocation. Both suppress restoration until explicit sign-in, including after a failed logout request.

- Read-only live checks verified the existing three demonstration passwords against their stored scrypt hashes, the Student and Faculty profile links, and the role-scoped dashboard queries. Live sign-in requests were kept out of these checks because they create session rows.
- `node backend/checkIntegration.js --legacy` passed all three API logins and dashboards, an empty Student record, a missing-profile rejection, existing roster and enrollment behavior, the course-drop guard, attendance, grade publication, and Admin section creation.
- `node backend/checkIntegration.js` passed the upgraded regression suite and reapplied the migration twice on an isolated copy. The existing 36 frontend tests, lint and build passed.
- With the test backend configured for an unused MySQL port, health, dashboard and logout returned HTTP 503 with diagnostic references. Logout still emitted a session-clearing cookie.
- A headless Edge run used the production build and an isolated pre-upgrade database. It passed all three dashboards, refresh, actor switching, wrong password and role handling, HTTP 403 and 500 recovery, Retry, Back to Login, online and offline Logout, restoration suppression after reconnect, and an expired session.

Files changed for the recovery work:

- Backend: `backend/authRoutes.js`, `backend/checkIntegration.js`, `backend/portalData.js`, `backend/portalRoutes.js`, `backend/portalSchema.js`, `backend/server.js`.
- Frontend: `frontend/src/App.jsx`, `frontend/src/context/AuthContext.jsx`, `frontend/src/context/PortalContext.jsx`, `frontend/src/pages/LoginPage.jsx`, `frontend/src/pages/StudentDashboard.jsx`, `frontend/src/services/authService.js`.
- Documentation: `README.md`, `DATABASE_SETUP.md`, `DEMO_LOGIN.md`, `TEST_REPORT.md`.

## Backend diagnosis

- The original backend loaded zero environment values and attempted a connection as an empty MySQL user. The XAMPP client and the corrected Node connection pool reached `northstar_portal_db` on port 3306.
- The original process on port 4000 had no root handler and returned Express's `Cannot GET /` page. The corrected process defines a JSON root handler and checks the selected database at `/api/health`.
- Live schema queries verified the tables, columns, indexes, existing enrollments and profile IDs. Portal account IDs and academic profile IDs use different collations. The app resolves the session account first and looks up its academic profile separately.

## Automated checks

| Check | Result |
| --- | --- |
| `npm.cmd --prefix frontend test` | 36 passed |
| `npm.cmd --prefix frontend run lint` | Passed |
| `npm.cmd --prefix frontend run build` | Passed |
| `node backend/checkIntegration.js` | Passed on an isolated MariaDB schema populated with fictional fixtures |
| Live backend on port 4000 | Replaced the stale development listener and verified HTTP 200 for `/` and `/api/health` |
| Live sections API | Both original active sections returned in the read-only check |
| Database unavailable | HTTP 503 with `ECONNREFUSED` using an intentionally unused database port |
| Existing Vite listener | HTTP 200 on port 5173 |
| Microsoft Edge browser smoke test | All three roles opened their own dashboards, restored their sessions after reload, navigated to a role page with database data, and logged out. The login form also displayed the incorrect-role error. |
| `git diff --check` | Passed |

The integration script applied the migration twice and verified existing account hashes and an enrollment ID were preserved. It checked seeded sign-in for every role, incorrect passwords and roles, unauthorized access, cookie settings, session expiry, and logout. It exercised enrollment visibility across actors, a race for one seat, drop and re-registration, attendance editing, private grade drafts, grade publication, invoice isolation, tuition verification, faculty payments, audit records, and persistence after restarting the backend as a separate Node process.

## Database and Git state

All write tests used `northstar_test_*` databases. The live database was queried read-only. The existing frontend lockfile update was retained as a local change. The manifest is unchanged, so the integration does not require that lockfile update. The untracked backup lockfile is ignored by Git. No commit or push was made.
