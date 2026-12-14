# Phase 4 test report

These Phase 4 results are historical. Current commands use the [official schema fixture](../TESTING_GUIDE.md). The live MariaDB database was inspected read-only. Mutation tests use `northstar_phase4_test_db` and fictional accounts. The integration and browser commands rebuild that isolated schema. Run them sequentially because the fixture uses a database lock.

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix backend run test:integration
npm.cmd --prefix frontend run test:e2e
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
npm.cmd --prefix mobile run test:unit
npm.cmd --prefix mobile test
Set-Location mobile
npx.cmd expo export --platform android --max-workers 2
```

| Executed check | Result |
| --- | --- |
| Read-only development API and schema | Health 200 on `northstar_portal_db`, two active catalog sections returned, unauthenticated snapshot 401 |
| Backend unit suite | 19 passed |
| MariaDB-backed backend integration | 3 passed, including the shared workflows below |
| Web unit and component suite | 55 passed |
| Web Chromium integration | 8 passed |
| Vite production build | Passed |
| Web lint | Passed |
| Mobile Node unit suite | 3 passed |
| Mobile Jest and React Native Testing Library | 6 passed |
| Android Metro export | Passed. Hermes JS bundle and assets produced. |
| Expo Android prebuild | Passed with SDK 56 template `56.0.38` |
| Android Gradle and device acceptance | `:app:assembleRelease` stopped because Java was unavailable. `adb devices` could not run. There is no APK or AAB. |

## Web and mobile synchronization

| Workflow | Evidence |
| --- | --- |
| A. Register | Mobile bearer registration updates MariaDB. The cookie-authenticated Student snapshot and Faculty roster show the enrollment and remaining seats update. |
| B. Drop | The native API updates the SQL drop timestamp. Both Student snapshots and Faculty roster omit the student-section enrollment after refresh. |
| C. Attendance | Faculty publishes attendance using the same API used by the web portal. A bearer-authenticated refresh returns the updated mark. |
| D. Grades | Draft is excluded and publication returns the same published grade and weighted GPA/credits via browser cookie and mobile bearer. Data persists after an Express restart. |
| E. Payment | Admin verifies a fictional payment. A bearer refresh returns the verified status and it matches SQL. |
| F. Catalog and Advisor | Admin disables a fictional course. The refreshed bearer catalog and Advisor omit the offering. |

## Authorization and storage

The test suite exercises missing, malformed, revoked and expired sessions, wrong credentials, attempts to enter the mobile path with a Faculty or Admin account, Student-only recommendations, ownership on enrollment, private payments and draft grade exclusion. Registration conflict and prerequisite checks cover the shared mutation route. SQL input is bound through prepared statements. Native storage is reviewed as SecureStore-only for the session. The password is held in the login form during entry and request submission. A string scan of the exported Android bundle found none of the database environment-variable names, the MariaDB driver name or the live database name. Android secure storage behavior remains pending device verification.

## Android acceptance checklist

Use a compatible Expo Go installation or the local debug build. Use fictional accounts and an authorized test environment with the existing schema upgrades. Record device model or AVD, API level, app build, outcome and any screenshots.

- [ ] Launch or install the app. Check Student sign-in, invalid credentials and Faculty/Admin rejection.
- [ ] Check bottom tabs, Android back behavior, scrolling, keyboard and accessibility sizing.
- [ ] Search by course code/title. Try teaching-department, credit, seat and section filters. Open course and section details and refresh an empty result.
- [ ] Register after confirming. Compare MySQL, the mobile schedule, web Student dashboard and Faculty roster. Attempt a duplicate or conflicting section.
- [ ] Drop after confirming. Compare schedule, roster and released seat. Confirm cancel leaves the registration intact.
- [ ] Mark attendance and publish a grade from the Faculty portal. Compare Android history, attendance percentage, GPA and CGPA to the web view. Confirm draft grades remain private.
- [ ] Verify a fictional tuition payment from the Admin portal and refresh the Android billing view.
- [ ] Change catalog availability from the Admin portal. Refresh Courses and Advisor. Confirm status, reasons, schedule suggestions and the handoff to registration.
- [ ] Restart the app. Confirm session restoration and refreshed records. Test offline startup, timeout, reconnect, expiration and logout.

Device execution remains pending. [Android procedures](ANDROID_BUILD_GUIDE.md)
