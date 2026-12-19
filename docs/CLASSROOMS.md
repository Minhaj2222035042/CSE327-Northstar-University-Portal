# Classroom details and campus navigation

## Operation

Admin Workspace → Sections lets an administrator edit a section's room and schedule. Use the full campus room identifier including the building code. Room matching ignores case, whitespace and hyphens. Rooms that share a number in different buildings must have distinct identifiers. For shared bookings, supply complete day and time ranges such as `Sun / Tue 10:00-11:30`. An incomplete time blocks other assignments for that room in the same term. A missing term is treated as overlapping all terms.

After saving the assignment, open **Manage classroom information** on the same tab. Select the room, enter only verified information, put each walking step on its own line, confirm verification and save. Clearing the fields removes the instructions. The admin is responsible for checking the source. A walking time requires steps and steps require a starting point. No verified maps or routes were supplied. The empty directory intentionally produces “Navigation instructions are not available for this classroom.”

A changed assignment is logged in activity history. The date appears beside the room on subsequent reads. Web pages refresh every five seconds while visible. On Android, reopen the screen or pull to refresh. There are no push notifications. Upcoming classes use recurring weekly meetings in Dhaka time and do not account for holidays or cancellations.

## Storage and API

The official MySQL setup remains unchanged. Existing sections, faculty, courses, enrollments and activity history supply the academic information. There are no columns for building, floor, room descriptions or routes. The single Express instance needs persistent write access to the configuration directory for atomic file replacement. Preserve the room file during deployments. Multiple independent writers would require coordinated storage.

- `GET /api/portal` keeps the existing cookie and student bearer authentication. Each authorized section supplies room, schedule, parsed meetings, facultyName, roomChangedAt and classroom. The classroom value is null without metadata. Students get catalog sections and their own enrollments. Faculty get their own sections.
- `PUT /api/admin/classrooms` replaces metadata for a room. Send room, verified (true), building, floor, description, start, steps, landmarks, elevator, stairs, accessibility and walkingTime. Details are optional strings up to 300 characters except steps, which accepts 4,000 characters of newline-separated text and returns as an ordered array on the next portal read.
- `POST /api/admin/sections` and `PATCH /api/admin/sections/:sectionId` check room conflicts on save and restoration. A conflicting booking returns HTTP 409. These controls apply to writes through the application.

## Running locally

Use separate PowerShell terminals from the repository root. Install dependencies with `npm.cmd ci` inside each application directory on a fresh checkout. Configure the existing MySQL connection in backend/.env using backend/.env.example. Keep the existing database. No migration is needed.

1. Run `npm.cmd --prefix backend start`.
2. Set `VITE_API_URL=http://localhost:4000/api` in frontend/.env and run `npm.cmd --prefix frontend run dev`. The default web origin is http://localhost:5173.
3. For the Android emulator set `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000` in mobile/.env. From mobile run `npx.cmd expo start --go --android`. For a phone on a trusted LAN set backend HOST to the computer's LAN address, use that address in both API URLs and restart the services. Run `npx.cmd expo start --go --lan` in mobile.
4. To rebuild the APK, set EXPO_PUBLIC_API_URL to the deployed HTTPS backend in the EAS preview environment. From mobile, sign in with `npx.cmd eas-cli login` and run `npx.cmd eas-cli build --platform android --profile preview`. This uploads source to EAS. Download the APK from the resulting build link. See [Android build guide](ANDROID_BUILD_GUIDE.md).

## Verification

Backend unit tests passed 19/19 and isolated database integration checks passed 3/3. The latter exercise conflicts, the administrator update, permission checks, verified metadata and retrieval through the real mobile client. Mobile unit tests passed 5/5 and component tests passed 11/11. Android export succeeded. Web build and lint passed. Web tests passed 55/57 including both new finder tests. Two existing tests expect a faculty Payment History menu item absent from the original App.jsx. No physical device, signed APK or on-campus route was tested.

## Files

New files

- backend/classrooms.js
- backend/config/classrooms.json
- frontend/src/pages/Rooms.jsx
- frontend/tests/components/rooms.test.jsx
- mobile/src/components/Room.js
- docs/CLASSROOMS.md

Modified files

- backend/checkIntegration.js
- backend/enrollmentRules.js
- backend/portalData.js
- backend/portalRoutes.js
- frontend/src/App.jsx
- frontend/src/pages/AdminPortal.jsx
- frontend/src/pages/ClassSchedule.jsx
- frontend/src/pages/CourseCatalog.jsx
- frontend/src/pages/FacultyOverview.jsx
- frontend/src/pages/SharedRegistration.jsx
- frontend/src/pages/StudentDashboard.jsx
- mobile/src/components/SectionCard.js
- mobile/src/navigation/App.js
- mobile/src/screens/Home.js
- mobile/src/screens/Schedule.js
- mobile/tests/components/student.test.js
