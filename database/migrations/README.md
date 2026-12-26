# Database Migrations

Northstar University Portal

## 001 - Faculty Profile Enhancement

File: `001_faculty_profile.sql`

### Changes

- Added emergency_contact.
- Added date_of_birth.
- Added educational_qualification.
- Added profile_picture.
- Added profile_picture_mime.

### Purpose

Enable faculty members to update their personal information,
educational qualifications, and profile pictures.

### Apply Migration

Back up the existing database before applying the migration.

Run from the project root using PowerShell:

```powershell
cmd.exe /c 'C:\xampp\mysql\bin\mysql.exe -u root < database\migrations\001_faculty_profile.sql'
```

### MySQL Configuration

For profile picture uploads, configure the following
under [mysqld] in the MySQL configuration file:

```ini
max_allowed_packet=16M
```

Restart MySQL and the backend after changing the configuration.

### Verification

Verify the faculty table contains all five new columns.
Test profile updates and profile picture persistence.

Existing databases should use the migration instead of
reimporting the complete database setup.
