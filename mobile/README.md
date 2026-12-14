# Northstar University Portal for Android

Expo SDK 56, React Native 0.85, React 19 and JavaScript. Android package `edu.northstar.universityportal`. The app uses the web portal's navy/cyan palette and wordmark, with a North Star launcher and splash mark. React Navigation provides bottom tabs and a native detail stack. Android system typography and safe-area insets apply throughout.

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

The app is written in JavaScript consistently with the existing repo. Authentication context lives alongside its validation. State and academic records are retrieved from the existing Express API. SecureStore holds the opaque session token. The app keeps the current snapshot in memory and reloads it after an app restart, on focus, via pull-to-refresh and after enrollment changes. Upcoming weekly meetings use the Asia/Dhaka campus time zone.

See [setup](../docs/MOBILE_SETUP_GUIDE.md), [API](../docs/MOBILE_API_DOCUMENTATION.md), [Android builds](../docs/ANDROID_BUILD_GUIDE.md) and [test results and device checklist](../docs/PHASE4_TEST_REPORT.md).
