**Status:** NORMATIVE · **Owner:** Operations architect

# Mobile builds — signing, versioning, CI

The Android and iOS apps are the web app in a Capacitor shell (`app/android`,
`app/ios`, bundle id `com.salisauto.app`). CI builds both in
`.github/workflows/mobile.yml`:

| Job | Runs on | Trigger |
|---|---|---|
| `Mobile / Android` | ubuntu-latest | push to `main`, manual dispatch |
| `Mobile / iOS` | macos-15 | push to `main`, manual dispatch |

## What each job produces

| Secrets present? | Android artifact | iOS artifact |
|---|---|---|
| No (default) | unsigned **debug** APK | unsigned **simulator** `.app` (zipped) |
| Yes | signed release **AAB** + APK | signed App Store **IPA** |

A missing secret never fails the job. It builds the unsigned debug artifact and
says so in the job summary and the artifact name (`…-debug-unsigned`). If the
Android keystore is set but another Android secret is missing, the job fails,
because the release would come out unsigned.

## Versioning

`app/scripts/mobile-version.mjs`:

- **Build number** (`versionCode` / `CURRENT_PROJECT_VERSION`) = the workflow
  run number, which only goes up.
- **Version** (`versionName` / `MARKETING_VERSION`) = the tag, when the run was
  started from one (`v1.4.0` → `1.4.0`). Otherwise it is the committed default
  in `app/android/app/build.gradle` (`defaultVersionName`).

To build a store version, push a tag like `v1.4.0`, then go to
**Actions → Mobile → Run workflow** and pick that tag. Tags that are not one to
three numbers separated by dots are rejected, because App Store Connect rejects
them too.

## Secrets — the human step

Signing material is **never committed**. `.gitignore` excludes keystores,
certificates and profiles, and `npm run check-native` fails if one turns up
under `app/android` or `app/ios`, or if `build.gradle` contains a signing
password.

Add these under **Settings → Secrets and variables → Actions**.

### Android (Google Play Console account)

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 upload.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password |
| `ANDROID_KEY_ALIAS` | the key alias |
| `ANDROID_KEY_PASSWORD` | the key password |

Generate the upload key once, and keep the original somewhere safe outside the
repository:

```sh
keytool -genkeypair -v -keystore upload.jks -alias salis-upload \
  -keyalg RSA -keysize 4096 -validity 10000
```

Enrol in Play App Signing. The key above is then only the *upload* key, and
Google can reset it if it is lost.

### iOS (Apple Developer Program membership)

| Secret | Value |
|---|---|
| `IOS_CERTIFICATE_P12_BASE64` | `base64 -i dist.p12`: an **Apple Distribution** certificate with its private key, exported from Keychain Access |
| `IOS_CERTIFICATE_PASSWORD` | the password the `.p12` was exported with |
| `IOS_PROVISIONING_PROFILE_BASE64` | `base64 -i SALIS_AUTO_App_Store.mobileprovision`: an **App Store** profile for `com.salisauto.app` |
| `IOS_TEAM_ID` | the 10-character team ID |

The job imports these into a temporary keychain. It switches only the App
target's Release configuration to manual signing, and only for that run
(`app/scripts/ios-ci-signing.mjs`). The committed project keeps automatic
signing, so local Xcode builds are unaffected. When the job finishes, it
deletes the keychain, the profile and the decoded files.

## Camera and scanning permissions

The camera (`@capacitor/camera`) and the barcode/VIN scanner
(`@capacitor/barcode-scanner`) need the camera permission:

- **Android:** `CAMERA` is declared in `AndroidManifest.xml`, with the camera
  feature marked not required.
- **iOS:** the purpose strings are in `Info.plist`, with Arabic and English
  copy in `ios/App/App/{ar,en}.lproj/InfoPlist.strings`.

Before the system prompt appears, the app shows its own explanation, in the
user's language (`src/components/ui/CameraCapture.tsx`). `check-native`
verifies that all of this is in place whenever either plugin is installed.
