# Phase 3 implementation test report

Verified on Windows PowerShell with Node 26.15.0, XAMPP MariaDB 10.4.32 and Chromium. The aggregate test command passed **82 tests**. All database mutations and migration runs used fictional fixtures in `northstar_portal_test_db`.

| Suite | Passed | Failed | Skipped | Blocked | Time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Backend unit and HTTP contract | 16 | 0 | 0 | 0 | 0.92 s |
| Frontend unit and React components | 55 | 0 | 0 | 0 | 9.56 s |
| MySQL HTTP integration and integrity | 3 | 0 | 0 | 0 | 4.13 s |
| Chromium end to end | 8 | 0 | 0 | 0 | 16.7 s |
| Separate legacy-schema compatibility | 2 | 0 | 0 | 0 | 1.35 s |

The frontend count includes 36 service tests and 19 component tests. The MySQL runner counts a cross-actor parent test and two subtests for integrity and enrollment rules. Backend syntax, frontend lint and the Vite production build passed. Vite reported 52 transformed modules and a 771 ms build. The built JavaScript contains none of the searched legacy fixture markers.

## Acceptance evidence

| Workflow | Observed result |
| --- | --- |
| Registration and timetable | Student registration persisted, updated the roster and seat count, and appeared in the timetable. Dropping freed the seat. Missing or failed prerequisites, overlapping schedules, concurrent clashes and a failed batch were rejected. Adjacent meetings and different named terms were allowed. |
| Attendance | Faculty opened an existing session, edited Present to Late, and saved a single mark. Student saw the dated Late entry and the updated percentage. SQL and audit assertions checked the row, editor ID, timestamp, and prior and new marks. Unassigned Faculty received 403. |
| Grade publication | Drafts stayed private. A published grade appeared in the Student Grade Sheet, and the browser displayed the server-derived semester GPA. Unit tests verified weighted GPA and CGPA, failed credits, empty grades and missing credits. Faculty snapshots omit cross-student summaries. |
| Payment verification | Admin verification changed the payment record. The Student ledger displayed Verified and the recorded invoice total. The pending invoice balance stayed governed by invoice status. |
| Admin section management | Creation, assignment, role-scoped visibility, capacity edits and concurrent registration were exercised against MariaDB. Existing registrations and audit history persisted across backend restart. |

## Coverage

| Scope | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| Frontend | 70.11% | 58.02% | 65.05% | 71.81% |
| Backend unit | 33.86% | 88.13% | 35.89% | 33.86% |
| Backend with MariaDB | 90.26% | 79.50% | 90.90% | 90.26% |

Local security verification included valid and invalid sessions, role changes, expiry, cross-user and cross-section permissions, password handling, error disclosure and parameter binding review. Deployment verification is pending live migration approval. Native cookie lifecycle, throttling, an official maximum credit load and fee rate selection remain follow-up items.

A read-only check of the local starter schema verified the existing Student, Faculty and Admin demo passwords against their stored hashes. The Student and Faculty profiles were linked. No account provision or password change was required. [Demo login instructions](../DEMO_LOGIN.md)

Run the same suites with the [Windows test commands](../TESTING_GUIDE.md). HTML coverage and Playwright artifacts are listed in that guide. The [previous QA report](../TEST_REPORT.md) retains earlier security, performance and regression evidence.
