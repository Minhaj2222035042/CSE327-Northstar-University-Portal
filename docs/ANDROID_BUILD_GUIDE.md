# Android builds

Android application ID `edu.northstar.universityportal`. Expo Go with SDK 56 support can be used for Metro development with the included native Expo modules. Local Android builds use Android Studio SDK tools, JDK 17 and a configured `ANDROID_HOME`. Install the required SDK platform and build tools indicated by the generated Gradle project. Use a clean shell and run `adb devices` after starting an emulator or authorizing USB debugging on a physical device. [Expo Android development](https://docs.expo.dev/guides/local-app-development/)

| Dependency | Installed |
| --- | --- |
| Expo | 56.0.24 |
| React Native, React | 0.85.3, 19.2.3 |
| React Navigation native, stack, tabs | 7.5.3, 7.21.2, 7.22.1 |
| Expo SecureStore, Splash Screen | 56.0.4, 56.0.16 |
| Navigation icons | Expo Vector Icons with Expo Font, pinned by `mobile/package-lock.json` |
| Safe Area Context, Screens | 5.7.0, 4.26.2 |
| Jest, Jest Expo, React Native Testing Library, React Test Renderer | 29.7.0, 56.0.6, 13.3.0, 19.2.3 |

From the repo root, install dependencies and launch Metro. Set `mobile/.env` for the emulator or phone first. [Connection setup](MOBILE_SETUP_GUIDE.md)

```powershell
Set-Location mobile
npm.cmd ci
adb devices
npx.cmd expo start --go --android
# For a physical phone with a matching Expo Go version
npx.cmd expo start --go --lan
```

For a native debug build, generate the SDK-matched Android project and use the debug overlay, which permits local HTTP. Add `--device` to choose a connected phone.

```powershell
npx.cmd expo prebuild --platform android --template expo-template-bare-minimum@56.0.38 --no-install
npx.cmd expo run:android
```

For a local installable APK with an embedded JS bundle, set the deployed HTTPS API before Gradle builds the release variant. The generated development keystore can sign a local preview. Install the output using ADB.

```powershell
$env:EXPO_PUBLIC_API_URL = 'https://portal.example.edu'
Set-Location android
.\gradlew.bat :app:assembleRelease
adb install -r app\build\outputs\apk\release\app-release.apk
Set-Location ..
```

For a signed production AAB, configure production signing in the generated Android project using your approved keystore, then run `.\gradlew.bat :app:bundleRelease` from the Android directory. The expected output is `mobile/android/app/build/outputs/bundle/release/app-release.aab`. EAS profiles are prepared for a preview APK and a production AAB. With explicit approval for external source upload and the team's Expo project configured, set the public `EXPO_PUBLIC_API_URL` in the matching EAS environment and run `npx.cmd eas-cli build --platform android --profile preview` from `mobile/`. Use the `production` environment and profile for the AAB. [Expo APK profiles](https://docs.expo.dev/build-reference/apk/) · [EAS environment variables](https://docs.expo.dev/eas/environment-variables/usage/)

Expo generated a native project and exported an Android Hermes bundle during Phase 4. Java, the Android SDK and ADB were unavailable in the workspace environment. A device launch, Gradle output and an APK or AAB artifact remain pending. The generated `mobile/android/` directory is ignored. Regenerate it from the specified template after a fresh checkout.
