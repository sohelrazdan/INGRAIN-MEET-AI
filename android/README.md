# INGRAIN MEET AI — Android APK Build Guide

## Overview
**INGRAIN MEET AI** is configured as a cross-platform progressive app packaged for Android via **Capacitor**.
Both the mobile APK and the office web dashboard connect to the same central Windows server backend and SQLite database.

---

## Prerequisites
1. **Node.js** (v18 or v20+)
2. **Android Studio** (Ladybug or newer) with Android SDK 34+
3. **Java Development Kit (JDK 17 or 21)**

---

## Build Steps

### 1. Build the Production Web Bundle
In the project root:
```bash
npm run build
```
This generates the optimized production assets in `/dist`.

### 2. Initialize and Sync Android Platform
```bash
npx cap add android
npx cap sync android
```

### 3. Configure Central Windows Server URL
Edit `capacitor.config.ts`:
```typescript
server: {
  url: 'http://192.168.1.100:3000', // Replace with your Windows server IP or domain
  cleartext: true
}
```
Run `npx cap sync android` to apply.

### 4. Open in Android Studio
```bash
npx cap open android
```

### 5. Generate APK
In Android Studio:
- Go to **Build** > **Build Bundle(s) / APK(s)** > **Build APK(s)**.
- Or run in terminal:
  ```bash
  cd android
  ./gradlew assembleRelease
  ```
The signed/installable APK will be output to:
`android/app/build/outputs/apk/release/app-release-unsigned.apk`

---

## Mobile Features
- **Join Online Meeting**: Submit Google Meet, Teams, or Zoom links directly from mobile. The meeting bot runs centrally on the Windows server even if the phone screen is locked.
- **Audio Recorder**: Uses the native Android microphone via WebRTC/MediaRecorder.
- **Remote Access**: View transcripts and Minutes of Meeting, download DOCX and PDF directly to phone storage.
