# Northstar University Portal

Northstar runs on React and Vite, Express, and the XAMPP MariaDB server. Student, Faculty, and Admin sign in on the same page with their University ID. The account's database role determines which workspace opens.

## Run locally in PowerShell

Start **MySQL** in the XAMPP Control Panel and follow the [official phpMyAdmin setup](DATABASE_SETUP.md). From the repository root in VS Code, use one terminal for each application.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
npm.cmd --prefix backend ci
npm.cmd --prefix backend start
```

```powershell
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run dev -- --host localhost --strictPort
```

Open the portal at <http://localhost:5173>. Check the API at <http://localhost:4000/> and its database connection at <http://localhost:4000/api/health>.

React sends credentialed requests to the Express API using `VITE_API_URL`. Express verifies the session and role, applies enrollment and academic rules, and reads or writes the shared MariaDB database. The [official database setup](DATABASE_SETUP.md) enables soft drops, section terms, invoice records and configured prerequisites. Administrators archive or restore individual sections. See the [project audit](docs/PROJECT_AUDIT.md), [API contract](docs/API_DOCUMENTATION.md), [database schema](DATABASE_SCHEMA.md), [demo credentials](DEMO_LOGIN.md) and [Phase 3 completion report](docs/PHASE_3_COMPLETION_REPORT.md).

## Phase 3 testing

```powershell
npm.cmd --prefix frontend test
npm.cmd --prefix backend test
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
```

The API integration and Chromium suites reset an explicitly configured `northstar_official_test_db`. Follow the [PowerShell testing guide](TESTING_GUIDE.md) before running them. See the [test plan](PHASE3_TEST_PLAN.md), [execution report](docs/TEST_REPORT.md), [remaining backlog](docs/REMAINING_BACKLOG.md), and [Phase 4 readiness](docs/PHASE_4_READINESS.md).

## Phase 4 Android and Course Advisor

The Expo Student app lives in [mobile/](mobile/README.md). It uses the existing Express API and MariaDB database for registration, schedule, academic records and billing. The Student Course Advisor uses a shared backend for the browser and Android.

- [Project audit](docs/PHASE4_PROJECT_AUDIT.md)
- [Windows and Android setup](docs/MOBILE_SETUP_GUIDE.md)
- [Mobile API](docs/MOBILE_API_DOCUMENTATION.md)
- [Course Advisor methodology](docs/COURSE_ADVISOR_METHODOLOGY.md)
- [Android builds](docs/ANDROID_BUILD_GUIDE.md)
- [Implementation and sprint status](docs/PHASE4_IMPLEMENTATION_REPORT.md)
- [Test results and Android checklist](docs/PHASE4_TEST_REPORT.md)
- [Phase 5 readiness](docs/PHASE5_READINESS.md)

See the [database standardization report](docs/DATABASE_STANDARDIZATION_REPORT.md) and [database Git protection](docs/DATABASE_GIT_PROTECTION.md) before committing or pushing changes to the official setup file.
