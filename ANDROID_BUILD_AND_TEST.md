# Business Mitra — Native Android (Kotlin + Jetpack Compose) Build & Test Guide

This repository contains the complete native Android project (`app/src/main/java/com/businessmitra/app`) configured for APK/AAB builds and unit/UI testing.

## Project Structure
- `settings.gradle.kts`, `build.gradle.kts`, `gradle/libs.versions.toml` — Gradle 8.9 + AGP 8.7.3 + Kotlin 2.0.21 + Jetpack Compose BOM configuration
- `app/build.gradle.kts` — Application ID `com.businessmitra.app`, `minSdk = 24`, `targetSdk = 35`, debug/release APK & AAB config
- `app/src/main/AndroidManifest.xml` — Launcher activity, `FileProvider` for Excel/CSV/JSON exports, and WhatsApp sharing queries
- `app/src/main/java/com/businessmitra/app/`:
  - `MainActivity.kt` — App shell, 5-tab `NavigationBar` (`Home`, `Sales`, `Khata`, `Reports`, `Profile`), Voice Alert dialog, Admin routing
  - `ui/theme/Theme.kt` & `ui/components/BmLogo.kt` — Emerald Green (`#168B68`) & Navy Blue (`#183153`) branding, vector BM logo, animated Splash screen
  - `i18n/Strings.kt` — Full Hindi & English translations
  - `model/Models.kt` — All domain models and `BusinessCalculator` accounting engine
  - `data/BusinessRepository.kt` — Atomic local persistence with PBKDF2 PIN/OTP/Admin hashing and strict user-wise data separation
  - `utils/VoiceAndExportUtils.kt` — Android `TextToSpeech` (Hindi `hi-IN` & English `en-IN`), `PrintManager` PDF invoices/reports, Excel `.xls` export, and WhatsApp intents
  - `ui/screens/` — `AuthScreen`, `HomeDashboardScreen`, `SalesScreen`, `KhataScreen`, `ReportsScreen`, `ProfileSettingsScreen`, `AdminScreen`
- `app/src/test/.../AccountingAndValidationTest.kt` — JUnit 4 unit tests
- `app/src/androidTest/.../BusinessMitraUiTest.kt` — Jetpack Compose UI tests

## Build APK & Run Tests
Open the project root in **Android Studio Ladybug+** (JDK 17, Android SDK 35) or run from terminal once Gradle wrapper jar / Android SDK is configured:

```bash
# Run unit tests
./gradlew testDebugUnitTest

# Build Debug APK (output: app/build/outputs/apk/debug/app-debug.apk)
./gradlew assembleDebug

# Build Release APK / Play Store AAB
./gradlew assembleRelease bundleRelease

# Run instrumented Compose UI tests on connected device or emulator
./gradlew connectedDebugAndroidTest
```
