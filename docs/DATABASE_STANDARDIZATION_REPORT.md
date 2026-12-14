# Official database standardization

The working and staged versions of [northstar_complete_setup.sql](../database/northstar_complete_setup.sql) match the fetched `origin/main` blob `3017202147ae7ff9e0f223ee219eea24f1bf577c` byte-for-byte. The local copy originally differed only in CRLF line endings. `.gitattributes` disables Git text conversion for this file. The working branch is `database-integration`. The official SQL, removal of both obsolete setup files and the attributes file are staged. Application, documentation and hook changes remain in the working tree for review.

## Database contract

The official schema is `northstar_portal_db`. Its 16 tables are `students`, `faculty`, `courses`, `sections`, `enrollments`, `attendance_sessions`, `attendance_marks`, `draft_grades`, `published_grades`, `student_payments`, `faculty_payments`, `activity_history`, `portal_users`, `portal_sessions`, `student_invoices` and `advisor_rules`. Its catalog view is `v_section_enrollment`. The removed SQL files were the Phase 1 portal upgrade and the Phase 2 course availability upgrade. [Full schema](../DATABASE_SCHEMA.md)

The Student portal, Faculty portal, Admin workspace and native Android app retain their current layouts and API shapes. The official database supports sign-in, catalog and registration, soft drops, schedules, attendance, published grades and GPA/CGPA, invoices and payments, the Course Advisor, Faculty rosters and publication, and Admin management and audit history. Both clients use Express and the same connection settings. The standard schema tracks availability per section. The optional course-wide flag and the two historical payment lookup indexes are absent from the official contract.

## Application changes

| Area | Files and changes |
| --- | --- |
| Backend | `backend/portalRoutes.js` reports schema capabilities clearly. `backend/seedDemo.js` uses the official prerequisites for optional practice fixtures. |
| Backend verification | `backend/checkIntegration.js`, `backend/config/testEnv.js`, `backend/.env.test.example`, `backend/tests/helpers/testDatabase.js` and `backend/tests/unit/http.test.js` initialize and verify the official schema with named-lock and marker protection. |
| Web | `frontend/src/pages/SharedRegistration.jsx` points operators to the official setup when soft drops are unavailable. |
| Android | `mobile/src/screens/Schedule.js` gives the same setup guidance while retaining its current API and secure session flow. |
| Git | `.gitattributes`, `scripts/check-official-database.ps1` and `scripts/pre-push` preserve and verify the single SQL contract. |

## Verification

| Check | Result |
| --- | --- |
| Exact file import | Imported and reimported unchanged SQL into a separate MariaDB 10.4.32 server instance using the original database name. All 16 tables and the catalog view were created. |
| Official logins | Student `2026001`, Faculty `F001` and Admin `A001` passed HTTP authentication using their documented demo passwords. |
| Backend | 19 unit and 3 database integration tests passed. The performance integration run passed 4 tests. The instrumented integration run passed with 90.56% line coverage. |
| Browser | 55 web unit/component tests and 8 Chromium tests passed. Vite and Express started against the isolated fixture. |
| Builds and mobile | Frontend lint and production build passed. Three mobile unit tests, six component tests and the Expo Android export passed. |
| Web/mobile sync | Cookie and bearer requests observed the same registration, attendance, published grades, GPA, payment status and recommendations. Section archival changed availability for both clients. |
| Android hardware | Device and emulator runtime checks remain pending because ADB and the Android SDK were unavailable. |
| Git | Working file and staged SQL passed the upstream guard. A simulated matching outgoing commit passed the pre-push hook and the historical branch commit failed it because this change is still staged. The hook is prepared for installation. |

Read-only inspection of the installed development database showed that it still lacks soft-drop metadata, section term labels, advisor rules and invoices. This run used only isolated databases for imports and test mutations. Obtain explicit approval before importing into the existing installation. Course-wide availability requires an approved upstream schema change. [Import and connection steps](../DATABASE_SETUP.md) · [Testing and startup](../TESTING_GUIDE.md) · [Git review and hook installation](DATABASE_GIT_PROTECTION.md)
