# Phase 4 project audit

Inspected the React/Vite Student, Faculty and Admin routes, contexts and services, Express authentication, portal snapshot and mutations, existing SQL, package manifests, API documentation and test harnesses. The working tree started clean on `database-integration`, tracking `origin/database-integration`. There was no mobile app. Local Node.js was 26.15.0. Backend defaults are port 4000, web origin port 5173 and MariaDB port 3306.

Read-only inspection found `northstar_portal_db`, all three account roles, `portal_users`, `portal_sessions`, `students`, `faculty`, `courses`, `sections`, `enrollments`, attendance tables, draft and published grades, student payments and the enrollment view. The live schema lacks `enrollments.dropped_at`, `sections.semester`, `courses.is_active`, `advisor_rules` and `student_invoices`. Courses have no department field. No degree requirements, registration calendar, term dates, institutional credit limits or retake policy were found. Phase 4 tests used fictional records in a dedicated database with the existing upgrades applied.

| Feature | Classification | Evidence and environment |
| --- | --- | --- |
| Student authentication | Complete and verified | Cookie and native bearer login and session restoration at the HTTP layer in the fixture |
| Faculty authentication | Complete and verified | Faculty web cookie session in the fixture |
| Admin authentication | Complete and verified | Admin web cookie session in the fixture |
| Course catalog | Complete and verified | Live public section response and fixture role-scoped catalog |
| Course enrollment | Complete and verified | Transactional registration and SQL persistence in the fixture |
| Course dropping | Blocked in development | Fixture passed soft-drop, restore and roster checks. Live schema lacks `dropped_at`. |
| Prerequisite validation | Blocked in development | Draft and failed grades were insufficient and a published pass unlocked registration in the fixture. Live schema lacks `advisor_rules`. |
| Schedule conflict detection | Complete and verified | Backend unit and SQL integration tests. Cross-term behavior requires a populated `sections.semester`. |
| Section capacity validation | Complete and verified | Transactional seat and concurrency cases in the fixture |
| Student attendance | Complete and verified | Faculty updates and scoped Student reads in the fixture |
| Published grades | Complete and verified | Draft exclusion and published Student reads in the fixture |
| GPA and CGPA | Complete and verified | Backend weighted-grade units and fixture snapshot |
| Student billing | Partially implemented in development | Payment history is supported. The live invoice table is absent. Both were verified in the fixture. |
| Faculty grade publication | Complete and verified | Publication through the Faculty API and SQL verification in the fixture |
| Admin payment verification | Complete and verified | Admin API, SQL update and Student refresh in the fixture |
| Student Course Advisor | Partially implemented at audit | Browser-only what-if planner used configured prerequisites and local overrides. Phase 4 added the shared Student API. |
| Android app and device workflows | Missing at audit | Implemented in `mobile/`. Device acceptance is pending. |
| Degree-audit data and official retake, credit or deadline rules | Missing | Requires institution-supplied policy and records. |

Reusable API contracts are `GET /api/portal`, `POST /api/registrations`, `PATCH /api/registrations/:sectionId/drop`, `GET /api/auth/me` and `POST /api/auth/logout`. The mobile login route issues an opaque bearer session using the same account and session tables. The published grades and payment arrays come from the role-scoped snapshot. [Mobile API documentation](MOBILE_API_DOCUMENTATION.md)
