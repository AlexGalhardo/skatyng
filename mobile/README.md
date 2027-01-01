# Skatyng Mobile (Android via Capacitor)

Native Android wrapper for Skatyng powered by [Capacitor](https://capacitorjs.com/), reusing 100% of the compiled Three.js + Tailwind CSS v4 bundle from `../dist`.

## Setup & Run on Android

```bash
cd mobile
bun install
bun run android:add
bun run sync
bun run android:open
```

From Android Studio, connect an Android device or emulator and click **Run**, or export a signed **Android App Bundle (`.aab`)** via **Build -> Generate Signed Bundle / APK** for Google Play Console.
