# Testing guide

Start XAMPP MariaDB and install the repository dependencies. Follow the [official SQL import guide](DATABASE_SETUP.md) for the development database. Automated mutation tests initialize a separate schema from [northstar_complete_setup.sql](database/northstar_complete_setup.sql).

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
npm.cmd --prefix mobile ci
npm.cmd --prefix backend test
npm.cmd --prefix frontend test
npm.cmd --prefix mobile run test:unit
npm.cmd --prefix mobile test
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
```

## Official schema and browser integration

Create `backend/.env.test` from the example if the file does not already exist. Enter the credentials of a loopback MariaDB account that can create and reset the dedicated test schema. The harness selects `northstar_official_test_db`. It checks a fixture ownership marker before resetting, takes a MariaDB lock while tests run, and never reads table definitions from the development database. For the fixture import, only the two database selectors are redirected in memory. The tracked setup file remains byte-identical.

```powershell
if (!(Test-Path backend/.env.test)) { Copy-Item backend/.env.test.example backend/.env.test }
npm.cmd --prefix backend run test:integration
npm.cmd --prefix frontend run test:e2e
npm.cmd --prefix backend run test:performance
npm.cmd --prefix backend run test:coverage:integration
```

Run these reset commands sequentially. The API suite verifies the official fictional accounts, roles, soft drops, prerequisites, records and shared web/mobile HTTP state. The browser runner starts and stops Vite and Express against the isolated practice fixtures. Follow the [Android setup](docs/MOBILE_SETUP_GUIDE.md) and [device acceptance checklist](README.md#android-acceptance) for on-device checks.
