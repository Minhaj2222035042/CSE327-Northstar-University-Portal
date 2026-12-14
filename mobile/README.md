# Northstar University Portal for Android

Expo SDK 56, React Native 0.85, React 19 and JavaScript. Android package `edu.northstar.universityportal`. The app uses the web portal's navy/cyan palette and wordmark, with a North Star launcher and splash mark. React Navigation provides bottom tabs and a native detail stack. Android system typography and safe-area insets apply throughout.

The npm lockfile pins React Navigation, Expo SecureStore and Splash Screen, Safe Area Context, React Native Screens, Expo Vector Icons 15.0.2, and Expo Font 56.0.7. The automated suites use Node's test runner, Jest Expo and React Native Testing Library.

```text
mobile/
  assets/             Launcher and splash artwork
  src/api/            Shared API request client
  src/auth/           SecureStore session and identity validation
  src/components/     Native cards, input layout and screen states
  src/hooks/          Focus refresh, portal snapshot and enrollment flow
  src/navigation/     Authentication gate, tabs and stack
  src/screens/        Student UI
  src/utils/          Snapshot selectors and display calculations
  tests/components/  Jest and React Native Testing Library
  tests/unit/        Node tests for transport and data handling
```

## Run in Windows PowerShell

Start XAMPP MariaDB and use the [official database setup](../DATABASE_SETUP.md). Run the backend from the repository root in one terminal.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
npm.cmd --prefix backend ci
npm.cmd --prefix backend start
```

In a second terminal, from the repository root, install the app dependencies and copy the example once.

```powershell
Set-Location mobile
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

| Target | `mobile/.env` value | Start from `mobile/` |
| --- | --- | --- |
| Physical Android phone | `EXPO_PUBLIC_API_URL=http://YOUR_COMPUTER_LAN_IP:4000` | `npx.cmd expo start --go --lan` |
| Android Studio emulator | `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000` | `npx.cmd expo start --go --android` |
| Release | `EXPO_PUBLIC_API_URL=https://your-deployed-portal.example` | Use the APK build steps below |

For a phone, replace the placeholder with your PC's Wi-Fi IPv4 address from `ipconfig`. Set the backend `HOST` to that address before starting Express, join the same Wi-Fi network, and scan the Metro QR code with [Expo Go for SDK 56](https://expo.dev/go?device=true&platform=android&sdkVersion=56). Use `http://<PC-IP>:4000/api/health` from the phone browser to verify reachability. The mobile client appends the `/api` prefix when the value omits it, and existing URLs ending in `/api` still work. The environment variable is public and contains the backend URL only. [Firewall, emulator and shared test fixture setup](../docs/MOBILE_SETUP_GUIDE.md)

## Student features

- **Home** shows the Student ID, department, available enrollment terms, CGPA, semester GPA, completed credits, registered courses, upcoming meetings, attendance and outstanding fees.
- **Courses** shows searchable offerings, teaching department, credits, sections, seats, instructors and configured prerequisites. Registration and dropping require confirmation. Express applies capacity, duplicate, prerequisite and timetable rules to the shared database.
- **Schedule** offers weekly and day-by-day timetables and a Registered view for managing enrollments. Meetings use Asia/Dhaka time. The app lists sections with missing meeting times separately.
- **Records** shows course attendance and history, published semester grades, GPA and CGPA. Billing shows total payable from invoices, verified payments, outstanding pending invoices and payment statuses. A verified payment and a paid invoice are separate records.
- **Advisor** explains eligibility and section availability using backend rules, and opens the normal registration flow for a selected section. **Profile** includes an initials avatar, actual Student details and sign-out.

Student sign-in uses the existing backend and stores its opaque session token in SecureStore. The app reloads data on screen focus, pull-to-refresh and after changing an enrollment.

## Connected endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/mobile/login` | Authenticate a Student |
| GET | `/api/auth/me` | Restore a valid session |
| POST | `/api/auth/logout` | Revoke the session |
| GET | `/api/portal` | Student profile, catalog, enrollment, timetable, attendance, grades and billing |
| POST | `/api/registrations` | Enroll in a selected section |
| PATCH | `/api/registrations/:sectionId/drop` | Drop a registered section |
| GET | `/api/students/me/recommendations` | Eligibility, explanations and suggested sections |

Backend source files required no change for these Android updates. [API contracts](../docs/MOBILE_API_DOCUMENTATION.md)

## Tests and APK

From the repository root, run the integration suites sequentially against the configured official schema fixture.

```powershell
npm.cmd --prefix mobile run test:unit
npm.cmd --prefix mobile test
npm.cmd --prefix backend run test:integration
npm.cmd --prefix frontend run test:e2e
```

Results for this update were five mobile unit tests, nine React Native component tests, three MariaDB integration tests and eight Chromium tests passed. The Android Metro export also passed. A live HTTP smoke check used the mobile client against the isolated fixture and verified Student sign-in, invalid passwords, Faculty and Admin rejection, web/mobile snapshot parity, schedule and billing data, advisor results, and session revocation.

For a local APK, configure the Android SDK and JDK, set a deployed HTTPS backend URL, then run from `mobile/`.

```powershell
$env:EXPO_PUBLIC_API_URL = 'https://your-deployed-portal.example'
npx.cmd expo prebuild --platform android --template expo-template-bare-minimum@56.0.38 --no-install
Set-Location android
.\gradlew.bat :app:assembleRelease
adb install -r app\build\outputs\apk\release\app-release.apk
```

The EAS `preview` profile is configured for an installable APK. Cloud builds require approval before uploading the source. [Signing, local Android tooling and the EAS build command](../docs/ANDROID_BUILD_GUIDE.md) · [Expo APK documentation](https://docs.expo.dev/build-reference/apk/)

## Known limits

- The official schema has no dated semester calendar or institutional credit cap. The app displays recorded section terms and applies the existing backend registration rules. The advisor can use a voluntary planning credit budget.
- Read-only inspection found that this workspace's live `northstar_portal_db` still lacks the official drop and term fields and the invoice and advisor tables. The verified flows ran against the shared official schema fixture. Use the [official setup guide](../DATABASE_SETUP.md) for an approved import into an existing database.
- Metro exported the Android bundle. The Gradle APK build stopped because Java and `JAVA_HOME` were unavailable. No reachable Android SDK, emulator or device was available for runtime testing. The [Android acceptance checklist](../docs/PHASE4_TEST_REPORT.md) covers these pending checks.

See [setup](../docs/MOBILE_SETUP_GUIDE.md), [API](../docs/MOBILE_API_DOCUMENTATION.md), [Android builds](../docs/ANDROID_BUILD_GUIDE.md) and [test results and device checklist](../docs/PHASE4_TEST_REPORT.md).
