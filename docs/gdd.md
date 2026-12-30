# Skatyng — Game Design Document (GDD)

> **Version:** 0.1.0  
> **Genre:** Colorful Stylized 3D Downhill Skateboarding Endless Runner  
> **Inspiration:** Subway Surfers (3-lane arcade precision, modular patterns, juicy feedback, high-contrast stylized visuals)  
> **Target Platforms:** Desktop & Mobile Chromium-based Browsers (60+ FPS)  
> **Tech Stack:** Three.js (`0.188`), TypeScript `7.1`, Tailwind CSS `v4`, Custom CSS, Web Audio API, Bun `1.5`

---

## 1. High Concept

**Skatyng** drops you at the crest of a vibrant alpine peak on a street skateboard. Carve downhill across a 3-lane mountain highway, popping ollies over road barriers, tucking beneath ski-lift gantries, launching up ramps onto camper van roofs, grabbing golden coins and power-ups, and dodging rockfalls as speed steadily climbs. Every run descends through shifting mountain biomes while recording your distance, score, and personal milestones in a persistent run history.

### Design Pillars

1. **Instant Flow, High Skill Ceiling:** 5 seconds to learn (`Left`, `Right`, `Jump`, `Duck`, `Shield`); endless depth through air fast-falls, roof chains, near-miss weaves, and high-speed pattern reading.
2. **Fair, Readable Chaos:** Every obstacle has a bold silhouette and unmistakable color code. Every procedurally generated chunk is mathematically guaranteed to be solvable.
3. **Tactile Downhill Juice:** Dynamic speed FOV, carving camera bank, squash-and-stretch ollies, asphalt sparks, ascending musical coin chimes, and punchy shield shockwaves.
4. **Zero-Friction Replayability:** Crash to fresh run in a single keypress (`Space` / `Enter`) with immediate distance comparison and persistent career history.

---

## 2. Core Gameplay Loop

```text
Main Menu (Live 3D Mountain Preview)
   │  [Play / Space]
   ▼
Active Downhill Run
   ├── Carve 3 lanes (-1, 0, +1)
   ├── Jump (Ollie) / Duck (Aero Tuck) / Air Fast-Fall
   ├── Ride Ramps & Elevated Van Roofs
   ├── Collect Coins (charges Board Shield + score) & Power-Ups
   ├── Trigger Near-Miss Combos & Pass Distance Milestones / Personal Best
   ├── Descend Biomes (Alpine Summit → Pine Forest → Sunset Canyon → Twilight Valley)
   └── Crash?
        ├── Shield Active → Shockwave clears obstacles, keep skating!
        └── No Shield → Hit-Stop + Wipeout → Save to Run History
                                                  │
                                       [Run Summary Overlay]
                                        ├── Play Again (instant)
                                        └── View Run History / Main Menu
```

---

## 3. Movement & Physics Specification

All simulation values live in `src/game/config/constants.ts`.

| Mechanic                        | Value / Behavior                                                                                                                              |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Lanes**                       | 3 discrete lanes: Left (`x = -2.6`), Center (`x = 0`), Right (`x = +2.6`)                                                                     |
| **Road Width**                  | `9.2` world units (3 lanes + paved shoulders + guardrails)                                                                                    |
| **Lane Switch Speed**           | Smooth damped transition (~`0.12 s` effective snap) with board & skater banking tilt                                                          |
| **Base Forward Speed**          | `24 u/s` (~`48 km/h` displayed)                                                                                                               |
| **Max Forward Speed**           | `62 u/s` (~`124 km/h` displayed), approached smoothly over `~3,500 m`                                                                         |
| **Standard Ollie (Jump)**       | Launch velocity `14.8 u/s`, gravity `-38 u/s²` (peak height `~2.88 u`, clears low barriers `1.15 u` easily)                                   |
| **Air Springs Ollie**           | Launch velocity `18.6 u/s` (peak height `~4.55 u`, clears tall vans `2.25 u`)                                                                 |
| **Downhill Tuck (Duck)**        | Duration `0.65 s` on ground; lowers player hitbox height from `1.85 u` to `0.85 u` to clear overhead gantries (`bottomY = 1.25 u`)            |
| **Air Fast-Fall Slam**          | Pressing Down while airborne sets vertical velocity to `-34 u/s` and transitions directly into a ground tuck on impact                        |
| **Elevated Surface (Van Roof)** | Landing on top of a `van` (`topY = 2.20 u`) or riding a `ramp` elevates ground height cleanly; stepping off smoothly falls back to road level |
| **Input Buffer**                | `0.14 s` window remembers Jump / Duck / Lane inputs slightly prior to availability                                                            |
| **Near-Miss Radius**            | Passing a solid hazard within `0.75 u` lateral/vertical margin without crashing awards `+75 × multiplier` points                              |

---

## 4. Biomes (Mountain Descent Progression)

As distance increases, the sky, lighting, fog, cliff colors, and roadside ambience interpolate smoothly across four vibrant mountain zones (looping seamlessly on ultra-marathon runs):

1. **Alpine Summit (`0 m – 600 m`):** Crisp azure sky, sunlit snow-capped peaks, bright turquoise guardrails, fresh charcoal road.
2. **Pine Ridge Forest (`600 m – 1,400 m`):** Warm sunlit cyan-gold sky, lush emerald pines, redwood cabins, terracotta accents.
3. **Sunset Canyon (`1,400 m – 2,400 m`):** Vivid peach-coral horizon, amber cliffs, violet shadows, glowing sunset rim light.
4. **Twilight Valley (`2,400 m+`):** Deep electric indigo sky, magenta/cyan mountain silhouettes, luminous road studs and crisp neon accents.

---

## 5. Obstacles & Collectibles

### Obstacles

| Type            | Dimensions (W × H × L)                 | Avoidance                                             | Visual Cue                                                        |
| --------------- | -------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------- |
| `barrier_low`   | `2.1 × 1.15 × 0.7`                     | Jump over or switch lanes                             | Bright yellow/charcoal chevron roadblock                          |
| `overhead_sign` | `2.4 × 1.3` (clearance under `1.25 u`) | Duck/tuck under or switch lanes                       | Red/white alpine wooden gantry with hanging ski sign              |
| `van`           | `2.15 × 2.20 × 6.4`                    | Switch lanes, Air Springs jump, or ride roof via ramp | Stylized colorful mountain camper van with surfboard/skis on roof |
| `ramp`          | `2.1 × 2.20 × 4.6` (sloped)            | Ride up to land seamlessly on elevated van roof       | Neon yellow arrow-striped launch wedge                            |
| `boulder`       | `1.95 × 1.75 × 1.9`                    | Switch lanes or Air Springs jump                      | Faceted stylized mountain rockfall with warning cones             |

### Collectibles & Perks

- **Gold Coins:** Placed in guiding lines, jump arcs, roof trails, and aerial Turbo ribbons. Each coin awards `+10 × multiplier` score, increments coin count, and adds `+4%` charge to the manual **Board Shield** gauge.
- **Power-Ups:**
    - **Coin Magnet** (`#ff4d8d` magenta-red U-magnet): pulls coins within `12 u` across all lanes for `10 s`.
    - **2x Multiplier** (`#ffd43b` gold star badge): doubles all score & coin score gains for `12 s`.
    - **Air Springs** (`#38d9a9` mint spring boots): super ollie height for `10 s`.
    - **Crash Shield** (`#339af0` cyan hex shield): absorbs 1 fatal hit + shockwave + `1.2 s` invulnerability (`14 s` max duration).
    - **Turbo Glide** (`#ff7b00` orange rocket thruster): `6 s` invincible sky-glide at `1.45×` speed with bonus coin stream and safe drop-in grace window (`1.5 s` invulnerability upon descent).

---

## 6. Scoring, Milestones & Run History

- **Distance:** Measured continuously in meters (`1 world unit = 1 meter`). Primary ranking metric.
- **Score Formula:** `distancePoints + coinPoints + nearMissPoints`, where each contribution is scaled by the active multiplier (`1x` base, `2x` with Multiplier perk, plus permanent `+0.2x` biome tier bonus for deep runs).
- **Personal Best Celebration:** Crossing your saved best distance mid-run triggers a celebratory HUD banner and chime without interrupting flow.
- **Persistent Run History (`localStorage` key `skatyng.profile.v1`):**
    - Stores the latest `50` completed runs (`id`, `timestamp`, `distanceMeters`, `score`, `coins`, `nearMisses`, `topSpeedKmh`, `durationSeconds`, `biomeId`, `crashCause`, `isPersonalBest`).
    - Aggregates career statistics: `totalRuns`, `bestDistanceMeters`, `bestScore`, `totalDistanceMeters`, `totalCoins`, `totalNearMisses`.
    - Includes corrupt-data resilience and schema version validation.

---

## 7. Controls Matrix

| Action                         | Keyboard                  | Gamepad (PS4 / DualSense / Xbox)                                      | Touch / Pointer                   |
| ------------------------------ | ------------------------- | --------------------------------------------------------------------- | --------------------------------- |
| Move Left                      | `A` / `ArrowLeft`         | D-Pad Left / Left Stick Left                                          | Swipe Left                        |
| Move Right                     | `D` / `ArrowRight`        | D-Pad Right / Left Stick Right                                        | Swipe Right                       |
| Jump (Ollie)                   | `W` / `ArrowUp` / `Space` | Cross (`✕`) / `A` / D-Pad Up / Stick Up                               | Swipe Up                          |
| Duck (Tuck) / Air Fast-Fall    | `S` / `ArrowDown`         | Circle (`○`) / `B` / D-Pad Down / Stick Down                          | Swipe Down                        |
| Activate Charged Board Shield  | `E` / `Shift`             | Square (`□`) / `X` / Triangle (`△`) / `Y` / `L1` / `R1` / `LB` / `RB` | Tap Shield HUD Badge / Double-Tap |
| Pause / Resume                 | `P` / `Escape`            | Options / Start                                                       | Pause Button                      |
| Instant Restart (on Game Over) | `Space` / `Enter` / `R`   | Cross (`✕`) / `A` / Options / Start                                   | Play Again Button                 |

> **Audio Roadmap Note:** Placeholder rudimentary Web Audio synthesized SFX and procedural arcade songs are built in and **muted by default** (`sfxEnabled: false`, `musicEnabled: false`) until custom **ElevenLabs** studio sound effects and music are produced in Phase VI. Players can enable the placeholder synthetic audio anytime from Settings.

> **Infinite Procedural Mountain Track:** Both obstacle/coin chunks and the surrounding mountain terrain (cliffs, pine groves, alpine chalets, slalom flags, rock clusters) regenerate deterministically and infinitely ahead of the skater from the run seed until a wipeout occurs.

---

## 8. Non-Functional Requirements & Quality Gates

- **Language:** 100% English across all code, docs, comments, UI copy, tests, and git commits.
- **Formatting:** 1 tab = 4 spaces (`.editorconfig` + `bunfig.toml`), verified via `bun run fmt:check`.
- **Static Quality:** Zero errors from `bun run lint` and `bun run check` (TypeScript 7.1 strict).
- **Automated Testing:** Deterministic unit & solvability tests run via `bun test`.
- **Visual Verification:** Verified live in headless Chromium with zero uncaught console or WebGL errors.
