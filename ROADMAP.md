# Skatyng — Development Roadmap

> **Versioning:** SemVer 2.0.0 + Keep a Changelog 1.1.0  
> **Rule:** Every phase includes auditable checklists and verifiable automated/visual checks.

---

## Phase I — Project Foundation, Documentation & Toolchain (`v0.1.0`)

**Goal:** Establish a 100%-English, Bun 1.5 native, TypeScript 7.1 strict, Tailwind CSS v4 project foundation with full design documentation and AI agent ergonomics.

- [x] Initialize Git repository (`main` branch, `origin` pointing to `https://github.com/AlexGalhardo/skatyng.git`)
- [x] Configure `.editorconfig` (1 tab = 4 spaces, LF, UTF-8) and `.gitignore`
- [x] Configure `package.json`, `tsconfig.json` (TypeScript 7.1 strict), and `bunfig.toml` (Bun 1.5 native `fmt`, `lint`, `serve.static` with `bun-plugin-tailwind`)
- [x] Install core dependencies (`three`, `@types/three`, `typescript`, `tailwindcss`, `bun-plugin-tailwind`, `@types/bun`)
- [x] Author `docs/web-research.md`, `docs/brainstorming.md`, `docs/gdd.md`, `docs/architecture.md`, and `docs/art-direction.md`
- [x] Author `.agents/` (`rules/`, `skills/`, `workflows/`) for long-term AI-assisted development
- [x] Author `ROADMAP.md`, `STATUS.md`, `CHANGELOG.md`, and `README.md`

**Verification Gate:**

- `bun run fmt:check`, `bun run lint`, and `bun run check` pass with 0 issues.

---

## Phase II — Deterministic Downhill Simulation & Run Persistence (`v0.1.0`)

**Goal:** Implement the complete Three.js-free deterministic simulation engine, solvable procedural chunk generator, power-up system, near-miss detector, and persistent run history store.

- [x] Define gameplay constants, speed curve, and 4 mountain descent biomes (`src/game/config/`)
- [x] Implement seeded PRNG (`src/game/simulation/rng.ts`) and typed state/events (`types.ts`)
- [x] Author modular solvable obstacle & coin chunk library (`patterns.ts`) covering all 5 obstacle archetypes and difficulty tiers
- [x] Implement collision math, ramp elevation riding, van roof traversal, and near-miss detection (`collision.ts`)
- [x] Implement core fixed-timestep simulation engine (`engine.ts`) with:
    - [x] 3-lane snappy movement + 140 ms input buffering
    - [x] Ollie jump, Air Springs super jump, ground tuck/duck, and Air Fast-Fall slam
    - [x] All 5 power-ups (`magnet`, `multiplier`, `springs`, `shield`, `turbo`) + coin-charged manual Board Shield
    - [x] Distance tracking, score formula, biome transitions, and mid-run Personal Best detection
- [x] Implement persistent `localStorage` run history & career stats store (`src/game/storage/history-store.ts`)
- [x] Write automated unit & property tests in `tests/` (`simulation.test.ts`, `solvability.test.ts`, `storage.test.ts`)

**Verification Gate:**

- `bun test` passes 100% including 1,000-seed procedural chunk solvability verification.

---

## Phase III — Colorful Stylized 3D World & Infinite Procedural Mountain (`v0.1.0`)

**Goal:** Deliver vibrant Subway Surfers-inspired colorful stylized 3D visuals with an infinitely generated procedural mountain track and surrounding alpine environment running at 60+ FPS.

- [x] Implement shared 3-band cel-shading `MeshToonMaterial` gradient helper (`src/game/render/toon.ts`)
- [x] Build articulated stylized downhill skater + skateboard + spinning wheels + shield/turbo/springs/magnet aura rig (`skater-mesh.ts`)
- [x] Build colorful stylized 3D obstacle, coin, and floating perk meshes (`obstacle-meshes.ts`)
- [x] Build infinite procedural downhill mountain environment (`procedural-terrain.ts` + `environment.ts`) that dynamically regenerates cliffs, snow-capped pine groves, alpine chalets, slalom flags, and rock clusters endlessly per seed + segment index across 4 transitioning biomes
- [x] Build zero-allocation pooled particle system (`particles.ts`) for carve sparks, coin bursts, shield shatter, and wind streaks
- [x] Build main Three.js `SceneRenderer` (`scene-renderer.ts`) with downhill slope framing, dynamic speed FOV, carve banking, hit-stop, and screen shake

**Verification Gate:**

- `tests/procedural-terrain.test.ts` verifies endless deterministic procedural generation; live Chromium screenshots confirm crisp stylized visuals and 0 WebGL/console errors.

---

## Phase IV — Gamepad + Keyboard Input, Placeholder Synthetic Audio & Tailwind CSS v4 UI (`v0.1.0`)

**Goal:** Pair the 3D downhill experience with keyboard + full PS4/DualSense/Xbox gamepad + touch controls, muted-by-default placeholder synthetic audio/songs (ahead of future ElevenLabs audio), and crisp Tailwind CSS v4 menus, HUD, and run history views.

- [x] Implement muted-by-default placeholder Web Audio synthesizer (`src/game/audio/sound-engine.ts`) with rudimentary synthetic SFX and procedural arcade downhill & menu songs (opt-in via Settings; ElevenLabs audio planned for Phase VI)
- [x] Implement unified Keyboard + W3C Standard Gamepad (PS4 DualShock 4, PS5 DualSense, Xbox, Switch Pro with deadzone hysteresis & dual-rumble haptics) + Touch Swipe input controller (`gamepad-mapper.ts`, `input-controller.ts`) + unit tests (`tests/gamepad.test.ts`)
- [x] Style responsive arcade UI with Tailwind CSS v4 (`src/styles/app.css`) and `UIManager` (`src/ui/ui-manager.ts`):
    - [x] Main Menu overlay over live 3D mountain preview + live Gamepad Connected badge
    - [x] Active HUD (distance, best gap, score & multiplier, coins, speed km/h, elevation, biome pill, power-up bars, Board Shield charge button, event toast banners)
    - [x] Pause overlay, Wipeout / Run Summary modal with instant Play Again, Run History modal (career stats + last 50 runs), and Settings modal
- [x] Wire Bun 1.5 dev server (`src/server.ts`), production bundler (`scripts/build.ts`), and static preview (`scripts/preview.ts`)

**Verification Gate:**

- `bun run verify` (`fmt:check`, `lint`, `check`, `test`, `build`) passes with zero errors or warnings.

---

## Phase V — End-to-End Headless Chromium Verification & `v0.1.0` Release (`v0.1.0`)

**Goal:** Audit the compiled production game visually and functionally in real Chromium and publish `v0.1.0` to GitHub.

- [x] Build automated headless Chromium CDP smoke & screenshot script (`scripts/verify-browser.ts`)
- [x] Verify zero uncaught page errors or console errors across menu, active downhill run, power-ups, wipeout summary, and run history modal
- [x] Visually inspect screenshots and refine downhill slope camera framing
- [x] Finalize `CHANGELOG.md`, `STATUS.md`, and `ROADMAP.md`
- [x] Commit cleanly with Conventional Commits, tag `v0.1.0`, and push to `https://github.com/AlexGalhardo/skatyng`

---

## Phase VI — `v0.2.0` Realism, Everest Descent, AI Bot & Multi-Platform Expansion (`v0.2.0`)

**Goal:** Elevate 3D visual realism, authentic 30° winding mountain descent, gradual difficulty + roguelite progression, automated 6,200-run AI playtesting, and multi-platform packaging (Web, Desktop + Steam, Android, GitHub Pages).

- [x] Upgrade renderer to procedural PBR materials, PMREM alpine IBL, `PCFSoftShadowMap` shadows, wider 13.6 m highway, `-30°` downhill slope, and winding mountain curves
- [x] Add 15–30s randomized dynamic weather (Sunny, Cloudy, Snowfall, Rain with wet tarmac) + flying alpine bird flocks
- [x] Fix launch ramp geometry & flush van-roof transitions with glowing neon-lime rails and upward chevrons
- [x] Implement gradual difficulty ramp (32 → 128 km/h, 24 m → 4.5 m chunk gaps) + Mount Everest 8,849 m altitude goal
- [x] Implement 5 permanent coin-funded roguelite upgrades (`Magnet Coils`, `Score Booster`, `Titanium Shield`, `Aero Springs`, `Turbo Thrusters`) + Upgrades Shop UI
- [x] Build Everest-grade DP Expert AI bot (70–86.7% Everest completion), live **See Bot Playing** toggle, and 6,200-run benchmark report (`docs/bot-benchmarks.md`)
- [x] Restructure into multi-platform monorepo (`shared/`, `web/`, `desktop/` Electrobun + Steamworks + Inno Setup 7.1.1, `mobile/` Capacitor Android, `site/` Astro 7.5.4 + playable `/play` on GitHub Pages)
- [x] Enforce Bun >= 1.5.0, add `bun run compile` standalone native binary, add `.githooks/` (`pre-commit` & `pre-push`), Fullscreen (`F11`), live version badge, GitHub link, and OSS community files

---

## Phase VII — Future Evolution (Post-`v0.2.0` Backlog)

- [ ] Integrate **ElevenLabs** studio sound effects and dynamic downhill music tracks (replacing placeholder Web Audio synth)
- [ ] Daily seeded mountain challenge runs with shareable seed codes
- [ ] Unlockable skateboard decks, hoodies, and trails purchased with collected coins
- [ ] Moving oncoming mountain vehicles (snow plows / alpine patrol trucks) in upper difficulty tiers
- [ ] Mission objectives system for permanent score multiplier upgrades
- [ ] Optional WebGPU backend toggle & Steam Store launch (Steam Achievements + Cloud Saves)
