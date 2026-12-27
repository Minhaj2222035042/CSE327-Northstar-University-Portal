# Northstar University Portal

The browser runs React with Vite. The Expo application serves students. Both clients call the Express API. MySQL or MariaDB owns durable academic records. The API enforces permissions, resolves schema capabilities and coordinates writes. Clients receive scoped data and use portable selectors for display.

```mermaid
flowchart LR
  Web[React web] -->|Cookie| HTTP[Express API]
  Mobile[Expo student app] -->|Bearer token| HTTP
  HTTP --> Session[Session and actor checks]
  Session --> Reads[Scoped reads]
  Session --> Commands[Domain commands]
  Reads --> Storage[Parameterized queries]
  Commands --> Tx[Transaction and audit]
  Tx --> Storage
  Storage --> DB[(MySQL or MariaDB)]
  HTTP --> Files[Material files and room configuration]
```

## Source map

| Directory | Responsibility |
| --- | --- |
| frontend/src | App manages the session shell and navigation state. PortalPage chooses the actor view. constants/navigation defines menus. |
| frontend/src/pages | Dashboard, grade entry, administration, billing and timetable features. Established feature components stay beside their callers. |
| frontend/src/components/common | Statistic cards, data tables, page controls, request state and the native confirmation helper. |
| frontend/src/context and hooks | Authentication and snapshot state, scoped requests and lifecycle cleanup. |
| frontend/src/services | HTTP transport, academic adapters, selectors, timetable projections, chart presentation and PDF creation. |
| backend/config and middleware | Environment checks, connection pool, session resolution, authorization and safe errors. |
| backend/routes and controllers | Portal endpoint definitions, request parsing, response envelopes and transaction boundaries. portalRoutes.js preserves existing imports. |
| backend/services and validators | Enrollment, directory, attendance, grades, corrections, courses, scheduling, semesters, payments, reports, credentials and input guards. |
| backend/repositories | Bound SQL, row locking, schema-dependent queries and connection lifecycle. |
| backend root | Existing auth and materials HTTP adapters, portal snapshots, academic summaries, assessment, advisor, enrollment rules, classroom state, audit and schema discovery. |
| mobile/src | navigation and screens compose components. auth and api manage sessions and requests. hooks own focused refresh. services project academics, schedules and tuition. |
| shared | Portable grade policy, semester ordering, schedule parsing, enrollment and attendance projections. Metro includes this sibling folder. |
| database and backend/tests | Setup SQL and compatibility scripts, isolated schema fixtures, HTTP and unit tests. |

## Module dependencies

Arrows show calls or imports. The diagram focuses on portal operations. A route binds a domain handler to the mutation controller at registration time.

```mermaid
flowchart TD
  Page[PortalPage] --> Dashboard[Actor dashboard]
  Dashboard --> Charts[StudentCharts and advisor]
  Charts --> Query[usePortalQuery]
  Query --> Client[authService]
  Home[Mobile screens] --> Resource[useResource]
  Resource --> Mobile[Mobile session API]
  Home --> Selectors[shared records]
  Dashboard --> Selectors
  Client --> Router[Portal routes]
  Mobile --> Router
  Router --> Mutation[Mutation controller]
  Router --> Read[Portal controller]
  Mutation --> Service[Selected service]
  Mutation --> Transaction[Transaction helper]
  Service --> Guards[Validators and authorization]
  Service --> Repo[Domain repositories]
  Read --> Summary[Student summaries]
  Summary --> Records[Student records repository]
  Summary --> Grades[Shared grade totals]
  Service --> Rules[Enrollment rules]
  Rules --> Schedule[Shared schedule parser]
```

## Request and data flow

1. Web requests include cookies and combine cancellation with a default ten-second deadline. The transport checks both HTTP status and the JSON success flag. The mobile client sends its own bearer token. Server session middleware resolves the authenticated account before protected handlers run.
2. Student views use the authenticated identity. Admin views pass a selected subject through authorized routes. A selected subject never replaces the acting account. Faculty writes check section ownership and student membership. Administrative enrollment checks capacity, conflicts and prerequisites. Hiding actions in the UI is only a usability measure.
3. The portal snapshot uses a consistent transaction. For students, enrolled sections and public room details have separate projections. The admin workspace can request scoped records. Chart requests include the selected semester for attendance and load completed history for results. The advisor remains student-only.
4. The web query hook keys results by request path, skips hidden or overlapping polls, aborts obsolete requests and clears the session on 401. Mobile refresh follows navigation focus and scopes data to the session API, path and response key. Native storage and browser cookies stay platform-specific.
5. For a grade correction the controller supplies a connection and a command containing the authenticated user, route parameters and body. The service verifies permissions and the correction reason, loads locked records, applies the correction and records the audit event on the same connection. The transaction helper commits or rolls back and releases the connection. Failed requests can have a separate failure event. Readers derive subsequent summaries from published data.
6. Repositories bind values with placeholders. Optional query fragments come from known schema capabilities and fixed role mappings. Keep migrations separate from request handling. File operations have a separate lifecycle because database rollback cannot undo filesystem writes.

## Academic policy and design choices

The grade scale and weighted totals live in shared/grades.mjs. Quality points accumulate before rounding. F counts toward attempted credits and earns no completed credits. Missing inputs can make a GPA unavailable. The result trend includes finalized terms. A transcript or advisor may have a different eligible record set. Mobile uses server summaries. Attendance displays distinguish unmarked sessions and count late arrivals as attended where percentages are shown.

| Principle | Application |
| --- | --- |
| Single responsibility and cohesion | Each command groups the checks and updates for one operation. SQL and chart rendering have separate owners. |
| Open/closed | Register another command with the existing controller or pass a new page-change callback to Pagination. |
| Substitution | Tests supply a pool with the same connection, commit, rollback and release contract as the production pool. |
| Interface segregation | Services receive the relevant command and connection. Display components accept values and callbacks. |
| Dependency inversion | The transaction helper accepts a pool and the HTTP adapter accepts a handler. Portable policies have no dependency on React, Express or MySQL. |

Previously App selected and rendered actor pages inline, charts owned timers and drawing, and portalRoutes combined domain operations with SQL. Now navigation, requests, rendering and persistence can change independently. Existing dashboard, semester selector, timetable, room dialog and searchable control implementations remain shared where workflows coincide. See REFACTORING_REPORT.md for the remaining mixed modules and verification scope.
