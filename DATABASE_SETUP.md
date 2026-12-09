# Database setup

## Verify XAMPP and the API

Start **MySQL** in the XAMPP Control Panel. From the workspace root in PowerShell, check the existing database using read-only commands.

```powershell
$northstarMysql = 'C:\xampp\mysql\bin\mysql.exe'
& $northstarMysql --no-defaults --protocol=TCP --host=localhost --port=3306 --user=root --database=northstar_portal_db --execute='SELECT DATABASE(), VERSION(); SHOW FULL TABLES;'
```

The workspace was verified against XAMPP MariaDB 10.4.32. Its existing database is `northstar_portal_db`. The app loads `backend/.env` relative to the backend, regardless of the terminal's working directory. The example file records the local values. Change them if the XAMPP port, schema, login, or frontend origin differ on your machine.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
Invoke-RestMethod http://localhost:4000/
Invoke-RestMethod http://localhost:4000/api/health
```

Start the backend first using the commands in the [README](README.md). The root route reports whether Express is running. The health route queries MariaDB and returns HTTP 503 with a connection error code and a diagnostic reference if the database is unavailable. Look up the reference in the backend terminal.

If a development port is already occupied, identify its process before starting a second server.

```powershell
Get-NetTCPConnection -State Listen -LocalPort 3306,4000,5173 -ErrorAction SilentlyContinue |
  Select-Object LocalAddress, LocalPort, OwningProcess
```

Use the same hostname in the browser and API URL. The defaults use `localhost` for both and allow credentials from `http://localhost:5173`.

## Test the upgrade separately

```powershell
npm.cmd --prefix backend ci
node backend/checkIntegration.js
node backend/checkIntegration.js --legacy
```

The script copies schema definitions into a new `northstar_test_*` database and exercises HTTP APIs with fictional data. The default run applies both migrations twice, verifies preservation, and seeds the practice dataset twice. Run `--legacy` while the source is still on the pre-upgrade schema to verify the original database layout. Each run prints the test database name and leaves it available for inspection.

## Apply the upgrade after approval

The SQL expects the existing Northstar starter schema. The original `northstar_portal_xampp.sql` export was unavailable in this workspace. The migration was checked against the live XAMPP schema and a separate database created from its table and view definitions.

After approving the live upgrade, first export a backup. Then pass the target database explicitly when importing the migration.

```powershell
$northstarDatabase = 'northstar_portal_db'
$northstarMysql = 'C:\xampp\mysql\bin\mysql.exe'
$northstarDump = 'C:\xampp\mysql\bin\mysqldump.exe'
$northstarBackup = Join-Path $env:TEMP ('northstar-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.sql')
& $northstarDump --no-defaults --protocol=TCP --host=localhost --port=3306 --user=root --single-transaction $northstarDatabase "--result-file=$northstarBackup"
if ($LASTEXITCODE -ne 0) { throw 'Backup failed. Stop before importing the migration.' }

foreach ($northstarMigration in @('database/northstar_upgrade.sql', 'database/northstar_phase2_upgrade.sql')) {
  Get-Content -Raw $northstarMigration |
    & $northstarMysql --no-defaults --protocol=TCP --host=localhost --port=3306 --user=root "--database=$northstarDatabase"
  if ($LASTEXITCODE -ne 0) { throw "Migration failed: $northstarMigration" }
}
```

The first migration adds account and session tables where needed, audit fields, a course term field, advisor rules, an invoice table, and the enrollment drop marker and index. Phase 2 adds course-wide availability and two payment lookup indexes. Existing academic and financial rows are preserved. Dropping a course marks the enrollment inactive and releases the seat. The enrollment can be restored before academic records lock the section.

Demo account creation is separate from the migration. After approving those inserts on the target database, run the seed command. It reads its connection settings from `backend/.env` and verifies the database name against the explicit argument.

```powershell
node backend/seedDemo.js northstar_portal_db
```

The command prints the actual IDs it created or reused. Restart the backend after changing environment settings. Start the frontend and sign in using [DEMO_LOGIN.md](DEMO_LOGIN.md).

Use the expanded practice seed on a migrated test database. Replace the sample value with the disposable schema you intend to populate.

```powershell
$northstarDemoTarget = 'northstar_test_example'
$env:DB_NAME = $northstarDemoTarget
try { node backend/seedDemo.js $northstarDemoTarget --phase2 }
finally { Remove-Item Env:DB_NAME -ErrorAction SilentlyContinue }
```
