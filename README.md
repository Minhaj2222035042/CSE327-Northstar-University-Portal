# Northstar University Portal

Northstar is a CSE327 project for managing university courses, enrollment, teaching and payments. Students, faculty and administrators sign in with a University ID on the web. Students can also use the Android app. Both clients use the same Express API, which checks the account role and accesses MariaDB.

## Workspaces

| Role | Main tasks |
| --- | --- |
| Student | Register for or drop sections, check schedules and classrooms, download study materials, review published grades and invoices, and explore course recommendations. |
| Faculty | Review assigned sections and rosters, record attendance, share lecture materials and manage grades. |
| Admin | Manage accounts, course prerequisites, sections and room assignments. Review student payments, manage payroll and correct academic records. |

The Course Advisor uses published academic history, enrollment, prerequisites, available seats and timetable conflicts. Recommendations do not enroll the student. Administrators can archive or restore individual sections. For room scheduling, include the building code, term and full meeting times. Add verified directions under **Sections > Manage classroom information**.

## Technology and repository layout

| Directory | Contents |
| --- | --- |
| [backend](backend/) | Node.js and Express API. See the [route definitions](backend/routes/portal.js) for HTTP methods and paths. |
| [frontend](frontend/) | React web application built with Vite |
| [mobile](mobile/) | React Native and Expo Android application |
| [database](database/) | Official MariaDB setup and supporting SQL |
| [shared](shared/) | Grade, record, schedule and semester logic |
| [scripts](scripts/) | Architecture checks and database protection scripts |
| [docs](docs/) | [Database verification and Git hook instructions](docs/DATABASE_GIT_PROTECTION.md) |

## Local installation

Install Git, a recent Node.js LTS release with npm, and XAMPP with Apache and MariaDB. Run these PowerShell commands from the repository root. The copy steps preserve existing settings.

~~~powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
~~~

### Set up XAMPP

1. Start **Apache** and **MySQL** in XAMPP and open [phpMyAdmin](http://localhost/phpmyadmin/).
2. Check for `northstar_portal_db`. If it exists, back up the database and `backend/storage/materials` together and obtain the owner's approval before importing. The script changes schema objects and adds fictional records.
3. For a fresh installation, select **Import** on the server home page. Choose [northstar_complete_setup.sql](database/northstar_complete_setup.sql), SQL format and UTF-8. Run the import. The script creates and selects the database.
4. Select `northstar_portal_db` and run `SHOW FULL TABLES;` in the SQL tab. A fresh import should show 16 tables and one view.
5. Set `DB_NAME=northstar_portal_db` and the local MariaDB connection details in `backend/.env`. Keep `FRONTEND_ORIGIN=http://localhost:5173` and set `VITE_API_URL=http://localhost:4000/api` in `frontend/.env`. Keep private settings out of Git.

### Run the web portal

Start Express in one terminal.

~~~powershell
npm.cmd --prefix backend start
~~~

Check the database name at [API health](http://localhost:4000/api/health). In a second terminal, start Vite.

~~~powershell
npm.cmd --prefix frontend run dev -- --host localhost --strictPort
~~~

Open [Northstar](http://localhost:5173) and sign in with an active account provided by the project team.

## Android

Install Android Studio, the Android SDK and JDK 17. Configure `ANDROID_HOME`, start an emulator and confirm it appears in `adb devices`. With Express running on the host, use the emulator's host address.

~~~powershell
npm.cmd --prefix mobile ci
$env:EXPO_PUBLIC_API_URL = 'http://10.0.2.2:4000/api'
$env:EXPO_PUBLIC_ALLOW_HTTP = 'true'
npm.cmd --prefix mobile run android
~~~

For Expo Go with SDK 56 support, run `npm.cmd --prefix mobile start` and press **a**. For a phone on a trusted network, bind Express to the computer's LAN address using `HOST` in the backend environment, restart it and substitute that address for `10.0.2.2`. Restart Metro after changing the URL.

Use HTTPS for production and disable cleartext HTTP. Check the preview address in [eas.json](mobile/eas.json) before building. The preview profile produces an APK and production produces an Android App Bundle. Keep signing keys and private values out of public Expo settings.

## Verification

After installing the corresponding dependencies, run the backend unit tests, web tests, mobile tests and web build from the repository root.

~~~powershell
npm.cmd --prefix backend test
npm.cmd --prefix frontend test
npm.cmd --prefix mobile run test:unit
npm.cmd --prefix mobile test
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
~~~

**Database tests reset fixture data.** For an isolated test server, copy `backend/.env.test.example` to `backend/.env.test` if absent. Configure a loopback MariaDB account authorized to create and reset only the dedicated `northstar_official_test_db` schema. Run these commands sequentially with Chromium available for browser tests.

~~~powershell
npm.cmd --prefix backend run test:integration
npm.cmd --prefix frontend run test:e2e
npm.cmd --prefix backend run test:performance
~~~

### Android acceptance

Use isolated test accounts and fixture data for these checks. The advisor credit budget is a planning preference. Section terms come from the recorded schedule.

- [ ] Launch or install the app. Check Student sign-in, invalid credentials and Faculty/Admin rejection.
- [ ] Check bottom tabs, Android back behavior, scrolling, keyboard and accessibility sizing.
- [ ] Search by course code/title. Try teaching-department, credit, seat and section filters. Open course and section details and refresh an empty result.
- [ ] Register after confirming. Compare MySQL, the mobile schedule, web Student dashboard and Faculty roster. Attempt a duplicate or conflicting section.
- [ ] Drop after confirming. Compare schedule, roster and released seat. Confirm cancel leaves the registration intact.
- [ ] Mark attendance and publish a grade from the Faculty portal. Compare Android history, attendance percentage, GPA and CGPA to the web view. Confirm draft grades remain private.
- [ ] Verify a fictional tuition payment from the Admin portal and refresh the Android billing view.
- [ ] Change catalog availability from the Admin portal. Refresh Courses and Advisor. Confirm status, reasons, schedule suggestions and the handoff to registration.
- [ ] Restart the app. Confirm session restoration and refreshed records. Test offline startup, timeout, reconnect, expiration and logout.

## Reference guides

- [Architecture](ARCHITECTURE.md), [web API](docs/API_DOCUMENTATION.md) and [database schema](DATABASE_SCHEMA.md)
- [Android setup](docs/MOBILE_SETUP_GUIDE.md), [mobile API](docs/MOBILE_API_DOCUMENTATION.md) and [APK and App Bundle builds](docs/ANDROID_BUILD_GUIDE.md)
- [Course Advisor](docs/COURSE_ADVISOR_METHODOLOGY.md), [classrooms](docs/CLASSROOMS.md) and [study materials](STUDY_MATERIALS.md)
- [Test environment](TESTING_GUIDE.md) and [test cases](TEST_CASES.md)

## Team

CSE327 contributors identified in Git history include Jonayed Hasan Khan, Meherun Nessa Mithila and Minhajul Azam.
