# Phase 3 testing guide

Use Windows PowerShell from the repository root with Node.js 26 or a compatible version supported by the lockfiles. Start XAMPP MariaDB for the integration, browser and performance suites. The frontend unit and component tests and backend HTTP unit tests can run without MariaDB.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend exec -- playwright install chromium
```

## Tests without a database

```powershell
npm.cmd --prefix backend run test:unit
npm.cmd --prefix frontend run test:unit
npm.cmd --prefix frontend run test:components
npm.cmd --prefix frontend run test:regression
npm.cmd --prefix backend run test:coverage
npm.cmd --prefix frontend run test:coverage
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
```

## Isolated database tests

Obtain approval from the local database owner before running reset commands. Create the ignored fixture configuration once and enter local test connection credentials in that file.

```powershell
if (!(Test-Path backend/.env.test)) {
  Copy-Item backend/.env.test.example backend/.env.test
}
```

Keep `DB_NAME=northstar_portal_test_db`. Only loopback hosts are accepted. The account needs to read table and view definitions from the installed `northstar_portal_db` and create and reset `northstar_portal_test_db`. The initializer clones a fixed list of schema definitions, imports the existing two migrations in order, and uses fictional fixture rows. It checks the selected database on the connection, verifies an ownership marker before any reset, and takes a MariaDB named lock for the duration of the suite. An existing database with the same name and no marker causes an immediate failure. The test server also checks the marker before listening.

Each of these commands resets the marked fixture database. Run them sequentially.

```powershell
npm.cmd --prefix backend run test:integration
npm.cmd --prefix backend run test:coverage:integration
npm.cmd --prefix backend run test:performance
npm.cmd --prefix frontend run test:e2e
npm.cmd --prefix frontend run test:all
```

The integration command includes the authentication, authorization, persistence, database integrity and cross-actor checks. The browser runner starts and stops Vite on port 5310 and Express on an allocated loopback port. Chromium uses separate browser contexts. Each mutation scenario uses distinct fixture records within a freshly seeded run. `test:all` runs frontend, backend, upgraded database and browser tests. Coverage, lint, performance, legacy compatibility and the production build have separate commands.

For an installed pre-upgrade starter schema with the original account tables, run this compatibility check.

```powershell
node backend/checkIntegration.js --reset-test-db --legacy
```

## Results

- Frontend combined unit and component HTML coverage is at `frontend/coverage/index.html`.
- Backend HTTP unit HTML coverage is at `backend/coverage/index.html`. The MySQL-backed coverage run writes `backend/coverage/integration/index.html`.
- Chromium writes `frontend/playwright-report/index.html`. Failure screenshots and traces are in `frontend/test-results`.
- Consult the [case catalog](TEST_CASES.md), [execution results](TEST_REPORT.md), and [bug report](BUG_REPORT.md).
