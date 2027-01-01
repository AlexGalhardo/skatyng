# Skatyng — Project Status

> **Last Updated:** 2027-01-01  
> **Current Version:** `0.3.0`  
> **Current Phase:** v0.3.0 — 25% Gentler Speed & Difficulty Ramp, Randomized 1,000 m Biomes (Alpine Snow, Amazon Rainforest, Pantanal Wetlands, Sertão Drought), Skate SVG App Icons, macOS `.dmg` & Linux `.AppImage` Packaging!

---

## Quick Context for AI Agents

Read this file first at the start of any session, followed by `docs/gdd.md`, `docs/architecture.md`, and `ROADMAP.md`.

- **Stack:** Three.js `0.188.0`, TypeScript `7.1.2`, Tailwind CSS `4.3.5` (`bun-plugin-tailwind`), Bun `1.5.0`.
- **Language Policy:** 100% English across code, UI, docs, tests, and commits.
- **Formatting:** 1 tab = 4 spaces (`.editorconfig` + `bunfig.toml`).
- **Audio Policy:** Muted by default (`sfxEnabled: false`, `musicEnabled: false`); rudimentary placeholder synthetic SFX & procedural arcade songs are opt-in via Settings until **ElevenLabs** studio audio is integrated in Phase VI.
- **Controls:** Keyboard (`WASD` / Arrows / `Space` / `E` / `P`), W3C Standard Gamepad (PS4 DualShock 4, PS5 DualSense, Xbox, Switch Pro + dual-rumble), and Touch Swipes.
- **Native Bun Commands:** `bun run fmt:check`, `bun run lint`, `bun run check`, `bun test`, `bun run build`, `bun run verify`.
- **Remote Repository:** `https://github.com/AlexGalhardo/skatyng` (`main` branch).

---

## Completed Milestones (`v0.1.0`)

- **Phase I — Foundation & Docs:** Repository, Bun 1.5 native toolchain, TypeScript 7.1 strict config, `.editorconfig`, `.agents/` customizations, GDD, Web Research, Brainstorming, Architecture, Art Direction, Roadmap, Changelog, and README.
- **Phase II — Deterministic Simulation & Persistence:** Fixed-timestep 3-lane downhill runner engine, solvable modular obstacle chunks (1,000-seed verified), ramp-to-van-roof riding, all 5 perks (`magnet`, `multiplier`, `springs`, `shield`, `turbo`), coin-charged manual Board Shield, near-miss scoring, and `localStorage` run history (last 50 runs + career stats).
- **Phase III — Colorful Stylized 3D & Infinite Procedural Mountain:** Cel-shaded `MeshToonMaterial` Three.js renderer, articulated downhill skater rig, 5 readable obstacle types, spinning coins & perk emblems, zero-allocation particle pool, downhill slope framing, and truly infinite seeded procedural mountain terrain (cliffs, pine groves, cabins, slalom flags, rock clusters) transitioning across 4 biomes.
- **Phase IV — Gamepad + Keyboard + Synthetic Audio + Tailwind v4 UI:** Full W3C Gamepad support (PS4/DualSense/Xbox + rumble), muted-by-default placeholder synthetic SFX & songs, arcade HUD, Main Menu, Pause, Wipeout Summary, Run History modal, and Settings modal.
- **Phase V — Verification & Release:** `bun run verify` (fmt, lint, check, 25 unit tests, production build) and live headless Chromium CDP screenshot & console-error audit passing with 0 errors.

---

## Next Planned Steps (Phase VI)

1. Produce and integrate **ElevenLabs** studio SFX & downhill soundtrack assets.
2. Add unlockable skateboard decks/hoodies shop spending collected coins.
3. Add moving oncoming alpine patrol vehicles and curved-horizon mountain road bends.
