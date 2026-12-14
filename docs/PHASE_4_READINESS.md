# Phase 4 Android readiness

The Express API is ready for native client integration work. The API returns role-scoped academic and financial JSON, calculates weighted GPA and credits, and enforces registration rules independently of the React client. React Native Expo can use the same API and MariaDB schema.

| Story | Available contract | Phase 4 work |
| --- | --- | --- |
| PB11 | Registration and drop endpoints, live seats, enrollment and schedule in the portal snapshot | Implement the mobile screens and show the API's conflict messages. |
| PB09 | Configured prerequisites, active courses, published grades and schedules | Define the ranked, explainable recommendation behavior and its tests. |
| PB10 | Public active section catalog and authenticated snapshot | Build mobile search and filters. Measure list size and add pagination if needed. |
| PB17 | Scoped attendance, published grades, grade points, GPA, CGPA and credits | Build academic views and verify refresh and empty states on Android. |

Configure the native API base URL at build or runtime. An emulator or device must use an address that reaches the local API from its own network. Verify the native HTTP client's cookie persistence and logout behavior early. The current server authenticates an opaque session cookie and its requests can be exercised without browser JavaScript. Revisit authentication only if the Android client's cookie behavior or a deployment requirement calls for a different contract. Keep TLS, secret storage and rate limiting in the rollout checklist.

The next development step is a minimal Expo connectivity and authentication spike after the team verifies the upgraded shared deployment. [API contract](API_DOCUMENTATION.md) · [Database rollout](DATABASE_SETUP.md) · [Remaining backlog](REMAINING_BACKLOG.md)
