# Skatyng

A colorful stylized 3D downhill skateboarding endless runner inspired by _Subway Surfers_, built with **Three.js**, **TypeScript 7.1**, **Tailwind CSS v4**, and **Bun 1.5**.

Carve down a vibrant alpine highway across 3 lanes, pop ollies over roadblocks, tuck under ski-lift gantries, launch onto camper van roofs, collect coins and perks, and chase your farthest downhill distance with persistent run history.

---

## Features

- **3-Lane Downhill Arcade Action:** Crisp lane carving, input-buffered ollies, aerodynamic downhill tucks, air fast-fall slams, and ramp-to-roof traversal.
- **Colorful Stylized 3D World:** Procedural cel-shaded Three.js visuals (`MeshToonMaterial` + 3-band toon ramps) transitioning dynamically through 4 mountain biomes (_Alpine Summit → Pine Ridge → Sunset Canyon → Twilight Valley_).
- **Guaranteed-Solvable Procedural Chunks:** Modular obstacle & coin patterns validated across 1,000+ deterministic seeds.
- **5 Downhill Perks + Rechargeable Board Shield:** Coin Magnet, 2x Score Multiplier, Air Springs, Crash Shield, and Turbo Glide sky-boost.
- **Infinite Procedural Mountain Track & Scenery:** Both obstacle/coin chunks and surrounding alpine terrain (cliffs, pine groves, timber cabins, slalom flags, rock clusters) regenerate deterministically and infinitely from the run seed until wipeout.
- **Keyboard, Gamepad (PS4 / DualSense / Xbox) & Touch Controls:** Full W3C Gamepad API support with analog-stick deadzone hysteresis and dual-rumble haptic feedback alongside keyboard and touch swipe controls.
- **Placeholder Synthetic Audio (Muted by Default):** Built-in rudimentary Web Audio synthesized SFX and procedural arcade songs (opt-in via Settings), ready for future **ElevenLabs** studio audio integration.
- **Persistent Run History & Career Stats:** Tracks personal best distance, top speed, score, coins, near-misses, biome reached, and your last 50 runs locally.

---

## Controls

| Action                                    | Keyboard                | Gamepad (PS4 / DualSense / Xbox)                  | Touch                         |
| ----------------------------------------- | ----------------------- | ------------------------------------------------- | ----------------------------- |
| Switch Lane Left / Right                  | `A` / `D` or `←` / `→`  | D-Pad or Left Stick                               | Swipe Left / Right            |
| Jump (Ollie)                              | `W` / `↑` / `Space`     | `✕` / `A` / D-Pad Up                              | Swipe Up                      |
| Duck (Tuck) / Air Fast-Fall               | `S` / `↓`               | `○` / `B` / D-Pad Down                            | Swipe Down                    |
| Activate Board Shield (when 100% charged) | `E` / `Shift`           | `□` / `△` / `X` / `Y` / `L1` / `R1` / `LB` / `RB` | Tap Shield Badge / Double-Tap |
| Pause / Resume                            | `P` / `Esc`             | Options / Start                                   | Pause Button                  |
| Instant Restart (after wipeout)           | `Space` / `Enter` / `R` | `✕` / `A` / Options / Start                       | Play Again Button             |

---

## Quick Start

Requires **Bun 1.5+**.

```bash
bun install
bun run dev
```

Open `http://localhost:3000` in Chromium (Chrome, Edge, Brave, Arc).

---

## Scripts

| Command           | Description                                                       |
| ----------------- | ----------------------------------------------------------------- |
| `bun run dev`     | Start hot-reloading Bun 1.5 dev server with Tailwind CSS v4       |
| `bun run build`   | Build production static bundle into `dist/`                       |
| `bun run preview` | Serve the production `dist/` bundle locally                       |
| `bun test`        | Run deterministic simulation, solvability, and storage unit tests |
| `bun run check`   | Native Bun 1.5 TypeScript 7.1 type check                          |
| `bun run lint`    | Native Bun 1.5 linter                                             |
| `bun run fmt`     | Native Bun 1.5 code formatter (1 tab = 4 spaces)                  |
| `bun run verify`  | Run `fmt:check`, `lint`, `check`, `test`, and `build`             |

---

## Documentation

- [Game Design Document](docs/gdd.md)
- [Technical Architecture](docs/architecture.md)
- [Art Direction & Visual Bible](docs/art-direction.md)
- [Brainstorming & Design Decisions](docs/brainstorming.md)
- [Web Research Report](docs/web-research.md)
- [Development Roadmap](ROADMAP.md)
- [Current Status](STATUS.md)
- [Changelog](CHANGELOG.md)
