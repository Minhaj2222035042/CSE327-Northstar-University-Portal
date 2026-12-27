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
