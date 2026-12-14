# Phase 4 implementation report

The existing portal now has a React Native Student client and a shared, deterministic Course Advisor. The mobile client uses session-scoped Express routes, which persist and read records in the same MariaDB database used by the browser.

```mermaid
flowchart LR
    Web[React web portal] -->|Cookie session| API[Existing Express API]
    Android[Expo Android app] -->|SecureStore bearer session| API
    API --> Rules[Registration rules and Course Advisor]
    API --> SQL[(MariaDB)]
    Rules --> SQL
```

| Backlog | Priority | Planned | Implementation and acceptance evidence | Acceptance readiness |
| --- | --- | ---: | --- | --- |
| PB11 | Must Have | 5 | Login, browse, confirm registration and drop, see schedule and seats. Unit/component and MariaDB HTTP tests cover validation, persistence and shared views. | Pending Android execution. Existing upgrade required for development drops. |
| PB10 | Could Have | 8 | Virtualized catalog, code/title search, teaching-department, credits, seats and section filters, course and section views, prerequisites and enrollment indicators. | Pending Android checks and prerequisite data review. |
| PB17 | Could Have | 5 | Attendance history and percentages, published semester grades and GPA/CGPA, profile, payment history and invoice ledger. Fixture verifies cross-actor updates and privacy. | Pending Android restart and UI parity. Existing invoice upgrade required for the development ledger. |
| PB09 | Could Have | 8 | Shared advisor, deterministic ranking and explanations, term selection, optional credit budget, compatible suggestions and registration handoff. Backend tests and web/mobile presentation checks cover the implementation. | Pending Android review and institution-approved prerequisite coverage. |

Phase 4 has **26 planned SP and 0 accepted SP** in this report. The formal totals are 81 planned SP through Phase 4 and 84 overall. Prior phase totals are PB15 (3), PB03/PB04/PB05 (21), and PB06/PB07/PB08/PB14/PB16 (31). These are planning figures.

Android screens are Login, Home, Courses, Course Details, Section Details, Schedule with dropping, Academic Records, Attendance, Grade Sheet, Advisor, Billing and Profile with logout. App files and generated-output rules are listed in the mobile README. Direct dependency versions are listed in the Android build guide. The new backend contracts are mobile login and Student recommendations. [Folder structure](../mobile/README.md) · [API contract](MOBILE_API_DOCUMENTATION.md) · [Advisor methodology](COURSE_ADVISOR_METHODOLOGY.md)

## Database rollout

Phase 4 uses existing migrations and requires no new schema migration. The first upgrade adds or reconciles portal session and account support, payment review fields, audit metadata, soft-drop timestamps and index, section term labels, invoices and an advisory prerequisite table. The second upgrade adds course availability. The development database was inspected read-only. The Phase 4 runs used fictional data in `northstar_phase4_test_db`.

The existing first script ends with four preloaded advisor examples. Obtain academic approval for real prerequisite records. Use the following schema-only command sequence after approval to avoid loading those examples. Run from the repository root and adapt the executable locations, connection parameters and username to the authorized database account. `--password` prompts for the existing password.

```powershell
$mysql = 'C:\xampp\mysql\bin\mysql.exe'
$dump = 'C:\xampp\mysql\bin\mysqldump.exe'
$backup = Join-Path (Get-Location) ('database/backups/northstar-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.sql')
New-Item -ItemType Directory -Force (Split-Path $backup) | Out-Null
$dbArgs = @('--host=127.0.0.1', '--port=3306', '--user=root', '--password')
& $dump @dbArgs --single-transaction --routines --triggers --databases northstar_portal_db "--result-file=$backup"
if ($LASTEXITCODE -ne 0) { throw 'Database backup failed.' }

$upgrade = (Get-Content -Raw database/northstar_upgrade.sql) -split '(?m)^INSERT INTO advisor_rules\s*\('
if ($upgrade.Count -ne 2) { throw 'Review the existing migration before applying it.' }
& $mysql @dbArgs '--database=northstar_portal_db' "--execute=$($upgrade[0])"
if ($LASTEXITCODE -ne 0) { throw 'First database upgrade failed.' }
$availability = Get-Content -Raw database/northstar_phase2_upgrade.sql
& $mysql @dbArgs '--database=northstar_portal_db' "--execute=$availability"
if ($LASTEXITCODE -ne 0) { throw 'Course availability upgrade failed.' }
```

```sql
SHOW COLUMNS FROM northstar_portal_db.enrollments LIKE 'dropped_at';
SHOW COLUMNS FROM northstar_portal_db.sections LIKE 'semester';
SHOW COLUMNS FROM northstar_portal_db.courses LIKE 'is_active';
SHOW INDEX FROM northstar_portal_db.enrollments WHERE Key_name = 'northstar_active_section';
SHOW TABLES FROM northstar_portal_db LIKE 'advisor_rules';
SHOW TABLES FROM northstar_portal_db LIKE 'student_invoices';
```

MariaDB DDL commits implicitly. Keep the verified backup, record row counts, and validate the catalog and role-specific views after rollout. Restoring the backup to a separate schema permits comparison and recovery planning. An in-place restore requires explicit authorization and would discard later changes. [Existing database guide](../DATABASE_SETUP.md)

## File inventory

| Area | Created or modified |
| --- | --- |
| Repository | `.gitignore`, `README.md` |
| Backend | `.env.example`, `authRoutes.js`, `checkIntegration.js`, `config/env.js`, `config/testEnv.js`, `courseAdvisor.js`, `enrollmentRules.js`, `portalData.js`, `portalRoutes.js`, `server.js`, `tests/unit/courseAdvisor.test.js` |
| Web | `src/App.jsx`, `src/pages/CourseAdvisor.jsx`, `src/pages/StudentCourseAdvisor.jsx`, `src/pages/SharedRegistration.jsx`, `tests/components/portal.test.jsx` |
| Mobile configuration | `.env.example`, `README.md`, `app.config.js`, `assets/icon.png`, `eas.json`, `index.js`, `jest.config.js`, `package.json`, `package-lock.json` |
| Mobile shared code | `src/api/client.js`, `src/auth/SessionContext.js`, `src/auth/validation.js`, `src/components/SectionCard.js`, `src/components/ui.js`, `src/hooks/useEnrollment.js`, `src/hooks/useResource.js`, `src/navigation/App.js`, `src/utils/portal.js` |
| Mobile screens and tests | `src/screens/Advisor.js`, `src/screens/Courses.js`, `src/screens/Home.js`, `src/screens/Login.js`, `src/screens/Records.js`, `src/screens/Schedule.js`, `tests/components/student.test.js`, `tests/unit/portal.test.cjs` |
| Documentation | `ANDROID_BUILD_GUIDE.md`, `COURSE_ADVISOR_METHODOLOGY.md`, `MOBILE_API_DOCUMENTATION.md`, `MOBILE_SETUP_GUIDE.md`, `PHASE4_IMPLEMENTATION_REPORT.md`, `PHASE4_PROJECT_AUDIT.md`, `PHASE4_TEST_REPORT.md`, `PHASE5_READINESS.md` |
