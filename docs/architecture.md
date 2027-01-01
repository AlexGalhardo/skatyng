# Skatyng — Technical Architecture (`v0.2.0`)

## 1. Multi-Platform Monorepo Architecture

Skatyng separates **pure deterministic game simulation** from **Three.js r188 PBR presentation**, **Web Audio synthesis**, **localStorage persistence**, and **platform wrappers** across Web, Desktop + Steam, Mobile (Android), and the Astro landing site:

```text
skatyng/
├── shared/                     # 100% shared across Web, Desktop & Mobile
│   ├── styles/app.css          # Tailwind CSS v4 (@import "tailwindcss", @theme tokens)
│   ├── ui/ui-manager.ts        # Arcade HUD, Main Menu (+ GitHub link), Upgrades, History, Settings
│   └── game/
│       ├── config/
│       │   ├── constants.ts    # 30° slope, wide 13.6m road, Everest 8,849m, gradual difficulty
│       │   ├── biomes.ts       # 4 transitioning alpine descent biomes
│       │   └── upgrades.ts     # 5 permanent coin-funded roguelite upgrades (Lv 0 -> Lv 5)
│       ├── simulation/
│       │   ├── types.ts        # Pure simulation state, entities, events & snapshots
│       │   ├── rng.ts          # Deterministic Mulberry32 seeded PRNG
│       │   ├── patterns.ts     # Modular solvable obstacle/coin chunks (flush ramp -> van fit)
│       │   ├── collision.ts    # Precise AABB / ramp / van roof / near-miss math
│       │   └── engine.ts       # Fixed-timestep (60 Hz) endless runner simulation engine
│       ├── bot/
│       │   └── playtest-bot.ts # Everest-grade DP Expert AI bot + novice/intermediate profiles
│       ├── render/
│       │   ├── pbr-materials.ts# Procedural PBR CanvasTextures, PMREM alpine IBL, shadow helpers
│       │   ├── road-curve.ts   # Winding mountain switchback curvature math
│       │   ├── weather.ts      # 15-30s randomized Sunny/Cloudy/Snow/Rain + flying alpine birds
│       │   ├── skater-mesh.ts  # High-detail PBR skater + rounded maple skateboard + aura rig
│       │   ├── obstacle-meshes.ts # PBR clearcoat vans, barriers, gantries, glowing ramps, boulders
│       │   ├── procedural-terrain.ts # Infinite seeded mountain props outside wide 13.6m highway
│       │   ├── environment.ts  # Curved 12m road segments, guardrails, pines, cabins, alpine peaks
│       │   ├── particles.ts    # Pooled zero-allocation InstancedMesh particle system
│       │   └── scene-renderer.ts # Three.js r188 renderer, 30° chase camera, PCFSoftShadowMap
│       ├── audio/sound-engine.ts # Muted-by-default placeholder Web Audio synthesizer
│       ├── input/              # Keyboard + W3C Gamepad (PS4/PS5/Xbox/Switch + rumble) + Touch
│       ├── storage/history-store.ts # Versioned localStorage profile, coinBank, upgrades & runs
│       └── controller.ts       # rAF loop, fixed-step accumulator, Expert Bot autopilot hook
├── web/                        # Bun 1.5 web entrypoint, dev server & `bun compile` standalone binary
├── desktop/                    # Electrobun (CEF mode) + Bun FFI Steamworks + Inno Setup 7.1.1 (.exe)
├── mobile/                     # Capacitor Android wrapper + Haptics/StatusBar bridge (.apk/.aab)
├── site/                       # Astro 7.5.4 GitHub Pages landing site (alexgalhardo.github.io/skatyng)
├── tests/                      # 31 deterministic unit, solvability, storage, gamepad & bot tests
└── scripts/                    # build.ts, compile.ts, preview.ts, verify-browser.ts, record-bot-video.ts
```

---

## 2. Key Technical Invariants

1. **Zero DOM / Three.js imports inside `shared/game/simulation/` and `shared/game/config/`:**
    - Enables `bun test` and `bun run bot:benchmark` to run 6,200+ headless runs at >120,000 ticks/sec.
2. **Drain-at-End Event Queue (`SkatyngSimulation.step()`):**
    - `queueAction()` pushes `lane_switch`, `jump`, `duck`, and `shield_activate` events _before_ `step()` runs. `step()` MUST drain `this.pendingEvents` at the **end** of `step()`, never clear it at the start!
3. **Coordinate & 30° Downhill Slope Convention:**
    - Simulation tracks positive forward `z` (`0 m -> ∞`). Renderer anchors skater at Three.js `z = 0`, maps entities to `threeZ = -(entity.z - player.z)`, pitches `worldRoot` at `-30°`, and applies `sampleRoadCurve(threeZ, curvature)` so the road winds around mountain switchbacks while keeping distant `backdropRoot` non-tilted.
4. **Ramp Extrusion Orientation & Flush Van Fit:**
    - `ExtrudeGeometry` rotated by `+Math.PI / 2` around Y maps shape `+x` to `-threeZ` (far/high end) and `-x` to `+threeZ` (near/low entry). Every `ramp` -> `van` pair in `patterns.ts` uses `van.zOffset = ramp.zOffset + 5.95`.
5. **Bun 1.5+ Native Toolchain & Git Hooks:**
    - Enforced via `.bun-version`, `package.json` (`engines.bun >= 1.5.0`), and `.githooks/` (`pre-commit`: `fmt:check + lint + check`; `pre-push`: full `bun run verify`).
