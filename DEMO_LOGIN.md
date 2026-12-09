# Demonstration logins

These fictional credentials are for local development. The existing accounts in `northstar_portal_db` are active, and all three passwords matched their stored scrypt hashes in a read-only check. The Student and Faculty accounts are linked to profiles with the same University IDs.

| Role | Existing ID verified in `northstar_portal_db` | Alternate ID verified in an upgraded test database | Password |
| --- | --- | --- | --- |
| Student | `2026001` | `2026001-DEMO` | `Student@123` |
| Faculty | `F001` | `F001-DEMO` | `Faculty@123` |
| Admin | `A001` | `A001-DEMO` | `Admin@123` |

Use the existing IDs on this local installation. The seeder is available for a separate test database or an approved development setup. It preserves occupied IDs and prints the alternate or numbered IDs it creates.

To sign in, open <http://localhost:5173>, enter the University ID and password, and select the matching role or **Use account role**.

The optional `--phase2` seed creates two Student and two Faculty accounts, the Admin account, and fictional data for registration, drafts, published grades, attendance, payments, invoices and audit history. It prints the actual available IDs. Additional Student and Faculty demo accounts use the password listed for their role. The practice section identified as `NSP2-OPEN` stays free of academic records for registration and drop demonstrations. [Seed and migration commands](DATABASE_SETUP.md)
