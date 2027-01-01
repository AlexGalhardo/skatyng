# Skatyng — Mobile Port Study (Android First)

> **Scope:** Packaging and shipping **Skatyng** (Three.js r188 + TypeScript 7.1 + Tailwind CSS v4 + Bun 1.5) for **Android** (Google Play Store `.aab` + direct `.apk`), delivering smooth 60 FPS 3D gameplay, crisp touch swipe controls, and low-latency audio — while keeping a clean path to iOS later.

---

## 1. Key Technical Requirements for Android

To feel like a real native Subway Surfers-class runner on mid-range and flagship Android phones:

1. **Sustained 60 FPS WebGL2 performance** on mobile GPUs (Adreno / Mali / Xclipse), avoiding thermal throttling:
    - Adaptive resolution scaling (`pixelRatio` capped at `1.5` on mobile, shadow map `1024x1024` or toggleable mobile shadows, reduced precipitation/particle counts on low-end GPUs).
2. **Instant Touch Controls & Mobile Ergonomics:**
    - Skatyng already has swipe input in `src/game/input/input-controller.ts`; for mobile release, add **instant swipe-threshold detection** (trigger on `touchmove` delta > 24 px without waiting for `touchend`!), **double-tap anywhere for Board Shield**, **portrait + landscape responsive HUD**, and **Android haptic vibration** (`navigator.vibrate` / Capacitor Haptics).
3. **Google Play Store Packaging (`.aab`):**
    - Signed Android App Bundle (`.aab`), splash screen, immersive fullscreen mode (hiding status & navigation bars), wake-lock while playing, and clean lifecycle pause/resume on incoming calls or app switching.
4. **Optional Native Integrations Later:**
    - Google Play Games Services (Leaderboards & Achievements), AdMob (optional rewarded continues), or In-App Purchases (cosmetic decks/hoodies).

---

## 2. Candidate Technical Paths Compared

### Option A — **Capacitor (Ionic Capacitor v6/v7 Wrapping `dist/`)**

- **How it works:** Wraps our exact `bun run build` output (`dist/`) inside a real native Android Studio project (`android/`) powered by **Android System WebView** (which is modern evergreen Chromium on Android 10–16!). Exposes native Android APIs (Haptics, StatusBar, ScreenOrientation, App lifecycle, Google Play Games plugins) via clean TypeScript plugins.
- **APK / AAB Size:** ~6–12 MB (ultra-lightweight!).
- **Pros:**
    - **100% reuse of our existing Three.js + TypeScript + Tailwind CSS v4 codebase** — zero rewrite!
    - Android System WebView **is Chromium** with full hardware-accelerated WebGL2, Web Audio, and ES2024 support.
    - Clean, standard Android Studio / Gradle project — trivial to sign `.aab` for Google Play, add Splash Screen, Haptics, Immersive Mode, and Play Games Services.
    - Same project can add `npx cap add ios` later with minimal effort.
- **Cons:**
    - Relies on the device's Android System WebView (excellent on Android 10+, which covers >95% of active Play Store devices; only very old Android 7–8 devices can have outdated WebViews).

### Option B — **TWA (Trusted Web Activity / Bubblewrap — PWA on Google Play)**

- **How it works:** Hosts Skatyng on HTTPS as a Progressive Web App (with Service Worker offline caching) and wraps it in a tiny Android shell (~1 MB) that launches Chrome fullscreen.
- **Pros:**
    - Tiny APK (~1–2 MB), instant web updates without Play Store review for JS/CSS changes.
- **Cons:**
    - Requires hosting a live web server + domain + Service Worker cache management.
    - Harder to integrate native Android plugins (Play Games leaderboards, native haptics, offline-first guarantee without Chrome installed).
    - Poorer offline experience on first launch compared to bundled assets.

### Option C — **Tauri v2 Mobile (Android)**

- **How it works:** Uses Tauri's Rust mobile target + Android WebView.
- **Pros:** Shares a Tauri config if you also use Tauri for desktop.
- **Cons:** Smaller mobile plugin ecosystem (Play Games, AdMob, IAP, haptics) and heavier Rust + NDK + Android SDK build toolchain compared to Capacitor.

### Option D — **React Native + `expo-gl` / `react-three-fiber`**

- **How it works:** Rebuilds the UI in React Native and bridges Three.js over `expo-gl`.
- **Cons:** Requires rewriting the entire Tailwind v4 UI (`ui-manager.ts`), input system, and audio engine (`SoundEngine`), and `expo-gl` has notorious WebGL2/shadow/texture compatibility caveats compared to Chromium WebView.

### Option E — **Native Engine Rewrite (Godot 4 / Unity)**

- **Cons:** Complete rewrite from scratch; months of effort with zero reuse of the existing TypeScript/Three.js project.

---

## 3. Side-by-Side Comparison Matrix

| Criterion                                 | **Capacitor (Android)**         | **TWA / PWA**        | **Tauri v2 Mobile** | **React Native + expo-gl** |
| :---------------------------------------- | :------------------------------ | :------------------- | :------------------ | :------------------------- |
| **Code Reuse (Three.js + TS + Tailwind)** | **100%**                        | 100%                 | 100%                | ~40% (UI/Audio rewrite)    |
| **Offline-First Bundled Assets**          | **Yes (built-in)**              | Needs Service Worker | Yes                 | Yes                        |
| **APK / AAB Size**                        | **~8–12 MB**                    | ~2 MB                | ~15–25 MB           | ~35–60 MB                  |
| **WebGL2 Performance (Android Chromium)** | **Native GPU 60 FPS**           | Native GPU 60 FPS    | Native GPU 60 FPS   | Bridge overhead            |
| **Google Play / Native Plugin Ecosystem** | **Mature & Rich**               | Limited              | Growing             | Mature                     |
| **Setup & Build Simplicity**              | **Very High**                   | High                 | Medium (Rust + NDK) | Medium                     |
| **Future iOS Portability**                | **One command (`cap add ios`)** | Poor (iOS lacks TWA) | Supported           | Supported                  |

---

## 4. Recommended Decision

### **Recommended Path: Capacitor (Android Studio / Gradle `.aab`) + Mobile Performance Profile**

**Why this is the strongest choice for Skatyng on Android:**

1. **100% Codebase Reuse & Native Chromium GPU:** Because Android's System WebView is evergreen Chromium, our Three.js r188 PBR renderer, Tailwind CSS v4 HUD, and Bun-bundled TypeScript run at full hardware-accelerated WebGL2 speed with zero code duplication.
2. **Tiny ~10 MB Download & True Offline Play:** All game assets live inside the `.aab`/`.apk`, so Skatyng launches instantly offline on flights, subways, or weak cellular connections.
3. **Production-Ready Play Store Path:** Standard Gradle signing, immersive fullscreen, Android back-button pause handling, Capacitor Haptics on jumps/crashes/shield breaks, and straightforward future expansion to Google Play Games Services or iOS.

### Implementation Roadmap (When Approved)

1. Add a **Mobile Quality Profile** in `SceneRenderer`: cap `pixelRatio <= 1.5`, use `1024x1024` shadow maps (or crisp contact shadows on low-end GPUs), and scale weather particle counts (`SNOW_COUNT` / `RAIN_COUNT`) to 50% on mobile viewports.
2. Upgrade `InputController` touch controls to fire **immediately on `touchmove`** (zero swipe latency!) plus **double-tap for Board Shield** and safe-area insets (`env(safe-area-inset-*)`) in `src/styles/app.css`.
3. Initialize Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/app`) pointing `webDir` to `dist/`.
4. Lock or optimize orientation (portrait _Subway Surfers_ mode or landscape downhill mode — configurable), test on a real Android device via `adb`, and export a signed `.aab` for Google Play Console.
