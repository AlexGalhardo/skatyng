---
name: skatyng-simulation
description: Guidance for modifying Skatyng's deterministic 3-lane downhill simulation, gradual difficulty ramp, roguelite upgrades, Everest AI bot, obstacle chunks, and collision rules.
---

# Skatyng Simulation Engineering Skill

## When to Use

Use this skill whenever editing `shared/game/config/`, `shared/game/simulation/`, `shared/game/bot/`, or `tests/`.

## Architecture Rules

- Keep `shared/game/simulation/`, `shared/game/config/`, and `shared/game/bot/` completely free of DOM, WebGL, and Three.js imports.
- All randomness MUST flow through `SeededRng` (`shared/game/simulation/rng.ts`) so runs replay deterministically.
- Forward motion increases positive `z` (1 world unit = 1 meter). Wide 3-lane highway: `laneWidth = 3.6`, `roadWidth = 13.6`, `slopeDegrees = 30`, `startingElevationMeters = 8849` (Mount Everest).
- **Critical Event Queue Rule:** `queueAction()` pushes events before `step()` runs. Always drain `this.pendingEvents` at the **end** of `step()`, never clear it at the beginning!
- **Ramp-to-Van Spacing:** Every `ramp` (`length = 5.2`) feeding into a `van` (`length = 6.8`) MUST set `van.zOffset = ramp.zOffset + 5.95` for flush visual and collision continuity.

## AI Playtest Bot & Benchmarking

- `shared/game/bot/playtest-bot.ts` includes `novice`, `intermediate`, and Everest-grade DP `expert` profiles.
- Run `bun run bot:benchmark` to execute 6,200+ headless runs and update `docs/bot-benchmarks.md`.
- Run `bun test` to verify all 31 unit, solvability (1,000 seeds), upgrade, gamepad, and bot tests pass.
