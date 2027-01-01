# Skatyng — Game Design Document (GDD)

> **Version:** 0.2.0  
> **Genre:** Realistic Procedural PBR 3D Alpine Downhill Skateboarding Endless Runner  
> **Inspiration:** Subway Surfers (3-lane arcade precision, modular solvable patterns, juicy feedback) meets steep alpine downhill freeride  
> **Target Platforms:** Web (Bun 1.5), Desktop + Steam (macOS, Windows 10/11 via Inno Setup 7.1.1, Linux via Electrobun CEF), Android Mobile (Capacitor `.apk`/`.aab`)  
> **Tech Stack:** Three.js (`r188`), TypeScript `7.1`, Tailwind CSS `v4`, Web Audio API, Bun `1.5+`, Electrobun, Capacitor, Astro `7.5.4`

---

## 1. High Concept

**Skatyng** drops you at the summit of **Mount Everest (8,849 m)** on a downhill street skateboard. Carve down a steep **30-degree**, wide **13.6 m** 3-lane alpine highway that winds around sweeping mountain switchbacks. Pop ollies over reflective hazard barriers, tuck beneath timber ski-lift gantries, launch up neon-trimmed ramps onto clearcoat mountain camper vans, bank coins to purchase permanent **roguelite upgrades**, survive dynamic alpine weather cycles (sun, clouds, snow, rain + flying birds), and push all the way down the 8,849 m Everest descent.

### Design Pillars

1. **Welcoming Start, Extreme Late-Game Ceiling:** Begins at a readable **32 km/h** with generous **24 m** chunk spacing and gentle intro patterns, ramping smoothly across km milestones up to **128 km/h** terminal velocity with tight **4.5 m** gaps.
2. **Fair, Readable Chaos:** High-contrast PBR silhouettes, unmistakable neon-lime launch ramps flush-fitted onto van roofs, and 100% mathematically solvable procedural chunks (verified across 1,000+ seeds).
3. **Tactile Downhill Juice:** Authentic `-30°` slope camera, winding mountain S-curves, dynamic speed FOV, carving camera bank, squash-and-stretch ollies, real-time `PCFSoftShadowMap` shadows, PMREM sky IBL reflections, dual-rumble gamepad haptics, and shield shockwaves.
4. **Roguelite Progression & Zero-Friction Replayability:** Coins earned every run bank permanently into `coinBank` to upgrade 5 core board/gear systems (Lv 0 → Lv 5), with instant `Space` / `Enter` restarts and persistent 50-run career history.

---

## 2. Core Gameplay Loop

```text
Main Menu (Live 30° 3D Mountain Vista • Version Badge • Fullscreen • GitHub • Upgrades • History • Settings)
   │  [Skate Downhill / Space / Gamepad Cross·A]
   ▼
Active Everest Downhill Run (8,849 m Summit -> 0 m Sea Level)
   ├── Carve 3 wide lanes (-3.6 m, 0 m, +3.6 m) around winding mountain curves
   ├── Jump (Ollie) / Duck (Aero Tuck) / Air Fast-Fall Slam
   ├── Ride Neon Launch Ramps seamlessly onto Elevated Van Roofs
   ├── Collect Coins (charges Board Shield + score + roguelite coinBank) & 5 Perks
   ├── Weather & Wildlife Cycles (15–30s random Sunny / Cloudy / Snowfall / Rain + Alpine Birds)
   ├── Cross Difficulty Milestones (350 m, 1 km, 2 km, 3.5 km) & 4 Transitioning Biomes
   ├── Optional Live "See Bot Playing" Mode (Everest-grade Expert AI autopilot)
   └── Crash?
        ├── Shield Active → Shockwave clears 24 m ahead, keep skating!
        └── No Shield → Hit-Stop + Wipeout → Bank Coins & Save to Run History
                                                  │
                                       [Run Summary Overlay]
                                        ├── Play Again (instant)
                                        ├── Upgrades Shop (spend banked coins)
                                        └── Run History / Main Menu
```

---

## 3. Movement, Physics & Gradual Difficulty Specification

All simulation constants live in `shared/game/config/constants.ts` and `shared/game/config/upgrades.ts`.

| Mechanic                        | Value / Behavior                                                                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Lanes**                       | 3 discrete wide lanes: Left (`x = -3.6`), Center (`x = 0`), Right (`x = +3.6`)                                                                          |
| **Road Width & Slope**          | `13.6 m` wide asphalt highway (`guardrailOffset = 7.25 m`), pitched at **`-30°`** downhill with continuous mountain switchback curves                   |
| **Starting Altitude**           | **8,849 m** (Mount Everest summit), descending at `sin(30°) = 0.5 m` per meter skated                                                                   |
| **Base -> Max Speed**           | Starts gently at **`16 u/s` (`32 km/h`)** and ramps smoothly to **`64 u/s` (`128 km/h`)** across `4,200 m`                                              |
| **Gradual Chunk Spacing**       | `initialSafeDistance = 56 m`; breathing gap tightens smoothly from **`24 m`** (0 m) -> **`15.5 m`** (1 km) -> **`9.4 m`** (2 km) -> **`4.5 m`** (4 km+) |
| **Standard / Air Springs Jump** | Launch velocity `13.4 u/s` (gravity `-42 u/s²`), boosted to `18.2 u/s` with Air Springs                                                                 |
| **Downhill Tuck & Fast-Fall**   | Ground tuck `0.68 s` (hitbox `1.82 m -> 0.82 m`); airborne Down slams at `-34 u/s` straight into a `0.5 s` tuck                                         |
| **Input Buffer & Coyote Time**  | `0.14 s` input buffer + `0.085 s` coyote time (+`20 ms`/level with Aero Springs roguelite upgrade)                                                      |
| **Near-Miss Bonus**             | Passing hazards within `0.95 m` lateral / `0.65 m` vertical margin awards `+75 × multiplier` points + `+10%` shield charge                              |

### Difficulty Milestones

| Tier | Milestone Label          | Trigger Distance |  Target Speed |   Chunk Gap |
| :--- | :----------------------- | ---------------: | ------------: | ----------: |
| 0    | Warmup Cruise            |            `0 m` |     `32 km/h` |    `24.0 m` |
| 1    | Foothill Carve           |          `350 m` |     `42 km/h` |    `20.7 m` |
| 2    | 1 KM Switchbacks         |        `1,000 m` |     `59 km/h` |    `15.5 m` |
| 3    | 2 KM Steep Drop          |        `2,000 m` |     `80 km/h` |     `9.4 m` |
| 4    | 3.5 KM Terminal Velocity |        `3,500 m` | `99–128 km/h` | `4.8–4.5 m` |

---

## 4. Biomes & Dynamic Weather

### 4 Mountain Descent Biomes (looping seamlessly every `3,600 m`)

1. **Alpine Summit (`0 m – 600 m`):** Crisp azure sky, sunlit snow-capped peaks, orange/white curbs, dark weathered tarmac.
2. **Pine Ridge (`600 m – 1,400 m`):** Sunlit evergreen timber switchbacks, emerald pine groves, warm alpine chalets.
3. **Sunset Canyon (`1,400 m – 2,400 m`):** Golden-hour terracotta cliffs, violet-peach sky dome, amber rim lighting.
4. **Twilight Valley (`2,400 m+`):** Electric alpine nightfall, deep indigo atmosphere, glowing cyan/magenta accents.

### Dynamic Random Weather & Wildlife (`shared/game/render/weather.ts`)

Every **15–30 seconds**, the mountain atmosphere transitions randomly between:

- **Sunny (`clear_sun`):** Bright directional sun, crisp shadows, dry asphalt.
- **Cloudy (`partly_cloudy`):** Sun periodically fades behind drifting clouds and re-emerges.
- **Snowfall (`snowfall`):** 320 pooled 3D snowflakes swirling across the highway with mistier alpine fog.
- **Alpine Rain (`rain`):** 300 diagonal rain streaks + glossy wet reflective tarmac (`roughness` drops to `0.26`).
- **Alpine Birds:** Flocks of 5 articulated 3D birds with flapping wings periodically glide across the mountain canyon.

---

## 5. Obstacles, Perks & Roguelite Upgrades

### Obstacles (Flush-Aligned to Wide 3.6 m Lanes)

| Type            | Dimensions (W × H × L)                   | Avoidance                                             | Visual Cue                                                         |
| --------------- | ---------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------ |
| `barrier_low`   | `2.75 × 1.12 × 0.78`                     | Ollie over or switch lanes                            | Steel A-frame barrier with reflective yellow/black hazard chevrons |
| `overhead_sign` | `3.15 × 2.25` (clearance under `1.24 m`) | Aero tuck / fast-fall under or switch lanes           | Timber & steel alpine ski gantry with downward red chevrons & snow |
| `van`           | `2.65 × 2.35 × 6.80`                     | Switch lanes, Air Springs jump, or ride roof via ramp | Clearcoat metallic camper van with roof rack, alloy rims & LEDs    |
| `ramp`          | `2.75 × 2.35 × 5.20` (flush at `+5.95`)  | Ride up smoothly onto van roof (`y = 2.35 m`)         | Neon-lime side rails, glowing upward yellow chevrons & top lip     |
| `boulder`       | `2.45 × 2.20 × 2.15`                     | Switch lanes or Air Springs jump                      | High-subdivision displaced granite rockfall with snow cap & cone   |

### 5 In-Run Perks

- **Coin Magnet (`10 s`):** Pulls coins across all lanes within `13.5 m`.
- **2x Multiplier (`12 s`):** Doubles distance, coin, and near-miss score.
- **Air Springs (`10 s`):** Super ollie height clearing vans and boulders.
- **Crash Shield (`14 s`):** Absorbs 1 fatal impact, clears `24 m` ahead, grants `1.4 s` invulnerability. Also manually activatable at 100% charge (`E` / `LB·RB` / double-tap).
- **Turbo Glide (`6 s`):** Invincible sky-flight at `1.42×` speed with aerial coin stream + `1.6 s` post-descent invulnerability.

### 5 Permanent Roguelite Upgrades (`shared/game/config/upgrades.ts`, Lv 0 → Lv 5)

Purchased with banked coins (`coinBank`) from the **Upgrades** shop in Main Menu or Run Summary:

1. **Magnet Coils:** `+1.5 s` Magnet duration & `+1.2 m` pull radius per level.
2. **Score Booster:** `+0.2x` permanent base score multiplier per level (up to `+1.0x`).
3. **Titanium Shield:** `+15%` faster Board Shield charge & `+1.5 s` duration per level.
4. **Aero Springs:** `+1.5 s` Air Springs duration & `+20 ms` coyote/buffer forgiveness per level.
5. **Turbo Thrusters:** `+1.0 s` Turbo Glide flight & `+10%` coin score bonus per level.

---

## 6. Controls Matrix

| Action                         | Keyboard                | Gamepad (PS4 / DualSense / Xbox / Switch Pro)     | Touch / Mobile                   |
| ------------------------------ | ----------------------- | ------------------------------------------------- | -------------------------------- |
| Move Left / Right              | `A` / `D` / `←` / `→`   | D-Pad / Left Analog Stick (with hysteresis)       | Swipe Left / Right               |
| Jump (Ollie)                   | `W` / `↑` / `Space`     | Cross (`✕`) / `A` / D-Pad Up / Stick Up           | Swipe Up                         |
| Duck (Tuck) / Air Fast-Fall    | `S` / `↓`               | Circle (`○`) / `B` / D-Pad Down / Stick Down      | Swipe Down                       |
| Activate Charged Board Shield  | `E` / `Shift`           | `□` / `X` / `△` / `Y` / `L1` / `R1` / `LB` / `RB` | Tap Shield Badge / Double-Tap    |
| Pause / Resume                 | `P` / `Escape`          | Options / Start                                   | Pause Button / Android Back      |
| Toggle Fullscreen              | `F11`                   | —                                                 | Fullscreen Button (Menu & Pause) |
| Instant Restart (on Game Over) | `Space` / `Enter` / `R` | Cross (`✕`) / `A` / Options / Start               | Play Again Button                |

> **Audio Roadmap Note:** Placeholder synthetic SFX and procedural arcade songs are **muted by default** (`sfxEnabled: false`, `musicEnabled: false`) and opt-in via Settings until studio **ElevenLabs** audio is integrated.

---

## 7. Automated AI Playtest Bot & Quality Gates

- **Everest-Grade Expert AI Bot (`shared/game/bot/playtest-bot.ts`):** Uses a fine-grained 1.5 m dynamic-programming lookahead planner with smooth human-like carving hysteresis, pre-jump mid-air lane switching, and active coin/perk hunting. Reaches the **8,849 m Everest summit** on ~70% (Lv 0) to 86.7% (Lv 5) of runs while averaging 1,350–1,860 coins/run. Watchable live in Settings -> **See Bot Playing**.
- **6,200-Run Benchmarks:** Documented in `docs/bot-benchmarks.md` via `bun run bot:benchmark`.
- **Quality Gates (Bun >= 1.5.0):** Enforced by `.githooks/pre-commit`, `.githooks/pre-push`, and GitHub Actions (`CI Verify`, `Windows Installer (Inno Setup 7.1.1)`, `Android APK (Capacitor)`, `Deploy Astro Site to GitHub Pages`).
