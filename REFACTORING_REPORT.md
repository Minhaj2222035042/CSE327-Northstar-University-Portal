# Northstar refactoring report

## Audit before implementation

The baseline is local commit c55bd23. The checkpoint includes the previously uncommitted dashboard, enrollment, corrections and schedule work. No schema or data changes are planned.

Run node scripts/architectureAudit.mjs from the repository root to repeat the static scan. It found 103 source modules across the three applications and shared code. It follows literal relative imports and requires, excluding tests, dependencies, coverage and storage. It found no static cycles. This does not rule out computed dependencies. The unreferenced entries include startup files, maintenance commands, CourseRegistration, StudentBilling and legacy services for local state, audit and migration. Several have direct test consumers. Keep their contracts until those consumers are migrated. Lint reported no unused imports.

| Area | Evidence and risk | Planned boundary |
| --- | --- | --- |
| Web shell | App.jsx spans 776 lines including authentication, menus, navigation and actor routing. FacultyOverview spans 608 and AdminPortal 506. | Separate navigation and role routing. Extract shared state and presentation without copying dashboards. |
| UI and requests | Tables and statistics markup recur. Chart drawing, downloads and polling live in StudentCharts. Admin reports, charts and advisor implement separate timers. The advisor accepts late responses. | Reuse presentation and cancellation hooks. Preserve intentional differences between actor scopes. |
| Backend | portalRoutes.js spans 774 lines. It combines HTTP, locking, input validation, SQL, authorization, transactions and domain rules. Authentication is imported through a router. | Move request handling, validation, domain operations and SQL into focused modules. Keep endpoint paths and lock order. |
| Academic policy | The web and server define separate grade scales and credit accumulation. Intermediate rounding can skew cumulative results. Chart history intentionally excludes incomplete terms. | Share scale and weighted arithmetic. Retain each endpoint's eligibility policy. |
| Mobile | utils/portal.js mixes ledger, calendar and student projections. Charts add their own polling to a focus-aware resource hook. Session and API code already separate bearer tokens from web cookies. | Separate projections and focus lifecycle. Keep platform storage and navigation independent. |
| Database | Read-only inspection of information_schema.statistics found leading indexes on both sides of enrollment, mark and grade lookups, section faculty and session tokens. Activity history has no leading timestamp or actor index. Student payments has no leading reference index. | Preserve keys. Measure representative queries before adding indexes. Avoid schema churn. |
| Configuration | The web and mobile clients have separate authentication transports. Semester fallbacks and refresh intervals differ. The schedule parser already serves room booking and conflict detection. | Keep transports separate. Centralize policy and parsing where semantics match. |

### Test baseline

94 web tests, 28 backend tests and 5 mobile unit tests passed. Web lint and production build passed with a bundle size warning. Mobile Jest initially could not resolve expo-file-system and expo-sharing. Installing the declared packages without lifecycle scripts restored both suites, with 11 tests passing and no manifest changes. The default integration and browser scripts reset their fixture schema. Use isolated additive tests and browser checks instead of touching portal data.

## Delivery and measurements

| Measure | Checkpoint | Refactored |
| --- | ---: | ---: |
| Source modules scanned | 103 | 155 |
| Static relative import cycles detected | 0 | 0 |
| App.jsx lines | 776 | 512 |
| FacultyOverview.jsx lines | 608 | 596 |
| portalRoutes.js lines | 774 | 2 |
| Web tests | 94 | 95 |
| Backend unit and HTTP tests | 28 | 32 |
| Mobile unit and Jest tests | 16 | 17 |

The route entry now forwards to routes/portal.js. Its smaller size reflects redistribution of responsibilities. The total number of modules increased. These counts measure structure and coverage by test count only. They do not establish performance gains or code coverage percentages.

### Changes by phase

- e74869c captured the audit and repeatable dependency scan.
- 56916e4 extracted actor routing, menus, tables, confirmations and metrics while retaining dashboard markup and actor permissions.
- 943f0bd separated chart drawing and PDF generation. Advisor, reports and charts now share a request lifecycle. A regression test delivers the previous response late.
- 519f928 separated portal writes into transaction, controller, domain and query modules. Shared validation, session handling and repository helpers replace repeated request and SQL handling. Added tests for access denial, fixed table selection, duplicate handling, rollback and release.
- a11ef0d aligned the integration fixture with official remapped IDs, admin-only registration, protected catalog access and the distinction between room and enrolled section data. The fixture guard allows initial creation separately from resets.
- fd68598 consolidated the grade scale, credit totals, semester ordering and weekday definitions. Cumulative calculations now retain unrounded quality points. This can change a displayed final decimal, without changing stored grades. Regression tests compare transcript, trend and advisor calculations.
- e7b9ace separated mobile projections and focus refresh, keeping a compatibility export. Both clients now group attendance in a single pass before sorting each enrolled section. Added a two-student isolation test.
- add198b extracted summary and advisor queries, shared local and server pagination controls, matched browser test URLs with semester queries and isolated material audit fixtures.

## Verification

| Check | Result |
| --- | --- |
| frontend npm test, npm run lint, npm run build | 95 passed, lint clean, Vite succeeded with a chunk size warning |
| backend npm test | 32 passed including authorization, student and semester scope, error handling and transaction tests |
| backend npm run test:integration | 3 passed with official MariaDB SQL, import preservation, role permissions, enrollment races, payments, restart and cross-actor reads |
| backend node tests/academicCorrections.cjs | Passed isolated migration, authorization, updates, chart and snapshot checks. The intentional audit failure returned 500 and rolled back. |
| backend node tests/materials.cjs | Passed uploads, permissions, updates, deletion and audit assertions using temporary tables in the test database |
| mobile npm run test:unit and npm test | 6 and 11 passed. Existing asynchronous React act warnings remain. |
| Expo export for Android | Metro bundled 866 modules and produced Hermes output in a temporary folder |
| Chrome with frontend/tests/timetableBrowser.mjs and chartBrowser.mjs | Passed four schedule viewports, overlap, map, archived PDF, CSV and print. Both charts passed two widths, fullscreen, PNG, CSV and PDF. Browser checks use intercepted responses. |

The initial database fixture run exposed stale assumptions in the tests. The authorization checks in production were retained. Configure backend/.env.test from the example for local test credentials. For an absent northstar_official_test_db run node checkIntegration.js --new-test-db from backend. Subsequent npm run test:integration runs rebuild only the marked local test schema. The corrections test creates separate timestamped databases. Test schemas were left in place. No production migration or live academic record rewrite was required.

## Remaining work and limits

- The broad portalData snapshot still combines role-dependent SQL with projections. Activity history owns both formatting and persistence. Authentication and material HTTP adapters still coordinate several steps. Keep file cleanup and audit failures covered when further separating those operations.
- FacultyOverview, AdminPortal and the application shell remain large. Some legacy client services remain for test compatibility. The graph scan cannot prove a module is unused.
- The main snapshot still uses periodic refresh. Measure payload and read frequency before changing freshness expectations. Review query plans for large history and payment tables before adding indexes.
- Browser tests cover selected rendering and export workflows. The full three-actor verification used HTTP and MariaDB. No physical mobile device, iOS bundle, signed Android build or full browser journey across all actors was verified. Backend has no separate production compilation step.

## Changed files

Grouped by directory relative to c55bd23, including both documents.

- **.**  ARCHITECTURE.md, REFACTORING_REPORT.md
- **backend**  academicSummary.js, adminReads.js, advisor.js, advisorRoutes.js, authRoutes.js, checkIntegration.js, materials.js, portalData.js, portalRoutes.js, server.js, studentSummaries.js
- **backend/controllers**  mutation.js, portal.js
- **backend/middleware**  authorize.js, errors.js, session.js
- **backend/repositories**  accounts.js, attendance.js, catalog.js, corrections.js, courses.js, directory.js, enrollment.js, grades.js, materials.js, payments.js, query.js, reports.js, scheduling.js, sections.js, semesters.js, studentRecords.js, transaction.js
- **backend/routes**  portal.js
- **backend/services**  attendance.js, corrections.js, courses.js, directory.js, enrollment.js, grades.js, password.js, payments.js, reports.js, roster.js, scheduling.js, semesters.js
- **backend/tests/helpers**  databaseIntegrity.js, enrollmentIntegration.js, testDatabase.js
- **backend/tests**  materials.cjs
- **backend/tests/unit**  academicSummary.test.js, architecture.test.js
- **backend/validators**  input.js
- **frontend/src**  App.jsx, PortalPage.jsx
- **frontend/src/components/common**  DataTable.jsx, Pagination.jsx, RequestState.jsx, StatisticCard.jsx, confirmAction.js
- **frontend/src/constants**  navigation.js
- **frontend/src/hooks**  usePortalQuery.js
- **frontend/src/pages**  AcademicAdvisor.jsx, AcademicCorrections.jsx, AdminOverview.jsx, AdminPager.jsx, AdminPortal.jsx, AdminRecords.jsx, CentralActivityHistory.jsx, FacultyAcademic.jsx, FacultyOverview.jsx, Rooms.jsx, SharedRegistration.jsx, StudentCharts.jsx, StudentDashboard.jsx, StudentGradeSheet.jsx, StudyMaterials.jsx
- **frontend/src/services**  academicPolicy.js, academicProgress.js, chartPresentation.js, pdf.js, portalSelectors.js, scheduleExport.js, timetable.js
- **frontend/tests**  chartBrowser.mjs
- **frontend/tests/components**  query.test.jsx
- **mobile**  metro.config.js
- **mobile/src/components**  SectionCard.js
- **mobile/src/hooks**  useResource.js
- **mobile/src/screens**  Courses.js, Home.js, Records.js, Schedule.js, StudentCharts.js
- **mobile/src/services**  academics.js, schedule.js, tuition.js
- **mobile/src/utils**  portal.js
- **mobile/tests/unit**  portal.test.cjs
- **scripts**  architectureAudit.mjs
- **shared**  grades.mjs, records.js, schedule.mjs, semesters.mjs
