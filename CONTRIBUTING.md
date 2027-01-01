# Contributing to Skatyng

Thank you for your interest in contributing to **Skatyng**!

## Project Structure

- `shared/` — Shared 3D renderer, deterministic simulation, AI playtest bot, input/gamepad, audio, UI, and storage used across all platforms.
- `web/` — Bun 1.5 web server, browser entry point, and standalone `bun compile` target.
- `desktop/` — Native Desktop + Steam build powered by Electrobun (CEF + Steamworks FFI).
- `mobile/` — Native Android build powered by Capacitor.
- `site/` — Official GitHub Pages landing site powered by Astro 7.5.
- `tests/` — Deterministic unit, solvability, storage, gamepad, and AI bot tests.
- `docs/` — Game Design Document (GDD), architecture, build studies, and bot benchmarks.

## Development Requirements

- **Bun >= 1.5.0** (`bun upgrade`)
- 100% English across code, UI, tests, documentation, and commits
- Formatting: 1 tab = 4 spaces (`.editorconfig` + `bunfig.toml`)

## Workflow

1. Fork the repository and create a branch from `main` (e.g., `feat/new-biome` or `fix/ramp-collision`).
2. Keep `shared/game/simulation/` completely free of DOM, WebGL, and Three.js imports.
3. Run the full verification suite before opening a Pull Request:
    ```bash
    bun run fmt:check
    bun run lint
    bun run check
    bun test
    bun run build
    ```
4. Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`).
5. Open a Pull Request describing what changed, why, and how it was verified.
