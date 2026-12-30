# Skatyng — Technical Architecture

## 1. Architectural Philosophy

Skatyng separates **pure deterministic game simulation** from **Three.js 3D presentation**, **Web Audio synthesis**, **localStorage persistence**, and **Tailwind CSS v4 UI**.

```text
src/
├── index.html                  # App entrypoint loaded by Bun.serve & Bun.build
├── main.ts                     # Bootstraps GameController, Renderer, Audio, UI, Input
├── server.ts                   # Bun 1.5 dev/static server with Tailwind v4 plugin
├── styles/
│   └── app.css                 # @import "tailwindcss", @theme tokens & custom animations
├── game/
│   ├── config/
│   │   ├── constants.ts        # All tunable gameplay, physics, scoring & road metrics
│   │   └── biomes.ts           # Mountain descent biome palettes & elevation thresholds
│   ├── simulation/
│   │   ├── types.ts            # Pure simulation state, entities, events & snapshots
│   │   ├── rng.ts              # Deterministic Mulberry32 seeded PRNG
│   │   ├── patterns.ts         # Modular solvable obstacle/coin chunk library
│   │   ├── collision.ts        # Precise AABB / ramp / near-miss math
│   │   └── engine.ts           # Fixed-timestep endless runner simulation engine
│   ├── render/
│   │   ├── toon.ts             # Shared 3-band cel-shading gradient map & material helpers
│   │   ├── skater-mesh.ts      # Articulated colorful stylized skater + board + aura rig
│   │   ├── obstacle-meshes.ts  # Stylized 3D barriers, gantries, vans, ramps, boulders, coins, perks
│   │   ├── environment.ts      # Scrolling mountain road, cliffs, pines, cabins, peaks & sky
│   │   ├── particles.ts        # Pooled zero-allocation spark/coin/burst/wind particle system
│   │   └── scene-renderer.ts   # Main Three.js r188 renderer, camera juice, lighting & loop sync
│   ├── audio/
│   │   └── sound-engine.ts     # Pure Web Audio procedural SFX & downhill synth pulse
│   ├── input/
│   │   └── input-controller.ts # Keyboard + touch swipe gesture mapper
│   ├── storage/
│   │   └── history-store.ts    # Versioned localStorage run history, career stats & settings
│   └── controller.ts           # Coordinates rAF loop, fixed-step accumulator, audio & UI
└── ui/
    └── ui-manager.ts           # Tailwind v4 HUD, Main Menu, Pause, Summary, History & Settings
```

---

## 2. Key Technical Invariants

1. **Zero DOM / Three.js imports inside `src/game/simulation/`:**
    - Allows `bun test` to run thousands of simulated downhill runs in milliseconds without a browser.
    - Guarantees deterministic reproducibility given the same seed and input sequence.

2. **Fixed-Timestep Simulation (`1 / 60 s`) with Clamped Frame Delta:**
    - Browser frame drops or tab switches clamp incoming frame `dt` to `0.05 s`, stepping simulation in consistent increments so jump arcs, ramp transitions, and collision checks behave identically on 60 Hz, 120 Hz, and 144 Hz monitors.

3. **Coordinate Convention:**
    - Player skates forward along **negative Z** (`z` decreases as distance increases, matching Three.js standard camera forward look direction), OR equivalently simulation tracks positive `distance` (`z = -distance` in world space, with relative entity offset `relZ = entity.z - player.distance`).
    - Specifically: simulation uses **positive increasing `z`** for forward downhill distance (`0 m → ∞`), while the Three.js renderer maps simulation forward coordinate `relZ = entity.z - player.z` to Three.js `-relZ` so the skater stays visually anchored near `z = 0` in world space!
    - **Why anchor player at Three.js `z = 0`?** Eliminates floating-point precision jitter (`WebGL` single-precision float32 artifacts) even on 50,000-meter marathon runs!

4. **Downhill Slope Visual Framing:**
    - The road and world group are subtly pitched downward (`~-4.5°` visual pitch feel combined with elevated chase camera and downhill horizon parallax) so the mountain visibly drops away ahead of the skater while keeping obstacle height & jump clearance crystal clear.

5. **Zero-Allocation Hot Path:**
    - Particles use a pre-allocated fixed ring buffer (`InstancedMesh` with reused `Object3D` dummy).
    - Scenery road segments recycle seamlessly when passing behind the camera (`relZ < -22`).
    - Entity meshes are synchronized by stable entity ID map and disposed cleanly on despawn.

---

## 3. Build & Quality Pipeline (Bun 1.5 Native)

| Command             | Tool                             | Purpose                                                    |
| ------------------- | -------------------------------- | ---------------------------------------------------------- |
| `bun run dev`       | `bun --hot src/server.ts`        | Live dev server with Tailwind v4 via `bun-plugin-tailwind` |
| `bun run build`     | `scripts/build.ts` (`Bun.build`) | Production bundle into `dist/`                             |
| `bun run test`      | `bun test`                       | Simulation, solvability, collision & storage test suite    |
| `bun run check`     | `bun check`                      | Native TypeScript 7.1 multithreaded type check             |
| `bun run lint`      | `bun lint`                       | Native Bun 1.5 linter                                      |
| `bun run fmt:check` | `bun fmt --check`                | Native formatter verification (1 tab = 4 spaces)           |
| `bun run verify`    | Combined gate                    | Runs fmt, lint, check, test, and production build          |
