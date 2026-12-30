# Skatyng — Brainstorming & Design Decisions

> **Method:** Structured _Grill-Me_ technical and game-design interrogation covering core loop, downhill mountain feel, camera & readability, procedural fairness, power-ups, visual aesthetic, audio, persistence, and architecture.  
> **Note:** Executed autonomously during the `/goal` session; every decision below is backed by rationale and isolated in `src/game/config/constants.ts` so parameters can be tuned in seconds without refactoring.

---

## 1. Core Identity & Downhill Mountain Roleplay

**Q1: How does Skatyng feel unmistakably like "descending a mountain on a skateboard" rather than running on a flat train track?**

- **Decision:** Frame the camera looking slightly _down_ a sloped alpine asphalt highway carved into dramatic mountain terrain. Combine:
    1.  Visible downhill pitch and rising mountain ridge walls on both flanks.
    2.  Dynamic **Altitude & Biome Descent**: the player starts at `2,400 m` elevation in the **Alpine Summit** (bright sky, snow-capped peaks, crisp turquoise/orange palette), descends through **Pine Ridge Forest** (lush greens, timber cabins, golden light), into **Sunset Canyon** (coral sky, terracotta cliffs), and reaches **Twilight Valley** (deep indigo sky with vibrant neon roadside reflectors and city lights below).
    3.  Gravity-driven momentum cues: dynamic FOV expansion, edge wind streaks, carving lean, and speed readout in `km/h` alongside distance in meters (`m`).

**Q2: What is the core player goal and replay hook?**

- **Decision:** Pure distance-first arcade mastery ("How far down the mountain can you carve without wiping out?") backed by:
    - Real-time **Distance (`m`)** and **Best Distance** ghost-milestone callouts (`NEW BEST!` banner mid-run when passing your personal record!).
    - **Score** combining distance, collected coins, active multipliers, and stylish near-miss bonuses.
    - Persistent **Run History** storing every run's date, distance, score, coins, top speed, biome reached, duration, and cause of wipeout, plus lifetime career stats.

---

## 2. Controls & Responsiveness

**Q3: What input model maximizes responsiveness across desktop keyboards and touch devices?**

- **Decision:**
    - **Lane Left / Right:** `A` / `ArrowLeft`, `D` / `ArrowRight` (or horizontal swipe).
    - **Jump (Ollie):** `W` / `ArrowUp` / `Space` (or swipe up).
    - **Duck / Downhill Tuck & Air Fast-Fall:** `S` / `ArrowDown` (or swipe down). Pressing down mid-air triggers a crisp **Fast-Fall Slam** directly into a ground tuck.
    - **Manual Board Shield (Hoverboard equivalent):** `E` / `Shift` (or HUD button / double-tap) once the shield gauge reaches 100% (charged by picking up coins or near-misses).
    - **Pause / Quick Restart:** `P` / `Escape` to pause; `Space` / `Enter` on Game Over to jump straight back into a fresh run in under 0.2 seconds.
    - **Input Buffering:** 140 ms input buffer for jumps and lane changes so commands pressed just before landing or finishing a carve execute on the exact frame available.

---

## 3. Obstacles, Fairness & Solvability

**Q4: Which obstacle archetypes deliver Subway Surfers' tactical variety with instant visual readability?**

- **Decision:** Five distinct silhouette + color-coded archetypes:
    1.  **Low Road Barrier (`barrier_low`)** — Bright yellow/black hazard stripes. _Counterplay:_ Jump (ollie) over or switch lanes.
    2.  **Overhead Alpine Gantry (`overhead_sign`)** — Tall wooden/red ski-gate crossbar with clear gap underneath. _Counterplay:_ Duck (downhill tuck) under or switch lanes.
    3.  **Mountain Camper / Timber Van (`van`)** — Tall vibrant teal/coral/cobalt vehicle blocking an entire lane. _Counterplay:_ Switch lanes, jump over with Air Springs, or ride its roof via an attached ramp.
    4.  **Launch Ramp + Van Roof (`ramp` + `van`)** — High-visibility neon-yellow chevron ramp leading onto a van's roof height (`y = 2.15`), rewarding players with elevated coin lines and safe high-ground traversal.
    5.  **Alpine Boulder (`boulder`)** — Chunky stylized rockfall blocking a lane. _Counterplay:_ Switch lanes (or vault with Air Springs).

**Q5: How do we guarantee zero unfair / impossible obstacle walls?**

- **Decision:** Use a **curated library of modular pattern chunks** grouped by difficulty tier (0–4), each validated by an explicit solvability analyzer in `tests/solvability.test.ts`. A pure path-reachability test simulates 1,000+ random seeds to prove that from any valid entry lane at least one safe maneuver sequence exists through every chunk and chunk boundary.

---

## 4. Perks / Power-Ups

**Q6: Which power-ups feel exciting, distinct, and well-balanced?**

- **Decision:** Five iconic perks with clear 3D floating emblems and HUD countdown bars:
    1.  **Coin Magnet (`magnet`, 10 s)** — Pulls all nearby coins across all 3 lanes directly into the skater.
    2.  **2x Multiplier (`multiplier`, 12 s)** — Doubles distance score, coin score, and near-miss points.
    3.  **Air Springs (`springs`, 10 s)** — Increases ollie height by ~55% so the skater can leap straight onto van roofs or over boulders.
    4.  **Crash Shield (`shield`, 14 s or 1 hit)** — Surrounds the skater in a translucent cyan energy sphere; absorbs 1 fatal impact, blasts nearby obstacles away, and grants 1.2 s of post-hit invulnerability.
    5.  **Turbo Glide (`turbo`, 6 s)** — Blasts the skater at boosted speed along an elevated aerial lane above every ground obstacle while spawning a dense golden coin ribbon!

---

## 5. Visual Direction & Technical Architecture

**Q7: External `.glb` models vs. Procedural Stylized Three.js Assets for the initial prototype?**

- **Decision:** **100% Procedural Colorful Stylized 3D Geometry in Three.js** (`MeshToonMaterial` + custom 3-band cel-shading gradient map + grounded contact shadows + expressive articulated character rig).
    - _Why:_ Zero broken asset URLs, instant sub-second load time, tiny bundle size, deterministic offline/CI rendering in headless Chromium, cohesive Subway Surfers-inspired vibrant palette, and trivial extension path to optional GLTF imports in a future phase.

**Q8: How do we keep the simulation rigorously testable with `bun test` (no WebGL required)?**

- **Decision:** Strict **Model-View Separation**:
    - `src/game/simulation/` has **zero** Three.js or DOM imports. It runs a fixed-timestep deterministic state machine (`step(dt)`) using an injectable seeded PRNG.
    - `src/game/render/` reads immutable simulation snapshots each frame and drives Three.js meshes, camera juice, animations, and pooled particles.
    - `src/game/audio/` subscribes to typed simulation events (`coin`, `jump`, `tuck`, `lane`, `powerup`, `near_miss`, `shield_break`, `crash`, `new_best`) and synthesizes crisp Web Audio sound effects with zero external audio files.
    - `src/ui/` renders responsive Tailwind CSS v4 HUD, menus, run history, and settings overlays bound to throttled state snapshots.

**Q9: How should Tailwind CSS v4 and Bun 1.5 be wired without Vite or Node.js tooling?**

- **Decision:** Pure Bun 1.5 full-stack pipeline:
    - Development: `Bun.serve()` serving `src/index.html` with `bun-plugin-tailwind` configured in `bunfig.toml`.
    - Production build: `scripts/build.ts` calling `Bun.build()` with `bun-plugin-tailwind` to emit a clean self-contained `dist/` static bundle ready for any static host or `bun run preview`.
    - Quality gates: `bun fmt --check`, `bun lint`, `bun check`, `bun test`, and headless Chromium screenshot & console-error verification.
