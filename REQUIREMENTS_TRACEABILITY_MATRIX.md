# Phase 3 requirements traceability matrix

Route names follow the [existing API contract](docs/API_DOCUMENTATION.md). IDs refer to [TEST_CASES.md](TEST_CASES.md).

| Existing requirement | Application surface | Test cases |
| --- | --- | --- |
| API availability and database connectivity | `GET /`, `GET /api/health` | QA-01, QA-15 |
| Shared sign-in and role-based landing page | `POST /api/auth/login`, LoginPage and AuthContext | QA-02, QA-05 |
| Session restoration, expiry and logout | `GET /api/auth/me`, `POST /api/auth/logout`, session table | QA-03, QA-04 |
| Role-scoped dashboard and recovery | `GET /api/portal`, PortalContext, App | QA-02, QA-04, QA-05 |
| Student and Faculty contact information | `PATCH /api/profiles/me`, PortalProfile | QA-05, QA-06 |
| Course offerings, schedule and advisor | `GET /api/sections`, CourseCatalog, ClassSchedule, CourseAdvisor | QA-07, QA-08 |
| Registration, drop, roster and historical enrollment | `POST /api/registrations`, `PATCH /api/registrations/:sectionId/drop`, role snapshot | QA-05, QA-08 |
| Attendance management | `PUT /api/sections/:sectionId/attendance`, FacultyAcademic and StudentAttendance | QA-05, QA-09 |
| Draft and published grades and GPA | `PUT /api/sections/:sectionId/grades`, FacultyAcademic and StudentGradeSheet | QA-05, QA-10 |
| Student bills and payments | `POST /api/students/me/payments`, `PATCH /api/admin/student-payments/:paymentId`, billing snapshot | QA-05, QA-11 |
| Faculty assignment and payment history | `POST /api/admin/faculty-payments`, `PATCH /api/admin/faculty-payments/:paymentId`, FacultyOverview and FacultyPaymentHistory | QA-05, QA-12, QA-13 |
| Courses and sections | `PUT /api/admin/courses/:code`, availability PATCH, Admin section POST and PATCH | QA-05, QA-13, QA-18 |
| Student and Faculty directories | Admin directory PUT and account PATCH | QA-03, QA-05, QA-14 |
| Admin activity history | `GET /api/portal`, CentralActivityHistory | QA-05, QA-14 |
| Relational integrity and legacy compatibility | Official database setup and marked test fixture | QA-08, QA-15 |

Profile reads, assigned sections, rosters, grades, billing and history use the existing snapshot endpoint. QA-16 records requested policies that have no requirements or implementation to trace. QA-17 records local security findings that depend on a production rollout policy.
