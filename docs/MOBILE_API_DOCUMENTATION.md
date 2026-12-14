# Mobile API

Set the mobile base URL to the Express backend. The app adds `/api` when your configured URL omits it. The app sends JSON and supplies `Authorization: Bearer <token>` on authenticated requests. The web portal uses its existing HTTP-only cookie. Both session variants use the same MySQL table, account checks, expiry and revocation. Stored hashes are transport-specific. Auth and personalized responses use `Cache-Control: no-store`.

| Method and path | Input | Success response |
| --- | --- | --- |
| `POST /auth/mobile/login` | `{ "userId": "<Student ID>", "password": "<password>" }` | `{ success, user: { id, name, role }, token }` |
| `GET /auth/me` | Bearer | `{ success, user }` |
| `POST /auth/logout` | Bearer | `{ success }` and revocation of that session |
| `GET /portal` | Bearer | `{ success, data }` with authorized profile, catalog, enrollment, attendance, grades and billing |
| `POST /registrations` | `{ "sectionIds": ["<section ID>"] }` | `{ success, message, registeredSections }` |
| `PATCH /registrations/:sectionId/drop` | URL-encoded section ID | `{ success }` |
| `GET /students/me/recommendations` | Optional `semester` and integer `creditBudget` from 1 through 99 | `{ success, terms, semester, recommendations, suggestedSections, totalRecommendedCredits, constraints }` |

The Student ID comes from session identity when omitted for the registration and drop routes. The advisor always uses session identity. Snapshot sections include current seat usage, raw schedule text and normalized weekly meetings for the native dashboard. Grades and grade points come from published records. The attendance denominator comprises the Student's recorded marks. Billing exposes invoice capability separately so clients can distinguish an unavailable ledger from a zero balance.

Failures use `{ success: false, message, reference? }`. HTTP 400 covers invalid requests, 401 covers invalid or expired credentials, 403 covers permission denials, 404 covers unknown sections or enrollments, and 409 covers enrollment constraints. HTTP 503 indicates database availability or schema issues. The app provides retry for connectivity and refreshes related reads after enrollment changes and when screens regain focus. [Advisor response semantics](COURSE_ADVISOR_METHODOLOGY.md)

```mermaid
sequenceDiagram
    actor Student
    participant Android
    participant Express
    participant MariaDB
    Student->>Android: Select and confirm section
    Android->>Express: POST registrations with bearer and section ID
    Express->>MariaDB: Validate and write within transaction
    MariaDB-->>Express: Commit or reject
    Express-->>Android: Success or validation message
    Android->>Express: Refresh Student portal snapshot
```
