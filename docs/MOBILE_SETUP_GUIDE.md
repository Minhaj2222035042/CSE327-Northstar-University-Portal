# Mobile setup on Windows

Run each startup block in its own PowerShell terminal. Use the repository root as the starting directory. XAMPP MariaDB must be listening on port 3306 with the [official database imported](../DATABASE_SETUP.md). Use the existing backend database settings. Copy the environment example only for a fresh setup.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
npm.cmd --prefix backend ci
npm.cmd --prefix backend start
```

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run dev
```

```powershell
Set-Location mobile
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npx.cmd expo start --go
```

Use an Android Expo Go build compatible with SDK 56 or the local debug build in the Android guide. With a running Android Studio virtual device, set `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000` in `mobile/.env`, then run `npx.cmd expo start --go --android` from `mobile/`. [Expo Go for SDK 56](https://expo.dev/go?device=true&platform=android&sdkVersion=56)

For a physical phone, use the host's Wi-Fi IPv4 address from `ipconfig`. Put the same address into the backend `HOST` setting and the mobile URL, for example `HOST=192.168.1.20` and `EXPO_PUBLIC_API_URL=http://192.168.1.20:4000`. Restart Express and Metro after changing their configuration. Connect both devices to the same trusted network, run `npx.cmd expo start --go --lan` and scan Metro's QR code with Expo Go. Visit `http://<PC-IPv4>:4000/api/health` from the phone browser to check reachability. A private-profile Windows Firewall rule may be needed for TCP 4000 and the Metro port displayed by Expo, normally 8081. Scope the rule to local network devices. The backend needs only its HTTP port exposed to the device.

If Express is explicitly bound to a different LAN interface, set the web `VITE_API_URL` to that same `http://<PC-IPv4>:4000/api` address for local web access. Leave `FRONTEND_ORIGIN` set to the actual browser page origin, ordinarily `http://localhost:5173`. Production builds require a deployed HTTPS API and take the URL from `EXPO_PUBLIC_API_URL` at bundle time. That public variable contains the API URL only. [Expo environment variable reference](https://docs.expo.dev/guides/environment-variables/)

For connection errors, confirm Express and MariaDB are running and confirm the phone can open the health URL. The mobile client accepts a backend URL with or without `/api` and adds the API prefix when needed. Retry session restoration after reconnecting. A drop setup message indicates the connected database lacks the official soft-drop field. See the database rollout section for approval and schema verification. [Implementation report](PHASE4_IMPLEMENTATION_REPORT.md)

## Run the isolated fixture for Android acceptance

Start this in a separate PowerShell terminal at the repository root. It uses the existing `backend/.env.test` connection options and the isolated `northstar_official_test_db` schema containing fictional accounts. If the test environment file is missing, create it from the test example and configure its local MariaDB account. The integration command resets the marked official schema fixture.

```powershell
npm.cmd --prefix backend run test:integration
if ($LASTEXITCODE -ne 0) { throw 'Fixture setup did not pass.' }
$env:NODE_ENV = 'test'
$env:HOST = '127.0.0.1'
npm.cmd --prefix backend start
```

With the emulator URL above, sign in with fictional ID `2026001-DEMO` and the Student demo password. The browser can use the same test Express instance for cross-actor checks. The test server binds to loopback. For a physical Android phone with USB debugging, run `adb reverse tcp:4000 tcp:4000` and use `http://127.0.0.1:4000` in the app for this USB session. When using Metro over USB, run `adb reverse tcp:8081 tcp:8081` and start Expo with `npx.cmd expo start --go --localhost`. [Fictional demo accounts](../DEMO_LOGIN.md)
