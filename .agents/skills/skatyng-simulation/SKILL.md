---
name: skatyng-simulation
description: Guidance for modifying Skatyng's deterministic 3-lane downhill simulation, obstacle chunks, collision rules, scoring, and power-ups.
---

# Skatyng Simulation Engineering Skill

## When to Use

Use this skill whenever editing `src/game/config/`, `src/game/simulation/`, or `tests/`.

## Architecture Rules

- Keep `src/game/simulation/` completely free of DOM, WebGL, and Three.js imports.
- All randomness MUST flow through `SeededRng` (`src/game/simulation/rng.ts`) so bugs and runs can be replayed deterministically.
- Forward motion increases positive `z` (1 world unit = 1 meter). Lanes are `-1` (Left), `0` (Center), `+1` (Right) mapped to world `x = lane * LANE_WIDTH`.
- Obstacle types: `barrier_low`, `overhead_sign`, `van`, `ramp`, `boulder`.
- Power-up types: `magnet`, `multiplier`, `springs`, `shield`, `turbo`.

## Adding New Obstacle Patterns

1. Add the pattern to `PATTERN_TEMPLATES` in `src/game/simulation/patterns.ts` with an accurate `minTier` (`0..4`) and `length`.
2. Ensure every slice along `z` leaves at least one lane clear or traversable via jump (`barrier_low`), duck (`overhead_sign`), or ramp-to-roof (`ramp` immediately preceding `van`).
3. Run `bun test` to verify `tests/solvability.test.ts` passes across 1,000+ generated seeds.
