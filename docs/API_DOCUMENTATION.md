# Northstar REST API

Local base URL is `http://localhost:4000/api`. Send JSON with `Content-Type: application/json` for requests with a body. The browser sends cookies with `credentials: "include"`. The configured Vite origin is allowed. Session cookies are HttpOnly, SameSite=Lax, and Secure in production. Sessions last eight hours.

## Endpoints

| Method and path | Role | Request and successful result |
| --- | --- | --- |
| `GET /` (outside the API prefix) | Public | Express service status. |
| `GET /health` | Public | Database connectivity and selected development schema name. Database failures return 503 with a diagnostic reference. |
| `POST /auth/login` | Public | `{ userId, password, role? }`. Sets the session cookie and returns `{ success, user: { id, name, role } }`. |
| `GET /auth/me` | Authenticated | Returns the signed-in user. |
| `POST /auth/logout` | Session cookie optional | Revokes the session when possible and clears the cookie. |
| `GET /sections` | Public | `{ success, sections }` with active offerings, credits, schedule, faculty name, capacity, enrolled count and available seats. |
| `GET /portal` | Authenticated | `{ success, data }`. Contains profiles, courses, sections, enrollments, attendance, grades, payments, audit records and schema capabilities scoped by role. |
| `PATCH /profiles/me` | Student or Faculty | `{ email?, phone? }`. At least one field. An empty string clears that contact field. University ID, name, designation and department are protected. |
| `POST /registrations` | Student or Admin | `{ sectionIds: [id, ...], studentId? }`. A Student may only register their own ID. Admin supplies the target Student ID. Returns `registeredSections` on success. |
| `PATCH /registrations/:sectionId/drop` | Student or Admin | `{ studentId? }`, with the same ownership rules. Requires the complete official setup. Retains the enrollment row. |
| `PUT /sections/:sectionId/attendance` | Assigned Faculty or Admin | `{ facultyId?, date: "YYYY-MM-DD", marks: { studentId: "Present" } }`. Submit every enrolled student with Present, Late or Absent. Admin supplies the assigned Faculty ID. |
| `PUT /sections/:sectionId/grades` | Assigned Faculty or Admin | `{ facultyId?, grades: { studentId: "A" }, publish: false }`. Partial drafts are allowed and an empty grade clears that draft entry. Publication requires valid letters for the full roster and locks the section's academic records. |
| `POST /students/me/payments` | Student | `{ amount, date, reference }`. Submits a positive BDT amount and unique reference as Pending and returns `paymentId`. Identity comes from the session. |
| `POST /admin/sections` | Admin | `{ id?, code, title, section, capacity, schedule?, room?, semester? }`. Omit ID to create. Returns `sectionId`. |
| `PATCH /admin/sections/:sectionId` | Admin | Either `{ active }` or `{ facultyId }`. Use `null` to clear assignment. |
| `PUT /admin/directory/:directory/:id` | Admin | Directory is `students` or `faculty`. `{ name, email?, phone?, department?, designation?, mode? }`. The UI sends `create` or `update` for protection against mistaken overwrites. |
| `PATCH /admin/directory/:directory/:id/account` | Admin | `{ active: true }` or `{ active: false }`. Applies to an existing account with the directory role. Deactivation expires current sessions. |
| `PUT /admin/courses/:code` | Admin | `{ title, credits, mode? }`. Blank or null credits represent unspecified credits. |
| `PATCH /admin/courses/:code/availability` | Admin | `{ active }`. Requires Phase 2. Closing a course blocks new registration and leaves existing students' records available.  Returns 409 on the official schema, which uses section availability. |
| `PATCH /admin/student-payments/:paymentId` | Admin | `{ status: "Verified" or "Rejected", note }`. Only a Pending record can be reviewed. |
| `POST /admin/faculty-payments` | Admin | `{ facultyId, month: "YYYY-MM", type, basic, allowance, deduction, method? }`. Returns `paymentId` for the Pending item. |
| `PATCH /admin/faculty-payments/:paymentId` | Admin | `{ date: "YYYY-MM-DD", reference }`. Marks a Pending item Paid. |

## Response and authorization rules

- Successful writes return `{ success: true }` plus identifiers or a message where applicable. A request failure returns `{ success: false, message, reference? }`. Typical statuses are 400 for invalid input, 401 for expired or absent auth, 403 for insufficient access, 404 for missing records, 409 for conflicts or an unavailable optional schema feature, and 503 for database/service failures.
- Student snapshots contain only their own enrollment, attendance marks, published grades, invoices and payments, plus catalog information. Draft grades and other Student profiles are excluded.
- Faculty snapshots include rosters and academic data for assigned sections and only their own payroll. Roster profiles exclude private contact fields.
- Admin snapshots include directory account states, active enrollments, historical enrollment status, academic records, payment queues, and activity history. Admin actions in a Student or Faculty context retain the signed-in Admin identity for auditing.
- Private dashboard reads stay on `GET /portal` to keep cross-page state consistent without duplicate route families. See [schema](../DATABASE_SCHEMA.md) for the underlying keys and relationships.

## Registration rules

The server checks course and section availability, existing enrollment, capacity, configured prerequisites, and schedule conflicts for Student and Admin registrations. It checks the whole batch inside the current transaction. A failed rule returns HTTP 409 with a message the client can display. An unknown section returns 404.

Configured entries in `advisor_rules` are all required for enrollment. A prerequisite is satisfied by a published non-failing grade in that course. The existing grade scale treats `F` as failing. Draft grades do not qualify. Only rules recorded in the official schema can be enforced.

Supported recurring schedule examples are `Sun / Tue 10:00-11:30`, `Wed 2:00 PM-3:30 PM` and `Mon 09:00-10:00; Thu 13:00-14:00`. Adjacent meetings can share a boundary. Comparisons apply to active enrollments in the same term or where a term is unspecified. A start-only entry blocks that known start time. TBA and uninterpretable text provide no conflict information.

## Academic and financial records

- Attendance session entries have `sectionId`, `date` and `marks` keyed by Student ID. Dates are calendar strings. The Student view divides Present marks by recorded marks. Late appears separately.
- Published grade entries contain `sectionId`, `semester`, `publishedAt` and `grades`. The snapshot includes `gradePoints` and `academicSummaries` with `studentId`, numeric or null `cgpa`, `gradedCredits`, `completedCredits`, `coursesGraded` and `semesters`. A semester item has `semester`, numeric or null `gpa`, and the same credit and course measures. Students receive their own summary, Admins receive the visible student summaries, and Faculty receive an empty summary list. GPA is credit weighted from published grades. An `F` contributes zero points and does not earn completed credits. A null GPA indicates missing credits or no graded courses.
- Invoice totals come from recorded amounts. The outstanding balance sums Pending invoices. Payment verification changes the payment history and leaves independently managed invoice status under the existing billing policy.
- Browser clients should send session cookies with every authenticated request. A future native client should retain and clear the opaque session cookie through its HTTP client and verify this behavior on Android. See [Phase 4 readiness](PHASE_4_READINESS.md).

Database setup uses [the official SQL import](../DATABASE_SETUP.md). On this schema, use `PATCH /admin/sections/:sectionId` to archive or restore a section. The earlier course-wide availability endpoint reports HTTP 409.
