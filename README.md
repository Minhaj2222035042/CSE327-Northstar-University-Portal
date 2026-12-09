# Northstar University Portal

Northstar runs on React and Vite, Express, and the XAMPP MariaDB server. Student, Faculty, and Admin sign in on the same page with their University ID. The account's database role determines which workspace opens.

## Run locally in PowerShell

Start **MySQL** in the XAMPP Control Panel. From the repository root in VS Code, use one terminal for each application.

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

The dashboards work with the existing XAMPP schema. The [database upgrades](DATABASE_SETUP.md) enable course drops that preserve enrollment history, section terms, invoice records, advisor prerequisites and course-wide availability. See the [feature audit](DATABASE_INTEGRATION_AUDIT.md), [API contract](API_DOCUMENTATION.md), [database schema](DATABASE_SCHEMA.md), [demo credentials](DEMO_LOGIN.md) and [test report](TEST_REPORT.md).

## Checks

```powershell
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
node backend/checkIntegration.js
node backend/checkIntegration.js --legacy
```

The integration script reads schema definitions from the configured database and creates a separate, uniquely named test database for all fixtures and write tests.
