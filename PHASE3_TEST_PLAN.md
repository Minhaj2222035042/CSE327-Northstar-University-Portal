# Phase 3 test plan

## Workspace audit

- The working branch is `database-integration`. The worktree was clean at intake. The app uses React/Vite, Express and mysql2. The local defaults are ports 5173, 4000 and 3306. Node 26.15.0 and npm 11.21.3 are available. The XAMPP client is installed.
- Six frontend files already use Node's test runner. Some cover legacy local-store services. The live React entry point uses HTTP session restoration and role-scoped MySQL snapshots. The backend has a scripted HTTP integration check that clones table definitions and creates a timestamped database. It is not a repeatable, named Phase 3 test environment.
- The API documents a public health check and catalog, session endpoints, one role-scoped portal snapshot and 14 mutation routes. Dedicated GET endpoints for each page are outside the current contract.
- Passwords are compared using scrypt and timing-safe equality. The API stores hashes of opaque session tokens and checks expiry and active accounts. It applies server-side role and ownership checks and an origin check on API writes. The browser stores a sign-out marker and receives the session cookie as HttpOnly.
- The supplied migrations extend an existing starter schema. The original schema export is absent. Use schema-only metadata from the local installed starter schema and seed fictional rows exclusively in the dedicated target.
- Component coverage is missing for the active portal entry point. The routed equivalents of CourseRegistration, StudentBilling and FacultyPortal are SharedRegistration, SharedBilling, and FacultyOverview/FacultyAcademic. Treat standalone implementations as legacy surfaces when interpreting production coverage.
- Credit ceilings, timetable-conflict rules, numeric grade-to-letter conversion and Admin sign-in provisioning are outside the current implementation. Grades use the existing letter scale and aggregate in the frontend.

## Execution

1. Preserve the existing frontend tests. Add backend Node tests with local HTTP requests, frontend component tests with isolated API responses and Chromium browser tests using the real application.
2. Gate fixture initialization and test writes on the exact database name and an independently verified database identity. Read only table/view definitions from the source. Require approval before creating or modifying the target. Reapply both upgrades and verify existing fixture rows survive.
3. Exercise role-specific sessions, API contracts, validation, ownership, persistence, failure recovery and the registration, drop, attendance, grade, tuition, payroll and course/section cross-actor workflows.
4. Run coverage, reports and the production build. Record actual runs and duration. Coverage goals are 80% for critical logic and 70% overall. Record uncovered behavior and blocked work explicitly.
