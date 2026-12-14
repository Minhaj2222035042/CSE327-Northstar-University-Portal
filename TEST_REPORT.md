# Northstar test report

## Phase 3 verification

Verified on the `database-integration` branch with Windows PowerShell, Node 26.15.0, npm 11.21.3, XAMPP MariaDB 10.4.32 and Playwright Chromium. The development database supplied schema definitions only. The approved fixture database held fictional rows. No additional production migration was required.

| Suite | Total | Passed | Failed | Skipped | Blocked | Runner time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Backend HTTP unit | 10 | 10 | 0 | 0 | 0 | 1.26 s with coverage |
| Frontend unit | 36 | 36 | 0 | 0 | 0 | 0.54 s |
| Frontend React components | 18 | 18 | 0 | 0 | 0 | 8.20 s |
| Frontend combined coverage | 54 | 54 | 0 | 0 | 0 | 8.06 s |
| MySQL HTTP integration, authorization, cross-actor and integrity | 2 | 2 | 0 | 0 | 0 | 3.75 s with coverage |
| Legacy starter-schema compatibility | 2 | 2 | 0 | 0 | 0 | 1.36 s |
| MySQL baseline run, including workflow assertions | 3 | 3 | 0 | 0 | 0 | 5.43 s |
| Chromium end-to-end | 8 | 8 | 0 | 0 | 0 | 16.7 s |
| Targeted dashboard regression | 18 | 2 | 0 | 16 | 0 | 1.91 s |

The MySQL runner reports a parent workflow test and a separate integrity subtest. The parent contains the authentication and authorization checks and the seven cross-actor workflows. The targeted frontend regression command filters the component suite. The aggregate command passed all 74 tests. The production build completed in 196 ms and lint passed.

| Coverage scope | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| Frontend Vitest, all source | 70.10% | 57.55% | 65.20% | 71.79% |
| Backend HTTP unit | 29.39% | 82.00% | 25.00% | 29.39% |
| Backend real MySQL integration | 90.87% | 82.45% | 91.89% | 90.87% |

Under real MySQL integration, `authRoutes.js` reached 89.43% statement and 86.95% branch coverage, and `portalRoutes.js` reached 98.11% statement and 86.49% branch coverage. Frontend browser coverage is outside the Vitest measurements. Frontend gaps include alternate Admin operations, CSV export branches, browser bootstrap and unused local-store helpers. Backend gaps include rollback on driver failures, some directory edit and assignment branches, seed CLI failures and startup error branches.

### Phase 3 file inventory

- Application changes are in `backend/config/env.js`, `backend/config/testEnv.js`, `backend/portalRoutes.js`, `backend/server.js`, `frontend/src/App.jsx` and `frontend/vite.config.js`.
- Backend test files are `backend/checkIntegration.js`, `backend/tests/unit/http.test.js`, `backend/tests/helpers/testDatabase.js`, `backend/tests/helpers/databaseIntegrity.js`, `backend/tests/helpers/performance.js` and `backend/tests/runBrowserTests.js`.
- Frontend test files are `frontend/tests/components/portal.test.jsx`, `frontend/tests/components/grades.test.jsx` and `frontend/tests/e2e/portal.spec.js`. Vitest and Playwright use `frontend/vitest.config.js` and `frontend/playwright.config.js`. The six existing frontend suites keep their assertions and now run through Vitest so coverage includes them.
- Backend tooling uses Node's HTTP and test APIs and c8. Frontend tooling uses Vitest with V8 coverage, jsdom, React Testing Library, jest-dom, user-event and Playwright. Both manifests and lockfiles include the installed dependencies and commands.
- The exact test setup and rerun commands are in [TESTING_GUIDE.md](TESTING_GUIDE.md). The [bug report](BUG_REPORT.md), [security results](SECURITY_TEST_REPORT.md), [performance measurements](PERFORMANCE_BASELINE.md) and [requirements traceability matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md) record the remaining work and evidence.

### Remaining work for Phase 4

- Agree on a production sign-in throttle policy and verify deployed HTTPS and proxy behavior. The current app rejects wrong credentials and has no application-level throttling.
- Increase frontend branch coverage on Admin forms, error states and CSV export. Add a timed browser rendering baseline for large catalogs and longer-run database pool and memory measurements.
- Confirm academic requirements before adding credit ceilings, schedule restrictions or numeric mark conversion.

## Historical integration results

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
