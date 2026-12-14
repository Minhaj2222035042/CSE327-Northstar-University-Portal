# Phase 3 security verification

Verification used only local processes and fictional accounts in `northstar_portal_test_db`. The production or development login flows were excluded from write testing.

| Area | Evidence and outcome |
| --- | --- |
| Password handling and response fields | The HTTP unit suite verified scrypt authentication and the public login shape using a fictional account. The HTTP response contains the public ID, name and role. Source review confirmed random salts for seeded accounts and timing-safe password comparison. |
| Session cookies and expiry | HTTP and MySQL checks covered missing or malformed cookies, expired sessions, account deactivation, restoration, logout and restart persistence. The session row holds a SHA-256 hash. The cookie is HttpOnly and SameSite=Lax. Secure is enabled in production configuration. |
| Roles and ownership | All registered Admin mutation routes returned 401 for guests and 403 for Student and Faculty sessions. Real API checks exercised Student ownership, Faculty section assignment and private profile, academic and financial data. Chromium verified role selection cannot switch a Student into Admin. |
| CORS and request origin | The allowed origin was returned for an approved sign-in. A request from a different origin was denied at the write boundary. Cross-origin behavior was checked locally. |
| SQL parameter binding | Read the live route and snapshot SQL. Values from requests are passed through mysql2 parameter binding. Interpolated table identifiers come from a fixed directory map, and optional query fragments come from schema capabilities. This was a defensive code review. |
| Browser rendering and storage | React renders user-provided names, notes and history as text. The inspected application sources contain no raw HTML injection sink. Browser storage persists the sign-out marker. Session cookies are managed through the browser cookie jar. |
| Errors and secrets | Unit tests covered opaque error returns and diagnostic references on database errors. The repository tracks example environment files with empty database passwords. Seed credentials are published fictional fixtures and should be used only for practice accounts. |
| Repeated failures | Incorrect-password requests consistently returned 401. The application does not implement throttling. See NS-306 in the [bug report](BUG_REPORT.md). |
| Dependencies | The backend production audit returned zero advisories. The full installation reported zero after the coverage-tool dependency overrides were applied. |

Remaining checks include production HTTPS and proxy configuration, automated dependency policy, rate limiting, and broader defensive rendering tests on all user-entered fields.
