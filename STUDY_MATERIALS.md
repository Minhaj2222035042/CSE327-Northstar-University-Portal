# Study Materials

## XAMPP and installation

Start MySQL in XAMPP. Back up the portal database and backend/storage/materials together.
For an existing installation, select the portal database in phpMyAdmin and run only the
`CREATE TABLE IF NOT EXISTS study_materials` statement through its terminating semicolon
under `-- Study Materials` in database/northstar_complete_setup.sql. For a new database
import the full official file. No reset or seed command is required.

Older schemas without sections.semester show Unspecified. To enable term labels run the
existing ALTER TABLE sections ADD COLUMN IF NOT EXISTS semester statement immediately
above the materials block and populate the correct terms from university records.
Keep separate section IDs for distinct offerings. Access follows the section ID and
retained enrollment, including inactive sections. Dropped enrollments are excluded
when dropped_at exists. The original schema uniquely identifies sections by course and
section number, so it cannot store a second offering with that same pair.
Only the uploader who is still assigned can edit or remove an item.

Run these from the repository root with Node and npm installed.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
npm.cmd --prefix mobile ci
```

Configure backend/.env from its example if XAMPP differs from local defaults.
Use separate terminals for each process.

```powershell
npm.cmd --prefix backend start
npm.cmd --prefix frontend run dev
npm.cmd --prefix mobile run android
```

Open http://localhost:5173. For Android, configure mobile/.env as described in
mobile/.env.example. Use http://10.0.2.2:4000 for an emulator or the PC LAN address
for a physical device on a trusted development network with HOST=0.0.0.0 in backend/.env.
Use HTTPS in production. Rebuild the Android app for the new native dependencies.
Open Records → Study Materials. Download and share opens the Android chooser
with a cached copy that can be saved or sent to a compatible app.

## HTTP API

All paths are relative to /api. Use the existing Northstar session cookie or a mobile
student Authorization Bearer token. Successful JSON responses contain success=true.
Use multipart/form-data for uploads. Maximum file size is 25 MiB. Supported extensions
are pdf, ppt, pptx, doc and docx. Format checks do not scan for malware.

| Method | Path | Result |
| --- | --- | --- |
| GET | /materials | Returns sections and materials arrays scoped to the caller. Join on section_id and filter locally by lecture_number or title. |
| POST | /materials | Faculty sends section_id, title (180 characters), lecture_number (100), optional description (2000) and file. Returns 201. |
| PUT | /materials/:id | Faculty sends title, lecture_number, optional description and optional replacement file. Omitted description clears it. Section stays fixed. |
| DELETE | /materials/:id | Removes the owned record and then unlinks its file. |
| GET | /materials/:id/preview | Inline PDF with range support. |
| GET | /materials/:id/download | Attachment with original filename. |

Errors include message and success=false. Status codes include 400 invalid data,
401 expired or missing session, 403 inaccessible record, 404 missing file,
413 oversized upload and 415 unsupported preview. Missing files can be replaced.
File names are random on disk. A failed unlink is logged. Following an interrupted
commit or crash compare stored_file_name values with disk before cleaning up orphan files.
Keep backend/storage outside all static web roots. Uploads are buffered in memory,
so limit concurrent uploads at the deployment proxy.

## Verification

Run `node backend/tests/materials.cjs` from the root with XAMPP running and permission
to create temporary tables. This exercises HTTP using temporary fixtures, the
project proposal PowerPoint, and simulated session records. The schema capability
flags are set to the current official schema for the test.
Run npm test in each application directory and npm run test:unit in mobile.
For a device smoke test, upload a lecture as the assigned instructor, open the matching
student's section on Android, download the file, and verify it opens from the share sheet.
