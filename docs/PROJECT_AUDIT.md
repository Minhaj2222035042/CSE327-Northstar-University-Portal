# Northstar project audit

## Repository and database at intake

The active branch is `database-integration`. The previous Phase 3 QA changes were present in the worktree. The React application uses a centralized Fetch client and an authenticated portal snapshot. Express uses mysql2 transactions against a shared MariaDB schema and opaque cookie sessions with salted scrypt passwords. Node's test runner, Vitest, React Testing Library, c8 and Playwright were already configured.

Read-only metadata from local XAMPP confirmed MariaDB 10.4.32 on port 3306 and the starter `northstar_portal_db`. It has the academic, enrollment, financial, audit and authentication tables plus `v_section_enrollment`. The live starter schema still lacks the additive invoice, prerequisite, term and drop features. This audit describes the earlier starter installation. Current testing imports the official setup into an isolated fixture. See [setup](../DATABASE_SETUP.md). Observed schedule examples were `Sun / Tue 10:00-11:30` and `Mon / Wed 13:00-14:30`.

The official presentation states that enrollment enforces prerequisites and rejects scheduling clashes. Its charter and novelty slides give different tuition rates. The existing invoice amounts and statuses are the usable billing policy. The presentation's sign-up and email sign-in language exceeds PB03's existing University ID login scope.

## Backlog status before implementation

Prior verification evidence comes from the existing [test report](../TEST_REPORT.md). A fresh verification run is tracked in [the implementation test report](TEST_REPORT.md).

| Backlog | Feature | Status | Evidence and gap |
| --- | --- | --- | --- |
| PB15 | Grade Sheet and GPA | Complete and verified | Grade Sheet uses role-scoped published records. Existing tests demonstrate draft privacy and credit-weighted GPA. |
| PB03 | Secure login, role guards and restoration | Complete and verified | All three roles have HTTP and Chromium coverage. Session ownership and expiry are checked in Express. Application-level login throttling and deployment configuration are follow-up work. |
| PB04 | Database catalog, sections, search and prerequisites | Complete and verified | Active React pages use the shared snapshot. Prerequisites appear when configured. The standalone public catalog returns current seat counts. |
| PB05 | Enrollment, drop, capacity and duplicate checks | Partially implemented | Transactions, capacity and soft drops have MySQL evidence. Backend conflict and prerequisite decisions were missing. A maximum credit load is unspecified. |
| PB07 | Faculty roster, draft grading and publication | Complete and verified | Real HTTP and browser workflows cover scoped rosters, draft privacy and publication. The recorded Grade Sheet uses the existing A through F points. |
| PB08 | Admin course and section management, payments and audit | Complete and verified | Existing HTTP, SQL and UI tests exercise directory management, faculty assignments, timetable entries, payment verification, and audit records. |
| PB14 | Student attendance summary and history | Partially implemented | The API supplies own attendance dates and marks. The UI showed totals alone. |
| PB16 | Faculty attendance creation, editing and history | Partially implemented | Date input and Change History exist. Discovering previously recorded dates required manual entry. |
| PB06 | Weekly timetable and fee ledger | Partially implemented | Schedule and invoice ledger already read from MySQL. The routed Billing page lacked a total invoice amount. Invoices are independent of payment review and require the existing upgrade. |
| PB09 | Explainable course advisor expansion | Partially implemented | Web what-if prerequisite checks exist. Ranked recommendations belong to Phase 4. |
| PB10 / PB11 / PB17 | Android catalog, registration and records | Missing | Phase 4 scope. |

## Production and legacy code

- The live Student, Faculty and Admin entry points are connected to the same React context and real API. The authoritative rows are in MariaDB.
- Legacy prototype pages and services coexist with the routed implementations. Local-store academic migration and fictional datasets are referenced by tests. Active selectors and academic pages shared grading/date utilities with the prototype module. Separating those live imports prevents the production client from depending on prototype records.
- The live app persists a local sign-out marker. Tokens and academic or financial data are absent from the current production localStorage path.
- Use the existing additive migrations and the approved fixture database for verification. The new attendance views can use the existing snapshot fields. Registration can reuse saved schedules, course rules and published grades.
