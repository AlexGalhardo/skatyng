# Skatyng — Desktop Native Port & Steam Distribution Study

> **Scope:** Packaging and shipping **Skatyng** (Three.js r188 + TypeScript 7.1 + Tailwind CSS v4 + Bun 1.5) as a native desktop game for **macOS, Linux, and Windows 10/11**, ready for commercial distribution on **Steam** (including Steamworks SDK: Overlay, Achievements, Cloud Saves, Steam Input / Gamepad, and DRM/packaging).

---

## 1. Key Technical Requirements for a Steam Release

To sell and support Skatyng professionally on Steam across Windows 10/11, macOS, and Linux (including Steam Deck / Proton), the desktop wrapper must deliver:

1. **Consistent 60–120 FPS WebGL2 / WebGPU rendering** with zero browser chrome (true borderless fullscreen, VSync, cursor lock/hide, Alt+Tab safety).
2. **Steamworks SDK integration** (`steam_api64.dll` / `libsteam_api.dylib` / `libsteam_api.so`):
    - **Steam Overlay** (Shift+Tab) working over hardware-accelerated GPU frames.
    - **Steam Achievements** (e.g., _Everest Descent 8,849 m_, _500 Coins in One Run_, _Max All Upgrades_).
    - **Steam Cloud Saves** (syncing `skatyng.profile.v1` career stats, run history, and roguelite upgrades across PCs & Steam Deck).
    - **Steam Input** (seamless PS5 DualSense, Xbox, Switch Pro, and Steam Deck controller prompts & rumble).
3. **Zero external runtime dependencies** (the player clicks Play in Steam — no Bun, Node, or browser installation required).
4. **Reliable macOS notarization, Windows code signing, and Linux/Steam Deck compatibility.**

---

## 2. Candidate Technical Paths Compared

### Option A — **Tauri v2 (Rust Native Shell + OS WebView + `steamworks-rs`)**

- **How it works:** Compiles our existing `dist/` production bundle (`bun run build`) directly into a lightweight Rust native desktop shell. Uses WebView2 (Edge Chromium) on Windows 10/11, WKWebView on macOS, and WebKitGTK on Linux. Integrates Steamworks natively via the mature Rust crate `steamworks-rs`.
- **Binary Size:** ~8–15 MB (tiny download!).
- **Pros:**
    - Ultra-small installers, fast startup, low RAM footprint.
    - First-class native Rust bindings to **Steamworks SDK** (`steamworks` crate), native file system saves, and native fullscreen window controls.
    - Zero changes to Skatyng's Three.js / Tailwind v4 / TypeScript codebase.
- **Cons:**
    - **WebView fragmentation across OSes:** Windows uses Chromium (WebView2), while macOS uses WebKit (WKWebView) and Linux uses WebKitGTK — meaning WebGL2 shader behavior, `Gamepad` API rumble, and Web Audio timing can differ slightly between platforms and require per-OS QA.
    - **Steam Overlay on WebKitGTK (Linux)** and WKWebView (macOS) can be finicky compared to Chromium/ANGLE.

### Option B — **Electrobun (`electrobun.dev` — Bun-Native Desktop Shell + Optional CEF)**

- **How it works:** Built specifically around **Bun** (no Node.js, no Rust required!), Electrobun runs the desktop main process directly on Bun with a Zig/C++/Obj-C native window layer and TypeScript IPC. It supports **two rendering modes**:
    - **System WebView (default, ~12–18 MB):** WKWebView (macOS), WebView2 (Windows), WebKitGTK (Linux).
    - **Bundled CEF — Chromium Embedded Framework (~110–130 MB):** Pins Chromium across all 3 OSes for identical WebGL2, WebGPU, Gamepad, and Web Audio behavior.
- **Steamworks Integration:** Because the main process is Bun, you can call the official Steamworks C/Flat API (`steam_api64.dll` / `libsteam_api.dylib` / `libsteam_api.so`) directly via **`bun:ffi`** (zero native compiler step!) or via N-API (`steamworks.js`).
- **Pros:**
    - **100% Bun 1.5 + TypeScript native** — zero Node.js or Rust toolchain needed; aligns directly with Skatyng's core stack.
    - Ultra-fast startup (<50 ms), tiny default bundles, built-in `bsdiff` micro-updates, and an optional **CEF escape hatch** when strict Chromium WebGL2/Gamepad parity is required.
    - Supports WebGL2, WebGPU (`electrobun-wgpu`), and Three.js out of the box.
- **Cons / Risks for Steam Commercial Release:**
    - **Younger ecosystem than Electron:** Steam Overlay (`Shift+Tab`) hooking into Electrobun's CEF / OS WebView swapchain is not as battle-tested across thousands of shipped Steam titles as Electron + `steamworks.js`, requiring hands-on testing on Windows 10/11 and Steam Deck.
    - **Stricter baseline OS targets:** Primarily targets macOS 14+, Windows 11+ (Windows 10 requires WebView2 runtime when not using CEF), and modern Linux (Ubuntu 24.04+).

### Option C — **Electron (Embedded Chromium + `steamworks.js`)**

- **How it works:** Bundles a single pinned Chromium + Node/V8 runtime together with our `dist/` static build. Uses `steamworks.js` (Rust N-API wrapper around the official Steamworks SDK) for Achievements, Cloud Saves, Overlay, and Rich Presence.
- **Binary Size:** ~110–145 MB per platform (standard for Steam indie games; e.g., _Vampire Survivors_, _CrossCode_, _Visual Studio Code_).
- **Pros:**
    - **100% identical Chromium WebGL2 / WebGPU / Gamepad / Web Audio engine** across Windows 10/11, macOS (Apple Silicon + Intel), and Linux/Steam Deck — eliminating cross-browser GPU/shader/audio bugs.
    - **Battle-tested Steamworks & Steam Overlay compatibility** (`steamworks.js` + `electron-builder` is the proven stack used by dozens of commercial Steam titles).
    - Full support for Chromium flags (`--enable-features=WebGPU`, `--disable-frame-rate-limit`, hardware acceleration, gamepad dual-rumble).
    - Trivial integration with Skatyng's existing `bun run build` output (`dist/`).
- **Cons:**
    - Larger download size (~120 MB) and higher idle RAM (~180–250 MB) compared to Tauri.

### Option D — **Bun Compile (`bun build --compile`) + Local Browser / Embedded WebView**

- **How it works:** We already implemented `bun run compile` (`scripts/compile.ts`), producing a standalone `dist/skatyng` binary (~134 MB) that starts a local HTTP server and opens the user's system browser.
- **Pros:**
    - Already works today with zero extra dependencies; ideal for internal playtesting, itch.io prototypes, and direct sharing.
- **Cons:**
    - **Not acceptable for Steam commercial release:** Steam requires a real native game window (not opening Chrome/Safari in a tab), proper exit handling when closed, and Steam Overlay hooking into the game's GPU swapchain.

### Option E — **NW.js (Chromium + Direct DOM/Node Context)**

- **How it works:** Similar to Electron, historically used by RPG Maker / Construct / HTML5 Steam games.
- **Cons:** Smaller ecosystem, slower Chromium updates, and weaker Steamworks/macOS notarization tooling than Electron in 2026–2027.

### Option F — **Full Rewrite in Native Engine (Godot 4 / Unity / Unreal / Bevy)**

- **How it works:** Rewrite simulation, rendering, and UI in a native C++/C#/Rust engine.
- **Pros:** Maximum raw GPU/CPU ceiling, native console exports (Switch/PS5/Xbox) later.
- **Cons:** Discards 100% of our existing Three.js + TypeScript + Tailwind v4 + Bun codebase; months of rework before reaching current feature parity.

---

## 3. Side-by-Side Comparison Matrix

| Criterion                                     | **Electrobun (CEF Mode)**          | **Electron + `steamworks.js`** | **Tauri v2 + `steamworks-rs`** | **Bun Compile (Browser)** |
| :-------------------------------------------- | :--------------------------------- | :----------------------------- | :----------------------------- | :------------------------ |
| **Code Reuse (Three.js + TS + Tailwind)**     | **100%**                           | **100%**                       | **100%**                       | 100%                      |
| **100% Bun-Native (No Node / No Rust)**       | **Yes (Bun + Zig)**                | No (requires Node)             | No (requires Rust)             | **Yes**                   |
| **Identical WebGL2/Gamepad on Win/Mac/Linux** | **Yes (with CEF)**                 | **Yes (Pinned Chromium)**      | No (3 WebViews)                | No (user's browser)       |
| **Steam Overlay & Steamworks Maturity**       | Moderate (verify CEF + `bun:ffi`)  | **Proven on Steam**            | Moderate (WebKit caveats)      | Not supported             |
| **Windows 10 + 11 / Steam Deck Support**      | Good (CEF avoids Win10 WebView2)   | **Excellent (Battle-tested)**  | Good (WebKitGTK quirks)        | Poor                      |
| **Install Size**                              | ~15 MB (WebView) / ~120 MB (CEF)   | ~120–145 MB                    | ~10–18 MB                      | ~134 MB                   |
| **Time to Ship MVP on Steam**                 | **1–2 weeks** (+ Steam Overlay QA) | **1–2 weeks**                  | 2–3 weeks                      | N/A                       |

---

## 4. Recommended Decision

### **Can you use Electrobun instead of Electron? YES — with one key condition:**

Use **Electrobun in CEF mode (`renderer: "cef"`)** rather than OS System WebViews, so Three.js PBR shadows, WebGL2 shaders, and PS4/PS5/Xbox gamepad rumble behave identically on Windows 10/11, macOS, and Linux/Steam Deck.

### **Final Recommendation (Choose Based on Risk Tolerance):**

1. **Best Bun-Native Choice (Recommended if you want to stay 100% Bun):** **Electrobun (CEF mode) + `bun:ffi` / `steamworks.js`**
    - Keeps the entire repo 100% Bun + TypeScript with zero Node.js or Rust boilerplate.
    - **First validation gate (1-day spike):** Build a minimal Electrobun CEF window loading `dist/index.html`, launch it through Steam as a Non-Steam Game / AppID 480 test, and verify **Steam Overlay (`Shift+Tab`)**, **60+ FPS WebGL2**, and **Gamepad rumble** on Windows 10/11 + macOS + Linux.
2. **Lowest-Risk Commercial Steam Fallback:** **Electron + `steamworks.js` + `electron-builder`**
    - If Electrobun hits any Steam Overlay or Windows 10/Steam Deck edge case during the 1-day spike, switching the thin desktop shell to Electron takes <1 day because 100% of Skatyng lives inside `dist/` (HTML/JS/CSS) with zero shell coupling!

### Implementation Roadmap (When Approved)

1. Keep `bun run build` (`dist/`) completely decoupled from the desktop shell so Electrobun or Electron can wrap it cleanly.
2. Run a **1-day Electrobun CEF prototype** loading `dist/index.html` in borderless fullscreen and test Steam Overlay + `bun:ffi` Steamworks integration.
3. Add a clean desktop bridge (`window.__SKATYNG_DESKTOP__`) connecting `HistoryStore` to native file/Steam Cloud saves and unlocking Steam Achievements (1 km, 3.5 km, Everest 8,849 m, Max Upgrades).
4. Configure GitHub Actions matrix builds (`windows-latest`, `macos-latest`, `ubuntu-latest`) to package signed builds and upload Steam depots via `steamcmd`.
