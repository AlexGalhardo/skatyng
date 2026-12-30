# Skatyng — Web Research Report

> **Date:** 2026-12-30  
> **Scope:** Endless Runner Game Design (Subway Surfers), Three.js r188 Colorful Stylized 3D Rendering, TypeScript 7.1, Bun 1.5 Native Toolchain, Tailwind CSS v4, and SemVer / Keep a Changelog Release Conventions.

---

## 1. Endless Runner Game Design (Subway Surfers Philosophy)

Subway Surfers succeeds because it turns simple binary inputs into a deeply replayable accessibility-to-mastery loop. Key takeaways directly applied to **Skatyng**:

### 1.1 Discrete 3-Lane Grid + Vertical Layers

- **Three discrete lanes (`-1`, `0`, `+1`):** Eliminates ambiguous steering physics. Every lateral decision is instant, crisp, and legible.
- **Snappy lane interpolation with input buffering:** Players must be able to buffer a lane switch, jump, or fast-fall slightly before landing or finishing a lane shift so high-speed play never feels unresponsive.
- **Two primary vertical layers + aerial sky-lane:**
    - _Ground layer_: asphalt road, jumpable low barriers, duckable overhead mountain arches/signs, solid tall hazards.
    - _Elevated layer_: mountain camper vans and timber trucks accessible via yellow launch ramps, doubling tactical options without adding a 4th horizontal lane.
    - _Aerial sky-lane_: temporary invincible boost lane (Turbo Glide / Rocket Board) packed with golden coin streams as a risk-relief dopamine spike.

### 1.2 Dynamic Speed Curve & Reaction Windows

- Start at a welcoming downhill cruise speed (~24 m/s, displayed ~48 km/h) so players immediately feel flow and learn lane shifts, ollies, and tucks within the first 5 seconds.
- Smoothly accelerate with distance (asymptotic curve up to ~62 m/s / ~124 km/h), progressively compressing the reaction window and shifting play from relaxed coin-gathering into pure reflex flow.
- Pair speed progression with visual mountain descent biome transitions so distance feels like an actual downhill journey down a towering alpine peak.

### 1.3 Modular Solvable Chunk Generation (Rule of Solvability)

- Pure per-cell RNG creates unsolvable "dead walls" that feel unfair and trigger quit frustration.
- Instead, levels are stitched from **hand-authored modular pattern chunks** selected by current difficulty tier:
    - _Slalom weaves_ (alternating blocked lanes with guiding coin arcs)
    - _Hurdle rhythms_ (low barriers encouraging ollie timing)
    - _Overhead tunnels / ski-lift gantries_ (forcing downhill crouch/tuck)
    - _Ramp-to-roof lines_ (van/truck convoys with yellow launch ramps and roof coin trails)
    - _Pincer combos_ (jumpable + duckable hazards staggered across lanes)
    - _Coin trails as sightlines_ (coins visually telegraph safe lines and risk/reward detours)
- **Automated Invariant:** Every chunk template declares valid entry/exit lanes and is mathematically validated across thousands of deterministic seeds in `bun test` to guarantee at least one unobstructed path at all times.

### 1.4 Power-Ups, Perks & The Safety Net

- **Coin Magnet:** Pulls coins across all 3 lanes, redirecting cognitive load from greed to pure survival.
- **2x Multiplier:** Doubles score accumulation and coin score bonuses for leaderboard chasing.
- **Air Springs (Super Ollie):** Boosts jump height to vault tall hazards and access roofs without ramps.
- **Turbo Glide (Jetpack Equivalent):** Launches the skater above ground hazards into an aerial coin ribbon for a high-energy speed rush and breather.
- **Crash Shield (Hoverboard Equivalent):** Absorbs a fatal impact, triggers a radial shockwave clearing nearby hazards, and grants brief post-hit invulnerability. Players can pick up shields on the road OR activate their rechargeable **Board Shield** manually via `Space` double-tap / `E` / `Shift` once charged by collecting coins!

### 1.5 Game Feel ("Juice") for Downhill Skateboarding

- **Dynamic FOV & Camera Banking:** Widen camera FOV smoothly with speed and Turbo boosts; subtly roll/bank the camera into lane carves.
- **Squash & Stretch:** Compress skater and board on jump wind-up and landings; stretch cleanly on ollie takeoff; tilt board into sharp carves and kickflip spins.
- **Fast-Fall Slam:** Pressing Down (`S` / `ArrowDown`) while airborne slams the skater immediately to the ground into a quick tuck, matching Subway Surfers' signature high-skill air-control feel.
- **Near-Miss Bonuses:** Squeezing past a solid obstacle within a narrow clearance window triggers a crisp audio chime, floating `+NEAR MISS!` callout, and bonus score.
- **Hit-Stop & Screen Shake:** Micro freeze-frame (40–60 ms) plus punchy camera shake on shield shatter or wipeout makes impacts tactile.
- **Procedural Audio Feedback:** Continuous speed-modulated wheel roll and wind rush, ascending musical pentatonic pitch steps for consecutive coins, snappy ollie pop, tuck swoosh, and wipeout thud.

---

## 2. Three.js r188 — Colorful Stylized 3D Best Practices

- **Current Release:** `three@0.188.0` and `@types/three@0.188.0`.
- **Renderer Strategy:** `THREE.WebGLRenderer` with ACES/standard sRGB output, antialiasing, DPR capped at `Math.min(window.devicePixelRatio, 2)` for crisp 60+ FPS across Chromium desktops and laptops, plus clean fallback handling for headless Chromium SwiftShader environments. (WebGPU is available in r188, while `WebGLRenderer` guarantees universal zero-friction compatibility across all Chromium GPU/SwiftShader setups including automated visual testing.)
- **Colorful Stylized Toon Shading:**
    - Use `THREE.MeshToonMaterial` paired with a tiny 3-step `THREE.DataTexture` (`THREE.NearestFilter`) for punchy cel-shaded light bands—avoiding heavy PBR textures and keeping shader cost low.
    - Add subtle crisp silhouette readability through high-contrast color separation, grounded dark contact shadow discs under the skater and obstacles (faster and cleaner than expensive cascaded shadow maps), and bright rim/hemisphere sky-ground lighting.
- **Performance & Zero-GC Loop:**
    - Pool and recycle track chunks, obstacles, coins, scenery props, and burst particles.
    - Avoid allocating `THREE.Vector3`, `THREE.Matrix4`, or temporary objects inside the `requestAnimationFrame` update loop.
    - Keep draw calls low through instanced scenery / pooled mesh groups and fog-masked horizon culling.

---

## 3. TypeScript 7.1 (`typescript@7.1.2`)

- TypeScript 7.x runs on the native Go compiler architecture (`tsgo`) delivering ~10x faster type-checking and stricter defaults.
- **Removed legacy `tsconfig.json` flags to avoid:** `baseUrl`, `outFile`, `target: "es5"`, `moduleResolution: "node10"`, `amd`/`umd`/`system`.
- **Best practices for Skatyng:**
    - `"target": "es2026"`, `"module": "Preserve"`, `"moduleResolution": "bundler"`, `"verbatimModuleSyntax": true`.
    - `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`.
    - Explicitly configure `"types": ["bun"]` so global type discovery stays fast and predictable.

---

## 4. Bun 1.5 (`bun@1.5.0`) Native Toolchain & Tailwind CSS v4 (`tailwindcss@4.3.5`)

- **Native Bun 1.5 CLI tools used directly (zero ESLint/Prettier/Vite/Webpack bloat):**
    - `bun check --no-script` — native multithreaded TypeScript type checker.
    - `bun lint --no-script` — built-in ESLint/oxlint-compatible linter.
    - `bun fmt --no-script` — built-in Prettier-compatible formatter supporting `.editorconfig` and `[fmt]` in `bunfig.toml` (`useTabs = true`, `tabWidth = 4`).
    - `bun test` — native high-speed test runner for deterministic simulation and storage suites.
    - `bun build` & `Bun.serve()` — native HTML/TS/CSS bundling and full-stack hot-reloading dev server.
- **Tailwind CSS v4 Integration:**
    - CSS-first setup (`@import "tailwindcss";` + `@theme { ... }` custom tokens in `src/styles/app.css`).
    - Integrated directly with Bun via `bun-plugin-tailwind` in both `bunfig.toml` (`[serve.static] plugins = ["bun-plugin-tailwind"]`) and `scripts/build.ts` (`Bun.build({ plugins: [tailwind] })`).

---

## 5. Release & Changelog Pattern (`AlexGalhardo/stuarty`)

Audited from `AlexGalhardo/stuarty`:

- Follows **Keep a Changelog 1.1.0** (`https://keepachangelog.com/en/1.1.0/`) and **Semantic Versioning 2.0.0** (`https://semver.org/spec/v2.0.0.html`).
- `CHANGELOG.md` starts with `## [Unreleased]` followed by versioned sections `## [X.Y.Z] - YYYY-MM-DD`.
- Categories use `### Added`, `### Changed`, `### Fixed`, `### Security`.
- Entries follow scoped Conventional Commit phrasing: `- **scope:** Imperative summary`.
