# Database setup

The only official setup file is [database/northstar_complete_setup.sql](database/northstar_complete_setup.sql). It creates and selects `northstar_portal_db` on XAMPP MariaDB and imports the fictional demo records. Use the file as tracked from `origin/main`. Web and Android both connect to Express, which is the only application that connects to MariaDB.

## Import with phpMyAdmin

1. Start **MySQL** and **Apache** from the XAMPP Control Panel. Open <http://localhost/phpmyadmin/>.
2. On the server home page, use the **Databases** tab to check whether `northstar_portal_db` already exists. For an existing database, obtain the owner's confirmation before importing. The script creates missing objects and adds fields and fictional records. DDL and view replacement take effect as they run.
3. Return to the server home page and click **Import**. Select **Choose File**, then select `database/northstar_complete_setup.sql` from the project. Use **SQL** as the format and **utf-8** as the file character set.
4. Select **Import** or **Go**. Confirm phpMyAdmin reports success. Refresh the sidebar and select `northstar_portal_db`.
5. Open the **SQL** tab and run the read-only checks below. A fresh setup has 16 tables and one view.

```sql
SELECT DATABASE();
SHOW FULL TABLES;
SHOW COLUMNS FROM enrollments LIKE 'dropped_at';
SHOW COLUMNS FROM sections LIKE 'semester';
SELECT user_id, role, is_active FROM portal_users ORDER BY role;
```

Use `backend/.env.example` for a fresh backend configuration. Keep `DB_NAME=northstar_portal_db` and enter your local credentials in the ignored `backend/.env` file. Start Express using `npm.cmd --prefix backend start`. Open <http://localhost:4000/api/health> and confirm its database name. Continue with the [web and Android startup commands](README.md) and [demo logins](DEMO_LOGIN.md).

The official schema supports section availability, soft dropping, section terms, published grades, invoices and prerequisite rules. Its `courses` table has no course-wide availability field. Manage availability by archiving or restoring individual sections. Adding a course-wide field or changing official demo records requires approval and an upstream contract change. Existing installations with an extra legacy course flag retain backend compatibility.

For automated verification, follow the [testing guide](TESTING_GUIDE.md). The isolated tests initialize a separate marked schema from the official file and leave the development database alone. [Database Git protection](docs/DATABASE_GIT_PROTECTION.md)
